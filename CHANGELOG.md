# Changelog

- 2026-12-20 — Rewrote the server and the price scan in TypeScript as one package, run directly by Node 24; saved trackers and prices keep their format.
- 2026-12-20 — Deleting trackers and prices now needs the owner's login, and emails of other people are no longer readable.
- 2026-12-20 — Trackers whose price source is gone use the available sources; activation emails and the links in emails work again.
- 2026-12-20 — Scans no longer delete prices older than 100 days (that code was in the repository but never installed).
