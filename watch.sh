#!/usr/bin/env bash
# Foreground supervisor. Only one successor may wait for the trial lock.
set -eu
cd -- "$(dirname -- "$0")"
exec 8>>"${TMPDIR:-/tmp}/sc-watch-supervisor.lock"
if ! flock -n 8; then
  echo 'Watchdog supervisor already present'
  exit 0
fi
exec 9>>"${TMPDIR:-/tmp}/sc-watch25.lock"
echo "$(date -u +%FT%TZ) Waiting for collection observer lock"
flock 9
while true; do
  echo "$(date -u +%FT%TZ) Checking snapshot"
  started=$SECONDS
  result=0
  timeout --kill-after=5 120 node watchdog.mjs --supervised || result=$?
  delay=60
  case "$result" in
    0)
      delay=$((300 - (SECONDS - started)))
      if ((delay < 60)); then delay=60; fi
      ;;
    75) ;; # Waiting for publication
    *) echo 'Observation failed, retrying in 60 seconds' >&2 ;;
  esac
  # A surviving timer must not hold either lock after a supervisor crash.
  # The active check above deliberately inherits both to prevent overlap.
  sleep "$delay" 8>&- 9>&-
done
