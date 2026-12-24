# Hosting the PokeFocus web app

The web app is a static Expo export served by **Cloudflare Pages**: a global CDN with no bandwidth bill, HTTPS
and Brotli out of the box, and free for this app's size. The only server code is two Pages Functions
that forward to Neon: sign-in and the API. The API itself stays where it is (the Neon Function in `server/`), and so
does the database.

| Piece | Where |
| --- | --- |
| Static app (built into `web-build/`) | `npm run web:build`: `expo export --platform web` |
| HTML shell, install manifest, icons, response headers | `public/` (Expo copies it into the export) |
| Sign-in proxy, `/neon-auth/*` to Neon Auth | `hosting/functions/neon-auth/[[path]].js` |
| API forwarder, `/api/*` to the Neon Function | `hosting/functions/api/[[path]].js` |
| Pages project settings | `hosting/wrangler.toml` |

## Why the proxy

Neon Auth keeps the session in a cookie. Served from its own host, that cookie is third-party to the web app, and
browsers drop it, so every reload would sign you out. The page calls its own origin (`src/config.js`), and the
function forwards to Neon Auth, signing requests with the trusted app origin and making the cookie first-party.
It accepts requests only from this site's own pages. Development (`metro.config.js`) and the desktop shell
(`desktop/src-tauri/src/server.rs`) do the same.

The phone app, the desktop shell and the dev server sign in through this proxy too.

## Why the API forwarder

Some networks (Jio, home and mobile) refuse DNS lookups for `*.aws.neon.tech`, so the API's own address can't be
reached there. The app tries that address first and `/api` on this site when it fails (`src/logic/routes.js`), which
keeps most of the app's frequent polling off the Pages Functions request allowance.

Deploy the site **before** shipping a phone or desktop build that relies on these.

## What makes it fast

- Every file under `/_expo/static/` and `/assets/` has a content hash in its name, so `public/_headers` caches it
  for a year (`immutable`). `index.html` revalidates on each visit, so a new deploy is live straight away and
  returning visitors download only what changed.
- Icon fonts and sounds are fetched only when a screen uses them, not up front.

## First deploy (once)

1. Make a free Cloudflare account.
2. `npx wrangler login` (opens the browser; the login is kept in `D:\Apps\xdg-config\.wrangler`).
3. `npm run web:deploy`. The first run creates the `pokefocus` Pages project and prints its URL,
   `https://pokefocus-85g.pages.dev`. (`pokefocus.pages.dev` is someone else's site: never send anything there.)

## Every release

```powershell
npm run deploy:api     # only when server/ changed; the API goes first, the client after
npm run web:deploy     # tests, export, upload
```

Each deploy is immutable and kept: roll back from the Pages project's Deployments tab in the Cloudflare dashboard.
`wrangler pages deploy --branch <name>` makes a preview deployment on its own URL instead of production.

## Try the production build locally

```powershell
npm run web:preview    # http://localhost:8788, with the real proxy running in workerd
```

## Custom domain

Add it in the Pages project (Custom domains). Nothing in the app changes: it uses `window.location.origin`, and
the proxy presents the registered app origin to Neon Auth, so the new domain needs no Neon Auth registration.
