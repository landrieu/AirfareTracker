# Changelog

- 2026-12-20 — Rewrote the server and the price scan in TypeScript as one package, run directly by Node 24; saved trackers and prices keep their format.
- 2026-12-20 — Deleting trackers and prices now needs the owner's login, and emails of other people are no longer readable.
- 2026-12-20 — Trackers whose price source is gone use the available sources; activation emails and the links in emails work again.
- 2026-12-20 — Scans no longer delete prices older than 100 days (that code was in the repository but never installed).
- 2026-12-20 — Rebuilt the website in TypeScript with a departures-board home page, a page for each route with prices by travel date, and simpler tracker forms
- 2026-12-20 — Removed Redux, Apollo Client, moment, chart.js and the old images from the website
- 2026-12-20 — `npm run dev` runs the whole site on a temporary database with made-up prices
- 2026-12-21 — Fixed a crash when changing pages in newer Chrome, where scrolling to the top returns a promise
- 2026-12-21 — `npm run dev` places local visitors in Sydney (LOCAL_PLACE), so the nearest-airport sorting can be tried locally
- 2026-12-21 — Brought back the nearest-airport board of the first version: letters roll while it is looked up, then stop one by one on the city
- 2026-12-21 — Fields show one green ring when focused instead of a ring around the border
- 2026-12-21 — New trackers take a date and a flexibility (exact, or ± 1 to 3 days) each way; trips can now span up to 7 days each way, and scans run 4 searches at a time
- 2026-12-21 — Dropdown arrows sit inside the box, matching the date fields
- 2026-12-21 — Limited logins (10 per 15 minutes), sign-ups (5 per hour) and new trackers (10 per hour) from one connection
- 2026-12-21 — Added a weekly cleanup of prices, visits and finished trips older than a year
