#!/usr/bin/env bash
# Run at workspace startup or at the start of an authorized development run.
# This host alone owns the supervisor. watch.sh remains the lock authority.
set -eu
cd -- "$(dirname -- "$0")"
dir=${TMPDIR:-/tmp}
log=$dir/sc-watch-supervisor.log
held() {
  local rc=0
  flock -n -E 75 "$1" true || rc=$?
  case $rc in
    0) return 1 ;;
    75) return 0 ;;
    *) echo 'Cannot check watchdog lock' >&2; exit "$rc" ;;
  esac
}
baseline=0
healthy() {
  held "$dir/sc-watch-supervisor.lock" && held "$dir/sc-watch25.lock" &&
    [[ -s $log ]] && (( $(stat -c %s "$log") > baseline )) && (( $(date +%s) - $(stat -c %Y "$log") < 450 )) &&
    [[ $(tail -n 1 "$log") == "Last publication "* ||
       $(tail -n 1 "$log") == "Collector dispatch accepted" ]]
}
if held "$dir/sc-watch-supervisor.lock"; then
  if healthy; then echo 'Watchdog active'; exit 0; fi
  echo 'Supervisor occupied but healthy observation unconfirmed. Inspect log.' >&2
  exit 1
fi
if held "$dir/sc-watch25.lock"; then
  echo 'Observer already occupied. Inspect before handoff.' >&2
  exit 1
fi
# watch.sh serializes concurrent starts even if both callers saw an empty slot.
if [[ -f $log ]]; then baseline=$(stat -c %s "$log"); fi
setsid bash watch.sh </dev/null >>"$log" 2>&1 &
pid=$!
for ((i=0;i<130;i++)); do
  if healthy; then echo 'Watchdog active'; exit 0; fi
  if ! kill -0 "$pid" 2>/dev/null; then break; fi
  sleep 1
done
echo 'No confirmed watchdog observation. Inspect log before retrying.' >&2
exit 1
