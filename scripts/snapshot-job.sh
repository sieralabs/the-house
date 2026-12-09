#!/usr/bin/env bash
set -Eeuo pipefail

# Operator-run only. CI must not invoke this script or receive API credentials.
# Set SNAPSHOT_JOB_COMMAND to the real pipeline command when that pipeline exists.
# The command must write a complete temporary snapshot and atomically publish latest.json.

snapshot_dir="${SNAPSHOT_DIR:-/var/lib/the-house/snapshots}"
lock_path="${SNAPSHOT_LOCK_PATH:-/run/lock/the-house-snapshot.lock}"
job_command="${SNAPSHOT_JOB_COMMAND:-}"

if [[ -z "$job_command" ]]; then
  echo "SNAPSHOT_JOB_COMMAND is not configured; refusing to invent data or call a live API." >&2
  exit 2
fi

mkdir -p "$snapshot_dir" "$(dirname "$lock_path")"
exec 9>"$lock_path"
if ! flock -n 9; then
  echo "Another snapshot job is running; exiting without changes." >&2
  exit 0
fi

previous="$snapshot_dir/latest.json"
backup="$snapshot_dir/latest.json.previous"
temporary="$snapshot_dir/latest.json.tmp.$$"
cleanup() { rm -f "$temporary"; }
trap cleanup EXIT

if [[ -f "$previous" ]]; then cp -- "$previous" "$backup"; fi
SNAPSHOT_OUTPUT_PATH="$temporary" bash -c "$job_command"
[[ -s "$temporary" ]] || { echo "Snapshot command produced no output; retaining the previous snapshot." >&2; exit 1; }
python3 -m json.tool "$temporary" >/dev/null
mv -f -- "$temporary" "$previous"
rm -f -- "$backup"
echo "Published snapshot to $previous"
