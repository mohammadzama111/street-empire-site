# Street Empire — website

The playable web home of Street Empire (Open World City).

- `index.html`, `styles.css`, `app.js` — the site shell: intro, play, settings, menus.
- `game/` — the current web build exported from the game repo (`zamacity`, branch `v6-rebuild`, root `index.html` + `js/`). Unmodified game code; the site only embeds it in a frame and themes the frame's presentation.
- `assets/` — the game icon and key art.
- `vercel.json` — long-lived caching for `game/` and `assets/`.

Deploys are static. No build step.

Live at https://street-empire-game.vercel.app
