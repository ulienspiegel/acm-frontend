# Amazing Concert Map — frontend

React web app for finding concerts across Europe by artist and date. Results appear on a map and in a list; concerts without coordinates appear in the list only.

## Run locally

1. In the companion `acm-backend` repository, configure a Ticketmaster Discovery key in .NET User Secrets as described in its README, then run `dotnet run --project src/Acm.Api` in WSL.
2. In this repository, use Node.js 24 LTS (or Node.js 22.12+) and run:

   ```sh
   npm ci
   npm run dev
   ```

3. Open `http://localhost:5173`, enter one artist per line, and submit a date range. The map uses OpenFreeMap’s Positron style by default; `VITE_MAP_STYLE_URL` can override it.

## Backend endpoint

Vite proxies `/api` to `http://localhost:5080`; the frontend calls `POST /api/concerts/search`. You can also call the backend directly:

```sh
curl -i http://localhost:5080/api/concerts/search \
  -H 'Content-Type: application/json' \
  -d '{"artists":["Muse","Radiohead"],"from":"2027-01-01","to":"2027-12-31"}'
```

The backend’s development OpenAPI document is at `http://localhost:5080/openapi/v1.json`. The Ticketmaster key is needed only by the backend.

Run `npm run check` for TypeScript checks or `npm run build` to type-check and create the frontend bundle.

Run the browser tests with `npx playwright install --with-deps chromium` (first run only) and `npm run test:e2e`. The tests use intercepted API responses and a local map style, so they do not require a running backend, a Ticketmaster key, or external map tiles.

See the [frontend development plan](PLAN.md) for scope and follow-up work.
