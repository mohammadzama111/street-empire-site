# Street Empire — website

The playable home of Street Empire (Open World City): https://street-empire-game.vercel.app

- `index.html`, `styles.css`, `app.js` — the site shell: intro, Android download, browser preview, settings, menus.
- `game/` — the current web preview exported from the game repo (`zamacity`, branch `v6-rebuild`, root `index.html` + `js/`). Unmodified game code; the site embeds it in a frame and only themes the frame's presentation at runtime.
- `faq.html`, `privacy.html`, `terms.html`, `404.html` — help, policy and not-found pages, all served from the same stylesheet.
- `assets/` — the game icon, key art, app icons.
- `vercel.json` — long-lived caching for `game/` and `assets/`, security headers.

Static site, no build step, no backend and no user data. Push to `master` to deploy.
