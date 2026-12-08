# Frontend development plan

## 1. European concert search

- Run React and TypeScript at `http://localhost:5173`, with Vite proxying `/api` to `acm-backend` at `http://localhost:5080`.
- Accept manual artist entry (one name per line) and inclusive local dates. Default to the next 12 calendar months. Search across Europe through `POST /api/concerts/search` when the form is submitted.
- Show the same results on a MapLibre map with the OpenFreeMap Positron style and in a date-ordered list. Keep concerts without coordinates in the list and offer a map/list switch on mobile. Show provider warnings alongside results.
- Verify loading, complete empty results, partial results, validation errors and unavailable responses. Smoke-test single and multiple artists against a live local backend with a Ticketmaster key.

## 2. Later work

- Revisit Apple Music favorites once MusicKit developer credentials and a test subscriber are available. Keep user authorization and favorites in the browser, and prefer verified artist identity matches where available.
- Consider city-only browsing once the backend supports it.
- Defer Spotify, background sync, cross-device accounts, alerts, and public deployment.
