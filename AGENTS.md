# AGENTS.md

Guidance for AI coding agents working in this repository.

## What this is

"Типа тетеревятник" — that's the game's actual title, used verbatim in
`<title>` and the in-app header (`#app-title` in `index.html`); don't shorten
it to "Тетеревятник" in UI copy. It's an offline party word game (PWA). One
device is passed
around; the screen shows a random noun and a random letter, and the current
player must explain the word using only words that start with that letter.
No accounts, no backend, no build step. See [PLAN.md](PLAN.md) for the full
design rationale and rejected alternatives.

## Running it

There is no build step and no package.json — it's static HTML/CSS/JS served
as-is. Serve the repo root with any static file server, e.g.:

```
npx http-server -p 8080 -c-1
```

(`.claude/launch.json` already configures this for the browser-preview tool.)

There is no lint or test suite in this project.

## Architecture

- `index.html` / `style.css` / `app.js` — the entire game. `app.js` loads
  `words.json` once, shuffles it (Fisher–Yates), and walks through it
  sequentially, reshuffling when exhausted. Advancing (tap anywhere, or the
  "Дальше" button) is the *same* action as skipping — there's no separate
  correct/skip state, no score, no timer, by design. Tap-to-advance on the
  background is disabled when the "hide task" setting is on (see below) —
  then "Дальше" is the only way to advance.
- Letter selection lives in `pickLetter(word, alphabet)` in `app.js`: picked
  from either `ALPHABET_CLASSIC` (a fixed easy-letter set, `ПОРСТКВМЗДНЛ`) or
  `ALPHABET_ALL` (all Russian letters except Ъ, Ь, Ы — no words start with
  those), re-rolled if it matches the word's own first letter.
- Settings (dictionary placeholder, letter set, "2 words to choose from",
  "hide task") live in `localStorage['teterev:settings']`, read/written by
  `loadSettings()`/`saveSettings()` in `app.js`; the settings panel applies
  changes immediately, no save button. When "2 words" is on, `app.js` runs
  a small `single`/`choice` render state machine instead of drawing one word
  at a time — see `renderSingle`/`renderChoice`/`advance` in `app.js`.
- "Hide task" blurs `.word`/`.letter` (via a `blurred` class on the
  container, applied fresh by `renderSingle`/`renderChoice` on every new
  word) and reveals them only while the container is pressed
  (`makeRevealable()` wires `pointerdown`/`pointerup`/`pointerleave`/
  `pointercancel`). In choice mode each `.choice-card` is revealable
  independently. The hint text is a plain sibling `.reveal-hint` element
  (not a `::after` pseudo-element) — a pseudo-element would inherit the
  parent's blur/`color: transparent`, making the hint itself invisible.
- `sw.js` is a cache-first service worker. **When you change any cached
  asset (html/css/js/words.json/icons), bump `CACHE_NAME`** — otherwise
  browsers keep serving the stale cached version and changes appear not to
  take effect. During dev, the fix is to unregister the service worker and
  clear `caches` from devtools/console.
- `APP_VERSION` in `app.js` is the classic `MAJOR.MINOR` version shown
  (unobtrusively, in the settings panel footer via `#app-version`) to the
  player. It's bumped by hand, not derived from git. **Bump the minor number
  with any user-visible change you ship** (alongside the `CACHE_NAME` bump
  above, since most such changes touch a cached asset). **Proactively suggest
  bumping the major number** (and resetting minor to 0) when a change is a
  significant milestone or breaking change in how the game works — e.g. a
  new game mode, a redesigned core loop, dropping/replacing a settings
  option — rather than doing it silently; let the user decide since "major"
  is a judgment call.

## Dictionary pipeline (`tools/`)

`words.json` is generated, not hand-written, by cross-referencing two
independent source dictionaries. Those two source files are gitignored
(large third-party downloads, not authored content) — fetch commands are in
the header comment of `tools/build-dictionary.js`. Once present, regenerate
`words.json` with:

```
node tools/build-dictionary.js tools/source-nouns.csv tools/source-common-nouns.txt words.json
```

- `tools/source-nouns.csv` (from Badestrand/russian-dictionary) supplies
  frequency ordering — it's roughly most-common-first.
- `tools/source-common-nouns.txt` (from Harrix/Russian-Nouns, derived from
  Efremova's dictionary) is used purely as a validity filter: a word only
  survives if it also appears here. This is what keeps proper
  nouns/toponyms/abbreviations (e.g. "россия", "ссср") out, since that list
  doesn't contain them.
- A word must appear in **both** lists to make it into `words.json`. Tuning
  knobs (blacklist, length bounds, target count) are constants at the top of
  `tools/build-dictionary.js`.

## Deployment

`deploy/nginx.conf.template` is the nginx site config for the Debian
production host (Certbot-managed HTTPS, static files only, no backend). It
has its own setup instructions in its header comment. Note it deliberately
sets `Cache-Control: no-cache` on `sw.js`/`manifest.json`/`*.html` — combine
that with the `CACHE_NAME`-bump reminder above when shipping a change.

Deploys are automated: [.github/workflows/deploy.yml](.github/workflows/deploy.yml)
rsyncs the static files (same exclude list as above — no `.git`, `tools`,
`*.md`, `.claude`, `deploy`, `.github`) to the server on every push to
`master`. It needs these repo secrets: `DEPLOY_HOST`, `DEPLOY_USER`,
`DEPLOY_SSH_KEY` (private key whose public half is in the server's
`authorized_keys`), and optionally `DEPLOY_PORT`/`DEPLOY_PATH` (default
`22`/`/var/www/teterev`).
