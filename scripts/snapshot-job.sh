#!/usr/bin/env bash
set -Eeuo pipefail
umask 022

# Operator-run only. CI must not invoke this script or receive API credentials.
# SNAPSHOT_JOB_COMMAND may override the real pipeline command for controlled operations/tests.
# The command must write a complete temporary snapshot; this wrapper validates and atomically publishes latest.json.

snapshot_dir="${SNAPSHOT_DIR:-/var/lib/the-house/snapshots}"
lock_path="${SNAPSHOT_LOCK_PATH:-/run/lock/the-house-snapshot.lock}"
job_command="${SNAPSHOT_JOB_COMMAND:-node --no-warnings --experimental-strip-types ${SNAPSHOT_APP_DIR:-/opt/the-house/current}/scripts/run-snapshot.mts}"

mkdir -p "$snapshot_dir" "$(dirname "$lock_path")"
exec 9>"$lock_path"
if ! flock -n 9; then
  echo "Another snapshot job is running; exiting without changes." >&2
  exit 0
fi

previous="$snapshot_dir/latest.json"
backup="$snapshot_dir/latest.json.previous"
schema1_backup="$snapshot_dir/latest.json.schema1"
schema1_temporary="$schema1_backup.tmp.$$"
temporary="$snapshot_dir/latest.json.tmp.$$"
cleanup() { rm -f "$temporary" "$schema1_temporary"; }
trap cleanup EXIT

SNAPSHOT_OUTPUT_PATH="$temporary" bash -c "$job_command"
[[ -s "$temporary" ]] || { echo "Snapshot command produced no output; retaining the previous snapshot." >&2; exit 1; }
chmod 0644 -- "$temporary"
python3 - "$temporary" <<'PY'
import json
import math
import sys
from datetime import datetime

path = sys.argv[1]
with open(path, encoding="utf-8") as handle:
    snapshot = json.load(handle)

if not isinstance(snapshot, dict):
    raise SystemExit("snapshot must be an object")
if snapshot.get("schemaVersion") != 2:
    raise SystemExit("snapshot.schemaVersion must be 2")
if snapshot.get("source") not in {"fixture", "coingecko"}:
    raise SystemExit("snapshot.source is invalid")
if "generatedAt" not in snapshot or (snapshot["generatedAt"] is not None and not isinstance(snapshot["generatedAt"], str)):
    raise SystemExit("snapshot.generatedAt is invalid")

def nullable_number(value, label):
    if value is not None and (not isinstance(value, (int, float)) or isinstance(value, bool) or not math.isfinite(value)):
        raise SystemExit(f"{label} must be a finite number or null")

def require_field(row, field, label):
    if field not in row:
        raise SystemExit(f"{label}.{field} is required")
    return row[field]

def finite_number(value):
    return isinstance(value, (int, float)) and not isinstance(value, bool) and math.isfinite(value)

def valid_timestamp(value):
    if not isinstance(value, str) or not value:
        return False
    try:
        datetime.fromisoformat(value.replace("Z", "+00:00"))
    except ValueError:
        return False
    return True

def enrichment_array(row, field, label):
    if field not in row or row[field] is None:
        return []
    if not isinstance(row[field], list):
        raise SystemExit(f"{label}.{field} must be an array")
    return row[field]

wallets = snapshot.get("wallets")
tokens = snapshot.get("tokens")
evidence = snapshot.get("walletEvidence")
if not isinstance(wallets, list) or not isinstance(tokens, list) or not isinstance(evidence, list):
    raise SystemExit("snapshot.wallets, snapshot.tokens, and snapshot.walletEvidence must be arrays")
