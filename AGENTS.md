# AGENTS.md

Guidance for AI coding agents working in this repository.

## What this is

"Типа тетеревятник" — that's the game's actual title, used verbatim in
`<title>` and the in-app header (`#app-title` in `index.html`); don't shorten
it to "Тетеревятник" in UI copy. It's an offline party word game (PWA). One
device is passed around; the screen shows a random noun and a random letter,
and the current player must explain the word using only words that start with
that letter.
No accounts, no backend, no build step.

## Design intent

The absences below are deliberate, not gaps — they're what keeps the game a
five-second-to-explain party game. Don't "fix" one without asking first.

- **No timer, no score, no teams, no rounds.** The game is an endless feed of
  word+letter pairs; advancing *is* skipping, so there's no correct/wrong
  state to record in the first place.
- **No start screen** — the first pair is drawn on load, so the game is
  playable the instant it opens.
- **The letter never matches the word's own first letter.** Otherwise the
  explanation degenerates into just repeating the word.
- **Ъ, Ы, Ь are excluded from every letter set** because no Russian word
  starts with them; **Ё and Й are excluded** too, because the handful that do
  aren't enough to explain anything with.
- **The default mode is "2 words to choose from" + "hide task"** — both are
  on in `DEFAULT_SETTINGS`, so a fresh install opens on two blurred cards that
  a tap reveals. Single-word / always-visible is the secondary path a player
  opts into, not the baseline: when changing gameplay, get choice+concealed
  right first.
- **Words don't repeat until the dictionary runs out** — hence the shuffled
  queue walked in order, rather than an independent random pick per draw.
- **"Hide task" guards against accidental over-the-shoulder glances**, not
  against the moment the phone is handed over. That's why a reveal always
  expires by itself: the failure mode being designed against is a player
  forgetting the word is on screen.
- Considered and left out for now: timer, teams/scores, themed dictionaries
  (the `dictionary` key in `DEFAULT_SETTINGS` is a leftover stub from a
  removed setting, with no UI behind it), sound/haptics, stats, localisation
  into other languages.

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
  correct/skip state (see Design intent above). Tap-to-advance is
  disabled when the "hide task" setting is on (see below) — a tap then
  reveals/hides instead, and "Дальше" is the only way to advance. Every new pair
  replays a `card-enter` slide-in via `playEnter()`, which removes and re-adds
  the `enter` class around a forced reflow — without that reflow the animation
  only plays once. In choice mode `#choice-1` is delayed 80ms so the two cards
  arrive in sequence.
- Letter selection lives in `pickLetter(word, letterSet, exclude)` in
  `app.js`: drawn from either `LETTER_SET_CLASSIC` (a fixed subset of
  easy-to-explain letters) or `LETTER_SET_COMPLEX` (the alphabet minus Ё, Й,
  Ъ, Ы, Ь), re-rolled while it collides with the word's own first letter or
  with anything in `exclude` — choice mode passes the first card's letter
  there so the two cards never show the same letter.
- Settings (letter set, "2 words to choose from", "hide task") live in `localStorage['teterev:settings']`, read/written by
  `loadSettings()`/`saveSettings()` in `app.js`; the settings panel applies
  changes immediately, no save button. When "2 words" is on, `app.js` runs
  a small `single`/`choice` render state machine instead of drawing one word
  at a time — see `renderSingle`/`renderChoice`/`advance` in `app.js`.
- "Hide task" blurs `.word`/`.letter` (via a `blurred` class on the card,
  re-applied by `resetConcealment()` on every new word) and reveals them on
  a tap anywhere in `#screen`; after `REVEAL_MS` they re-blur on their own,
  and a second tap hides them immediately. The point of the mode is guarding
  against accidental over-the-shoulder glances, so nothing stays revealed
  indefinitely. In choice mode both `.choice-card`s reveal together — the
  same player reads both. The countdown is a `.reveal-timer` bar pinned to
  the card's bottom edge, animated by restarting a `transform: scaleX()`
  transition (hence the forced reflow in `reveal()`); it is visible only
  while `#screen` carries the `conceal` class. The hint text is a plain
  sibling `.reveal-hint` element (not a `::after` pseudo-element) — a
  pseudo-element would inherit the parent's blur/`color: transparent`,
  making the hint itself invisible.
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
  frequency ordering — it's roughly most-common-first. It also capitalizes the
  `bare` form of proper nouns ("Украина", "Россия"), which the build checks
  *before* lowercasing — that casing is the only reliable proper-noun marker,
  since the Harrix list does contain a few archaic lowercase homonyms of
  toponyms ("украина" = окраина, "берлин" = a kind of old carriage).
- `tools/source-common-nouns.txt` (from Harrix/Russian-Nouns, derived from
  Efremova's dictionary) is used purely as a validity filter: a word only
  survives if it also appears here. This is what keeps proper
  nouns/toponyms/abbreviations (e.g. "россия", "ссср") out, since that list
  doesn't contain them.
- A word must appear in **both** lists to make it into `words.json`: the
  first establishes that the word is common enough to be guessable, the
  second that it's a real common noun rather than a proper noun someone
  happens to use often. Neither source alone gives both properties, which is
  why the pipeline exists instead of just shipping one of the files.
- Tuning knobs (profanity blacklist, length bounds, target count) are
  constants at the top of `tools/build-dictionary.js`. The length bounds
  exist for legibility on a phone at the game's display size, not for
  difficulty.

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
