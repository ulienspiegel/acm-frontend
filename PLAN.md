# Frontend development plan

## 1. Apple Music favorites on localhost

- Use React and TypeScript. Use `http://localhost:5173` by default, with a development proxy for `/api` requests to `acm-backend` at `http://localhost:5080`.
- Build one screen with **Connect Apple Music**, an imported artist list, **Refresh**, and **Disconnect**. Keep browsing independent of the connection when the map is added.
- In live mode, request a developer token from `GET /api/apple-music/developer-token`, authorize through MusicKit on the Web, and use the authorized client to fetch the user's favorited library artists. Follow pagination and deduplicate by Apple artist ID. Verify the supported browser flow and favorites response with real credentials.
- Keep imported artists in page memory. Refresh should update the list only after a successful import; disconnect should clear it and deauthorize MusicKit. Discard in-flight results after disconnect. Do not send Apple user tokens to the backend or infer preferences from listening history.
- Provide an explicit local demo mode with fixture artists. Cover connected, empty, denied, failed refresh, and disconnected states. The demo does not validate live Apple authorization.

**Done when:** The demo works without credentials; with a MusicKit developer key and an Apple Music test subscriber, the live mode shows actual favorites and clears them on disconnect.

## 2. Concert map and list

- Use MapLibre GL JS with OpenFreeMap's light Positron style. Keep the style URL configurable and retain map attribution.
- Open on a Europe overview. Start with London, Berlin, and Paris as selectable cities, plus a date-range filter. Fetch concerts after city/date selection rather than on every map move.
- Show venue pins and a matching date-ordered list. Selection reveals the act, venue, local date/time, and external ticket link. List events without coordinates without placing guessed pins.
- Provide a map/list switch on mobile. Keep the list available if map tiles fail.

## 3. My artists filter

- Apply the filter to both map and list. Prefer verified artist identity matches where available; skip ambiguous names. Test real examples from the pilot cities.
- Defer Spotify, background sync, cross-device accounts, alerts, and public deployment.