for index, row in enumerate(wallets):
    if not isinstance(row, dict) or not isinstance(row.get("address"), str) or not row["address"]:
        raise SystemExit(f"snapshot.wallets[{index}].address is invalid")
    if not isinstance(row.get("rank"), int) or isinstance(row["rank"], bool) or row["rank"] < 1:
        raise SystemExit(f"snapshot.wallets[{index}].rank is invalid")
    if not isinstance(row.get("tokenCount"), int) or isinstance(row["tokenCount"], bool) or row["tokenCount"] < 0:
        raise SystemExit(f"snapshot.wallets[{index}].tokenCount is invalid")
    nullable_number(require_field(row, "realizedPnlUsd", f"snapshot.wallets[{index}]"), f"snapshot.wallets[{index}].realizedPnlUsd")
    nullable_number(require_field(row, "winRatePercent", f"snapshot.wallets[{index}]"), f"snapshot.wallets[{index}].winRatePercent")
    if "positiveTokenCount" in row and (not isinstance(row["positiveTokenCount"], int) or isinstance(row["positiveTokenCount"], bool) or row["positiveTokenCount"] < 0):
        raise SystemExit(f"snapshot.wallets[{index}].positiveTokenCount is invalid")
for index, row in enumerate(tokens):
    if not isinstance(row, dict):
        raise SystemExit(f"snapshot.tokens[{index}] must be an object")
    for field in ("id", "symbol", "name"):
        if not isinstance(row.get(field), str) or not row[field]:
            raise SystemExit(f"snapshot.tokens[{index}].{field} is invalid")
    for field in ("priceUsd", "priceChange24hPercent", "marketCapUsd"):
        nullable_number(require_field(row, field, f"snapshot.tokens[{index}]"), f"snapshot.tokens[{index}].{field}")
    for point_index, point in enumerate(enrichment_array(row, "ohlcv", f"snapshot.tokens[{index}]")):
        label = f"snapshot.tokens[{index}].ohlcv[{point_index}]"
        if not isinstance(point, dict) or not valid_timestamp(point.get("time")):
            raise SystemExit(f"{label} is invalid")
        for field in ("open", "high", "low", "close", "volume"):
            if not finite_number(point.get(field)) or point[field] < 0:
                raise SystemExit(f"{label}.{field} is invalid")
    for point_index, point in enumerate(enrichment_array(row, "holders", f"snapshot.tokens[{index}]")):
        label = f"snapshot.tokens[{index}].holders[{point_index}]"
        if not isinstance(point, dict) or not valid_timestamp(point.get("time")) or not isinstance(point.get("count"), int) or isinstance(point.get("count"), bool) or point["count"] < 0:
            raise SystemExit(f"{label} is invalid")
    for holder_index, holder in enumerate(enrichment_array(row, "topHolders", f"snapshot.tokens[{index}]")):
        label = f"snapshot.tokens[{index}].topHolders[{holder_index}]"
        if not isinstance(holder, dict) or not isinstance(holder.get("address"), str) or not holder["address"] or "sharePercent" not in holder:
            raise SystemExit(f"{label} is invalid")
        share = holder["sharePercent"]
        if share is not None and (not finite_number(share) or share < 0 or share > 100):
            raise SystemExit(f"{label}.sharePercent is invalid")
PY
if [[ -f "$previous" ]]; then
  cp -- "$previous" "$backup"
  python3 - "$previous" "$schema1_backup" "$schema1_temporary" <<'PYSCHEMA'
import json
import os
import shutil
import sys

source, target, temporary = sys.argv[1:4]

def is_schema1(path):
    try:
        with open(path, encoding="utf-8") as handle:
            snapshot = json.load(handle)
    except Exception:
        return False
    return isinstance(snapshot, dict) and snapshot.get("schemaVersion") == 1

if is_schema1(source) and not is_schema1(target):
    shutil.copyfile(source, temporary)
    os.chmod(temporary, 0o644)
    os.replace(temporary, target)
PYSCHEMA
fi
mv -f -- "$temporary" "$previous"
chmod 0644 -- "$previous"
if [[ -f "$backup" ]]; then chmod 0644 -- "$backup"; fi
if [[ -f "$backup" ]]; then
  echo "Published snapshot to $previous; rollback copy retained at $backup"
else
  echo "Published snapshot to $previous"
fi
