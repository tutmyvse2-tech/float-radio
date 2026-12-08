# FIX63 — country pages and local flag icons

Base: `3c304a3266453c835cdb802d25a918546bc31ee9`.

## Scope approved by the owner

- Add country/territory pages in both Russian and English, not only missing icons.
- Explicit exception: do not create a UM page or add a UM icon for Radio Farda. Keep the original station record unchanged pending a separate metadata review.
- Preserve existing reviewed editorial, station records, station URLs, playback, player watermark design, Firebase activation policy, analytics and legal settings.

## Additions

19 pairs of country pages: BD, EG, ET, HK, IQ, IR, JM, KG, KR, KZ, MK, MU, MZ, NC, QA, SA, SY, TN, YE.

10 local circular PNG/SVG pairs: BD, ET, HK, KR, MK, MU, MZ, QA, SY, YE. The other nine new sections already have local icons. Existing flag files are not replaced. These are small decorative catalogue icons, not replacement artwork for the player flag background.

All country headings and applicable genre cards use the existing icon helpers. Station detail pages now also show an available local icon next to the already-visible country text. Missing or unknown codes produce no invented flag. Footer availability and RU/EN routing inventories grow from 80 to 99 entries. Sitemap output gains 38 URLs: 3858 to 3896.

## Editorial provenance and limitations

The new pages describe the **stored catalogue selection**, not independently authenticated transmitter geography or a complete national directory. Station names and country codes come from the unchanged pre-existing `seo/stations.json` catalogue. The new country pools group those same HTTPS records; no network catalogue refresh or new station ingestion is performed. The original cache timestamp is retained because this is not a fresh upstream observation.

The visible copy makes no claims about presenters, founding dates, schedules, national audience rankings, guaranteed stream availability, physical studio locations or ad-free broadcasts. In particular, the Iran page distinguishes a Persian-speaking target audience from a newsroom's physical location. Country includes territories for navigation purposes (Hong Kong and New Caledonia); this is not a claim about sovereignty.

The owner's unresolved UM exception remains visible in regression tests. Radio Farda's original UM record is not moved to IR or another code by this fix. Historical official reference identifying its service to Iran and broadcasting from Washington/Prague: https://about.rferl.org/article/radio-farda-links-iranians-worldwide-to-celebrate-persian-new-year/ . That reference is not grounds for silently changing every geographic field.

A build using complete cached pools no longer rewrites the catalogue merely to change its timestamp/serialization. Explicit refresh and missing-country acquisition paths retain persistence. This is a build-time safeguard, not a runtime catalogue or API-policy change.

## Flag provenance

Source: https://github.com/lipis/flag-icons . MIT license, pinned commit `4612960fd030e9e37648ec0f0cd19a663e27831e`.

`seo/flag-assets-fix63.json` records every upstream URL and source SHA-256, plus the adapted PNG hash. `public/flags/LICENSE-FIX63.txt` retains the license. Artwork is centre-cropped into the existing 40×40 circular layout with a transparent margin and rendered as 80×80 PNG. Existing circular border treatment is retained. These catalogue icons intentionally differ from the uncropped player watermark; no player component or flag-blending parameters change.

## Regression checks

`seo/test-country-flags.mjs` is part of `npm run build`, before and after bundling. It verifies the 38 new pages, all 94 RU/EN station flag placements in the 19 added sections, icon hashes and sizes, canonical URLs, original 1812 complete station objects and slugs, all original cache pools/timestamp, original footer entries and the UM exclusion. Existing translation tests pin all 80 previously accepted entries in both languages and all genre editorial. Footer tests intentionally expect 99 country links and 93 expanded entries; the unrelated sitemap dialog pagination remains 80.

Run with the project's supported Node version (tested with Node 24):

```sh
npm ci
npm run lint
npm run build
```

Browser and source evidence is provided separately from the source-only installation package. A local build is not a production deployment or a live-stream availability test.
