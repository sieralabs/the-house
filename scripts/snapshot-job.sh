#!/usr/bin/env bash
set -Eeuo pipefail
umask 022

# Operator-run only. CI must not invoke this script or receive API credentials.
# SNAPSHOT_JOB_COMMAND may override the real pipeline command for controlled operations/tests.
# The command must write a complete temporary snapshot; this wrapper validates and atomically publishes latest.json.

snapshot_dir="${SNAPSHOT_DIR:-/var/lib/the-house/snapshots}"
lock_path="${SNAPSHOT_LOCK_PATH:-/run/lock/the-house-snapshot.lock}"
app_dir="$(readlink -f "${SNAPSHOT_APP_DIR:-/opt/the-house/current}")"
printf -v runner_path '%q' "$app_dir/scripts/run-snapshot.mts"
job_command="${SNAPSHOT_JOB_COMMAND:-node --no-warnings --experimental-strip-types ${runner_path}}"

mkdir -p "$snapshot_dir" "$(dirname "$lock_path")"
exec 9>"$lock_path"
if ! flock -n 9; then
  echo "Another snapshot job is running; exiting without changes." >&2
  exit 0
fi

previous="$snapshot_dir/latest.json"
backup="$snapshot_dir/latest.json.previous"
schema1_backup="$snapshot_dir/latest.json.schema1"
logos_target="$snapshot_dir/token-logos.json"
schema1_temporary="$schema1_backup.tmp.$$"
backup_temporary="$backup.tmp.$$"
temporary="$snapshot_dir/latest.json.tmp.$$"
temporary_logos="$snapshot_dir/token-logos.json.tmp.$$"
cleanup() { rm -f "$temporary" "$temporary_logos" "$schema1_temporary" "$backup_temporary"; }
trap cleanup EXIT

SNAPSHOT_OUTPUT_PATH="$temporary" SNAPSHOT_LOGOS_OUTPUT_PATH="$temporary_logos" bash -c "$job_command"
[[ -s "$temporary" ]] || { echo "Snapshot command produced no output; retaining the previous snapshot." >&2; exit 1; }
chmod 0644 -- "$temporary"
node --no-warnings --experimental-strip-types "$app_dir/scripts/validate-snapshot.mts" "$temporary"
if [[ -f "$previous" ]] && node --no-warnings --experimental-strip-types "$app_dir/scripts/validate-snapshot.mts" "$previous" --allow-legacy; then
  cp -- "$previous" "$backup_temporary"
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
if [[ -f "$backup_temporary" ]]; then
  chmod 0644 -- "$backup_temporary"
  mv -f -- "$backup_temporary" "$backup"
fi
mv -f -- "$temporary" "$previous"
chmod 0644 -- "$previous"
if [[ -s "$temporary_logos" ]] && node -e "JSON.parse(require('node:fs').readFileSync(process.argv[1],'utf8'))" "$temporary_logos" 2>/dev/null; then
  chmod 0644 -- "$temporary_logos"
  mv -f -- "$temporary_logos" "$logos_target"
fi
if [[ -f "$backup" ]]; then
  echo "Published snapshot to $previous; rollback copy retained at $backup"
else
  echo "Published snapshot to $previous"
fi
