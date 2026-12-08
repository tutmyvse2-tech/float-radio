# FIX64 — saved-catalogue search when the upstream API is unavailable

Base main: `79f0f2394b8c5a3a4a16235c9dad2ff769af669c` (accepted FIX63).

## Owner-authorized runtime scope

The owner reported Kazakhstan / zero cards / catalogue unavailable, received the read-only diagnosis and explicitly approved this fix. Search may use a local catalogue snapshot when the external service fails. This is not a flag change or a claim that the external service has been repaired.

Changes are limited to App catalogue orchestration, Radio Browser request handling, a new saved-catalogue helper and build/tests/documentation. No player, RadioContext, Firebase, analytics, privacy, API proxy, Cloudflare setting, service worker, dependency or station-metadata changes.

## Data and download policy

`seo/generate-search-catalogue.mjs` emits `public/catalogue-search.json` at build time from the same `loadStationCatalog()` used by station pages. It contains all 1812 existing UUIDs and HTTPS URLs with minimal card/filter metadata. It retains the original upstream-cache timestamp and does not fetch or refresh the upstream catalogue. No broadcaster is added or geographically reassigned. UM / Radio Farda and empty country codes remain unresolved as in the source catalogue.

The file is a separate same-origin JSON, not part of the main JS bundle. It is downloaded only when a catalogue/filter-list request fails, then reused in memory for this page session. Successful live operations do not prefetch it. Concurrent fallback consumers share one download; cancelling one search does not cancel another consumer. The local-file request has a six-second timeout and can retry after failure. No localStorage/IndexedDB/service-worker catalogue cache is added. A full offline reload is not guaranteed: the site must be reachable to obtain the JSON unless the browser already has it available through its normal HTTP cache.

## Search semantics

- A live request failure (network, HTTP, invalid JSON/shape, timeout) triggers saved search.
- A successful empty live result is not treated as a transport failure and does not trigger the new saved fallback. The previously accepted small built-in handling for an empty live result remains unchanged.
- Saved search intersects the name, country and genre filters. It supports normalized station names and frequency removal. Country codes are case-insensitive. A genre matches an exact raw tag or its localized label, not arbitrary tag substrings. All raw tags are preserved for matching, even beyond the first three shown on cards.
- Saved results have deterministic ranking and pagination. Pagination within saved results does not repeatedly retry the failed API. If live pagination fails, the displayed list restarts at the first saved page instead of mixing unrelated live/saved cursors.
- Retry/reset explicitly tries the live service again, preserving chosen filters. Successful recovery removes the saved-results warning.
- Late or cancelled requests must not overwrite newer filters or a newer successful live response.
- The RU/EN warning explicitly describes a limited saved result and does not guarantee stream availability. A separate saved-empty message says that absence from the saved subset does not establish that a station does not exist.
- If the saved JSON itself is unavailable or invalid, the previous small built-in reserve and its honest error warning remain available.
- If the live country or genre list fails, the same shared saved snapshot supplies filter options. Country options use the accepted 99-country navigation inventory (not a new UM page/entry); counts are saved-record counts, not audience metrics. Genre options count exact tags from saved records.

Kazakhstan has two existing saved records. `country=KZ` yields both; adding `tag=lounge` yields Palmera Blanca radio - Daystream. These are catalogue observations, not stream-availability or studio-geography certifications.

## Mirror requests

The same three HTTPS mirrors remain configured; no new proxy/server setting is introduced. Each attempt is bounded to four seconds, including JSON body parsing. HTTP errors, invalid JSON and non-array shapes fail over. Timers and abort listeners are cleaned in `finally`. Search cancellation stops subsequent attempts. Each request freezes its initial mirror order, so concurrent requests updating the preferred mirror cannot make it skip an address.

The maximum upstream timeout budget is approximately 12 seconds (three four-second attempts), plus the six-second saved-file budget if needed. Ordinary immediate HTTP503 responses fall back without waiting out these timers. A timeout budget is not a guarantee against a completely suspended browser or unreachable first-party site.

## Tests

`npm run build` generates the file and runs `seo/test-search-fallback.mjs`, `seo/test-search-fallback-app.mjs`, plus all existing regression suites. The service suite also runs against the dist JSON.

Service tests cover source UUID/URL/code preservation, two KZ records, lazy shared loading, independent cancellation/cache/retry, joint exact-tag filters, pagination, local options, bad local files, bounded timeouts including stalled JSON, mirror failover, cancellation and concurrent mirror order. App tests use the actual App and saved helper with isolated media/API boundaries: RU/EN error/empty/recovery distinction, local options, filter preservation, saved pagination, fallback-file failure, stale-response races and unmount.

Browser evidence is kept outside this source package. Browser tests use controlled API failures/recovery and block unrelated external traffic: no real audio, OAuth, database writes or publication are performed. Existing full playback and explicit-cloud regression suites must continue to pass. Existing large-JS-chunk build warnings are not changed by this task.
