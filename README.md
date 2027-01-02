# SportsChat Data
Independent data infrastructure. Planned: provider adapters, timestamped normalized events, historical snapshots, freshness checks and provenance. Scheduled ingestion publishes the latest snapshot.

### Publication health
The serialized collector checks every ten minutes when GitHub delivers cron, targeting a refresh at 20 minutes to leave ten minutes of headroom. A manual dispatch forces a refresh. GitHub can delay or drop schedule events. Run node watchdog.mjs every five minutes from an independent authenticated gh environment to dispatch the same workflow if overdue. It never writes files to GitHub directly. A sleeping Cloud workspace cannot guarantee delivery.

Compare generatedAt (assembly), observedAt (league retrieval), responseAt (HTTP Date if provided) and retained. None guarantees the last play time. Reject HTTP dates older than 30 minutes. A green workflow can skip collection when fresh.

Run git fetch origin main and then node audit.mjs in a full checkout. The audit fails closed on incomplete 24-hour history or any interval over 30 minutes in commit time, payload generation, or individual successful retrievals. It includes elapsed time since the latest observation. A retained feed does not count as a retrieval. Commit time approximates publication and does not measure CDN propagation. Use the Actions log to distinguish manual dispatch from scheduled delivery.

The age check uses the earlier of retrieval and HTTP Date until the next successful publication or the audit time. It reports missing HTTP dates as retrievalOnly. The same 30-minute ceiling applies. The collector requests renewal at 20 minutes on either clock.

### Cloud watchdog handoff
On the same Linux host with the default /tmp directory, run `bash watch.sh` from a clean, validated checkout under the existing gh login. Keep that checkout fixed while running. The supervisor reserves one slot, waits on the original trial lock, then checks immediately and every five minutes. Duplicate launches exit. Check the log for "Checking snapshot" to confirm takeover. A waiting supervisor has not yet taken over. The lock is local to this host. Do not launch a second host. After a restart check locks, the latest log and Actions before relaunching. No external scheduler or credentials are provisioned. The collector retries partial failures on the next delivered check.

All eight requests share one Eastern calendar day sampled at collection start. The optional feed.day field identifies the requested slate. Only a successful dated empty array confirms an empty slate for that day. Never infer emptiness by filtering another date or an undated provider window. A retained feed keeps its own day and observation time. The latest snapshot covers today, so older dates still depend on direct provider access.

Optional schema v1 fields statusName and statusDetail preserve the ESPN status code and original short text, including overtime. Interrupted fixtures use unknown as the legacy state to prevent false live or final scores. Duplicate event IDs reject the league response and invoke the existing retention path.

### Provider clearance pending · December 27, 2026

[ESPN](https://www.espn.com/) links to the [U.S. Disney Terms of Use](https://disneytermsofuse.com/english/) dated May 24, 2024. The section “Restrictions on Your Use of Disney’s Products”, item x, requires express written permission for automated access and extraction, including dataset compilation. The terms name ESPN. No separate authorization was identified in the three project READMEs. Technical access alone does not establish permission.

Hold additional dispatches and supervisor recovery pending evidence covering the endpoints, polling frequency, snapshot retention, public Git history and redistribution through Pages. Review the existing GitHub schedule and direct browser requests separately. This draft does not disable either. If coverage is unavailable, use synthetic fixtures for engineering and evaluate a source with explicit compatible rights before resuming live validation. Do not commit credentials or private license documents.

### Recovery after a workspace restart (after clearance)

At the start of a development run on the designated Linux host, use a clean, pinned, tested checkout with the existing authenticated gh session. Run `TMPDIR=/tmp bash ensure-watch.sh` from that checkout. The monitor remains read-only and must never launch this command. The helper looks for both locks and a recent completed observer log entry. If both slots are free it starts the same locked supervisor and waits for an observation. An occupied slot with uncertain health returns an error. Inspect `/tmp/sc-watch-supervisor.log` and the latest collect.yml runs before intervening. Never remove occupied lock files.

A successful observation or dispatch does not confirm publication. Run `git fetch origin main` and `node audit.mjs` separately. A long gap must remain visible until it leaves the rolling window. This helper cannot wake a suspended host, survive a VM replacement or install itself as a startup service. Keep the 30-minute gate open after any interruption until a clean day is measured.

### Reading the rolling audit

The UTC asOf timestamp anchors the trailing 24 hours. currentAgeSeconds reports the open interval. overdueSeconds counts only time inside that window beyond the 30-minute limit. A null duration means the baseline is missing. maxSeconds still reports the entire gap, including any portion before the window. A league's age uses the earlier of HTTP Date and retrieval time. An older cached response can already be overdue when published. Retained and failed feeds do not reset the clock. These metrics measure snapshot freshness, not public website uptime or play-by-play latency.

### Duplicate dispatch protection

The observer checks a host-local lock before requesting a run. A four-minute reservation starts before dispatch, covering overlapping checks, immediate restarts and ambiguous network failures while the Actions run list catches up. The supervisor normally checks every five minutes. After a failure or while publication is pending it checks again after 60 seconds. The dispatch reservation still applies. Keep the same TMPDIR on one Linux host. This does not coordinate different hosts, wake a suspended VM or replace the workflow concurrency group.

### Diagnose gaps without dispatching collection

After fetching main, run `node audit.mjs --schedule` with GitHub CLI read access to Actions. The online audit checks remote main before and after reading history and aborts on a mismatch. Fetch and retry if main changed. The revision field identifies main and head identifies the latest snapshot commit. The optional schedule section lists scheduled main-branch collector runs created in the last 24 hours. It excludes manual dispatches. Creation gaps include the partial intervals at both window edges. The publication audit also includes the full interval crossing the left edge, so the maxima can differ. Start delay measures creation to the reported run start. Elapsed time measures creation to the last update for completed runs and can include retries. Missing pages fail the diagnostic. The original publication and freshness checks still determine acceptance, even when every scheduled run succeeds.

### Replay a historical active NBA game

In a full data checkout with Python Playwright, curl and Chromium, run `CHROMIUM=/usr/bin/chromium python replay-snapshots.py` (adjust the executable path if needed). This reads two existing snapshots from Git and downloads the public SportsChat static assets with curl. All provider requests are blocked. Chromium advances the clock from the second quarter to halftime, then replays the older snapshot at the next refresh. The test checks score retention, Eastern date, timestamp and stale labeling at three widths. This historical replay cannot establish a live collection cadence.

For each league the audit counts a single successful, non-retained report matching the Eastern publication date. Missing, duplicate, wrong-day and malformed time records leave the previous observation clock running. A prior-day feed may still be displayed as delayed on its original date. It cannot establish fresh coverage today.
