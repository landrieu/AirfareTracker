# Airfare Tracker

Follows return fares on 39 routes, shows which dates cost less, and emails people when a trip they follow drops below their price.
It runs at [landrieu.cc/airfares-tracker](https://landrieu.cc/airfares-tracker/).

- `Client/` is the website (React, Vite).
- `Server/` is the GraphQL API (Express, Apollo, MongoDB), and the price scan in `Server/src/scan/`.

Everything is in TypeScript. Node 24 runs the server files as they are, so only the website has a build step.

## Run it on your computer

```bash
npm install
npm run dev
```

Open http://localhost:5180. This uses a temporary database filled with made-up prices. It never reads or changes the live data, and sends no email.
Log in with `demo@example.com` or `admin@example.com`, password `demo-password`.

| Command | What it does |
| --- | --- |
| `npm run check` | Checks the types |
| `npm run lint` | Checks for common mistakes |
| `npm test` | Runs the tests, on a temporary database |
| `npm run build` | Builds the website into `Client/dist` |

## Settings

The live server reads `Server/.env`. `Server/.env.example` lists every setting.

## Price scan

`npm run scan -w Server -- -t F` checks the shared routes, and `-t N` the trips people saved.
**It saves to whichever database `Server/.env` names.** Add `--dry-run` to look up prices without saving or emailing.

The fare sources are in `Server/src/scan/sources/`, which is left out of this public repository. `sources.example/` shows their shape.

## Cleanup

`npm run cleanup -w Server` deletes prices and visit records older than a year, and saved trips whose return dates are over a year past. Routes, airports and accounts are kept.
Add `--dry-run` to only count, or `--days 400` to keep more. It runs every Monday from the server's crontab.

## Links

Pages live after a `#`, such as `/airfares-tracker/#/route/<id>`, so the web server needs no rule for them. Links from older emails still work.
