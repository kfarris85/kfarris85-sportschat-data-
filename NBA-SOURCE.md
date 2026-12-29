# NBA scoreboard source evaluation · Dec 28, 2026

The [NBA Games documentation](https://nba.balldontlie.io/) lists Games on Free at five requests per minute. Game Player Stats and live box scores require higher tiers. [Terms section 6](https://www.balldontlie.io/terms.html) permits caching and redistributing lawfully obtained data, subject to the agreement and limits on third-party rights. No account, trial or subscription was created. Verify current terms and free entitlement before any live test.

The alternative [Statpad pricing](https://statpad.dev/pricing/) lists 2,500 monthly free requests. Eight separate league calls every 30 minutes would use 11,520 requests in 30 days. Its [terms](https://statpad.dev/terms/) restrict redistribution of raw feeds or substantial parts without a separate written agreement. Public JSON snapshots need separate review.

## Validation boundary

Run `node --test nba-source.test.mjs` for synthetic coverage without credentials. The collector does not import this adapter. It publishes nothing. The single-day request uses the default season scope, which excludes preseason. The adapter rejects pagination, wrong-day data and incomplete timestamps. An empty response still needs live verification against the requested Eastern date.

Before enabling any source, verify authenticated responses with an existing authorized free account and a server-side credential. Never bundle a key in Pages or log request headers. Confirm coverage of preseason, clock format, date boundaries and schedule changes. Check the provider-specific IDs and attribution end to end. The existing client assumes ESPN summary and team IDs and must not consume these snapshots unchanged. NBA Games does not replace Streakboard inputs or the other seven leagues. Provider access alone cannot fix missed scheduler deliveries.
