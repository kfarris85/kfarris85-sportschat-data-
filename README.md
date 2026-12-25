# SportsChat Data
Independent data infrastructure. Planned: provider adapters, timestamped normalized events, historical snapshots, freshness checks and provenance. No historical datasets or scheduled ingestion deployed yet.

### Publication health
The serialized collector checks every ten minutes when GitHub delivers cron, targeting a refresh at 20 minutes to leave ten minutes of headroom. A manual dispatch forces a refresh. GitHub can delay or drop schedule events. Run node watchdog.mjs every five minutes from an independent authenticated gh environment to dispatch the same workflow if overdue. It never writes files to GitHub directly. A sleeping Cloud workspace cannot guarantee delivery.

Compare generatedAt (assembly), observedAt (league retrieval), responseAt (HTTP Date if provided) and retained. None guarantees the last play time. Reject HTTP dates older than 30 minutes. A green workflow can skip collection when fresh.

Run git fetch origin main and then node audit.mjs in a full checkout. The audit fails closed on incomplete 24-hour history or any interval over 30 minutes in commit time, payload generation, or individual successful retrievals. It includes elapsed time since the latest observation. A retained feed does not count as a retrieval. Commit time approximates publication and does not measure CDN propagation. Use the Actions log to distinguish manual dispatch from scheduled delivery.
