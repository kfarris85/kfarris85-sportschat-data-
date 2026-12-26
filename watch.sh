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
  if ! timeout 120 node watchdog.mjs; then
    echo 'Observation failed, retrying next cycle' >&2
  fi
  sleep 300
done
