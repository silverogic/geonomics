# Geonomics Stock Proxy (Cloudflare Worker)

Near-real-time Yahoo Finance quote proxy with CORS + 60s edge cache.

## Deploy

```bash
cd workers/stock-proxy
npx wrangler login     # once
npx wrangler deploy    # choose Yes if prompted to register a *.workers.dev subdomain
```

Copy the printed `https://geonomics-stock-proxy.<account>.workers.dev` URL and set it as
`VITE_STOCK_PROXY_URL` (local `.env.local` and the GitHub repo Actions **Variable**).

Edit `ALLOWED_ORIGINS` in `wrangler.toml` if the site is served from a different origin.

## Optional: Real-time Visitor Counter (Cloudflare D1)

To enable real daily & total unique visitor counting (`/?visit=1`) in the Footer:

```bash
cd workers/stock-proxy
npx wrangler d1 create geonomics-visitors
```

Copy the printed `database_id` into `wrangler.toml` under `[[d1_databases]]` (`binding = "VISITOR_DB"`), then redeploy with `npx wrangler deploy`. Tables are auto-created on the first request.

## Optional: Google Login + Favorite Countries Sync

Lets visitors sign in with Google so their favorite countries sync across
devices (`POST /?auth=sync`, `POST /?auth=delete`). Everything stays disabled
until configured; the site works unchanged without it.

Setup:

1. In [Google Cloud Console](https://console.cloud.google.com/apis/credentials),
   create an **OAuth client ID** of type **Web application**.
2. Under **Authorized JavaScript origins**, add `https://silverogic.github.io`
   and `http://localhost:5173` (for local dev). No redirect URI is needed —
   the site uses Google Identity Services in the browser.
3. Set the client ID in `wrangler.toml` as `GOOGLE_CLIENT_ID` (uncomment the
   placeholder) and redeploy with `npx wrangler deploy`. The Worker verifies
   each ID token against this client ID before touching the database.
4. Set the same client ID as `VITE_GOOGLE_CLIENT_ID` for the frontend build
   (local `.env.local` and the GitHub repo Actions **Variable**), alongside
   the existing `VITE_STOCK_PROXY_URL`.
5. The D1 tables `users` and `user_favorites` are auto-created in the
   existing `VISITOR_DB` database on the first auth request.

The client ID is public by design; no secret is involved. Login state is kept
in the browser's sessionStorage and expires with the Google ID token.
