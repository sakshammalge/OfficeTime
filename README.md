# Office Sidequests

A small escape for office downtime: a finish-time countdown, sixteen minigames (Whodunit, Hangman, Battleship, Four in a Row, and Dots & Boxes also play against the computer or in online rooms, and Poker is played online with friends), three visual themes, an AI-written daily thought (with a bundled fallback), and an optional AI-powered desk companion that changes with the theme: Satoru Gojo, Deadpool or Michael Scott (Google Gemini by default, or a local model if you prefer).

## Pages

| Page | Address | What is there |
| --- | --- | --- |
| Home | `#/` | The countdown, the thought of the day, the last games you played and **Join room**. |
| Arcade | `#/arcade` | All the games, with filters. |
| Play together | `#/together` | **Join room**, and the games you can host online. |
| A game | `#/play/<game>` | For example `#/play/2048` or `#/play/tictactoe` (the ids are in `src/games/ids.ts`). |

The addresses are after the `#`, so they work on any static host, and the browser's Back and Forward work. A room code alone is enough to join from Home or Play together: the site finds which game, or poker table, it belongs to.

## How the code is laid out

- `src/themes/`: one kit per theme, in `anime`, `heroes` and `office` (shown as Sitcom). `kit.ts` is the contract: the pieces every theme supplies (logo, home, arcade, Play together, game covers, backdrops, setup, room, result and player tokens), with their props. Each theme's `index.ts` gathers them, `art/` draws the illustrations as SVG strings (shown through `Art.tsx`, never with user text), and its CSS is scoped to `[data-theme=...]`. Only the chosen theme's kit is loaded.
- `src/shell/`: what surrounds every page: top bar, phone tab bar, in-game bar, theme menu, notices and the companion's place.
- `src/games/frame/`: the layout the games share (board in the middle, players and numbers around it).
- `src/ui/`: buttons, inputs, icons and other small parts.

Fonts (Figtree, Zen Maru Gothic, Barlow Condensed and Zilla Slab) are bundled through the `@fontsource` packages under the SIL Open Font License, so no font is fetched from another site.

## Run locally

Use Node.js 24 or newer (below 27) and npm.

```powershell
Set-Location 'C:\Users\v-sakmalge\Downloads\Additional\EntertainingTime'
npm install
npm run dev
```

Open the localhost URL printed by Vite. The dev server also hosts the companion API, online poker and online rooms, on this computer only.

```powershell
npm test
npm run lint
npm run build
npm run preview
```

### Production form

`npm run build` writes the site to `dist`. `npm start` then runs one Node server (`server/index.ts`) that serves `dist`, the companion API, `/healthz`, poker tables and online rooms together. It runs TypeScript directly, so there is no second build step, and it reads `.env` and `.env.local` if they exist.

```powershell
npm run build
npm start
```

It listens on port 10000 and on loopback (`127.0.0.1`) only, unless you change that below. The Gemini key is read once at start and never reaches the browser bundle.

| Variable | Default | What it does |
| --- | --- | --- |
| `GEMINI_API_KEY` | none | Google AI Studio key for the companion and daily thought. Without it the companion shows as away and the daily thought comes from the built-in collection. |
| `PORT` | `10000` | Port to listen on. |
| `HOST` | `127.0.0.1` (`0.0.0.0` on Render) | Network address to listen on. |
| `PUBLIC_HOST` | none | Comma-separated host names (with `:port` if needed) this site may be reached by. Setting it switches on public mode, see below. |
| `GEMINI_DAILY_LIMIT` | `400` | Public mode: Gemini requests per UTC day for everyone together. |
| `GEMINI_VISITOR_DAILY_LIMIT` | `40` | Public mode: Gemini requests per UTC day per visitor. |
| `TRUSTED_PROXY_HOPS` | `1` | Public mode: how many proxies sit in front of the server, used to read the visitor's address from `X-Forwarded-For` (1 to 10). On Render, when unset, Cloudflare's `CF-Connecting-IP` header is used instead. |

Public mode (when `PUBLIC_HOST` is set, or on Render) only accepts requests whose `Host` is one of the allowed names, applies the daily caps and per-visitor limits, and refuses the local AI provider. Without it, the server is in loopback mode: only this computer can use it and there are no daily caps.

### Try it on phones over the same Wi-Fi

Poker and online rooms need several devices, so you can test them from your phones before deploying. Find this computer's LAN address (for example `192.168.1.20`) with `ipconfig`, then in PowerShell:

```powershell
npm run build
$env:HOST = '0.0.0.0'
$env:PUBLIC_HOST = '192.168.1.20:10000'
npm start
```

On each phone open `http://192.168.1.20:10000` (use the same address on this computer too; `localhost` is refused in public mode). Plain `http` is accepted only for private LAN addresses such as `192.168.x.x`, `10.x.x.x` and `172.16-31.x.x`. A different port needs the same change in `PUBLIC_HOST`. `npm run dev` is for this computer only; use `npm start` for phones.

When you are done, stop the server with Ctrl+C and clear the variables, or the next `npm start` in that window stays exposed:

```powershell
Remove-Item Env:HOST, Env:PUBLIC_HOST
```

Things to know first:

- Windows Firewall may ask whether Node.js may accept connections. Allow it on private networks only.
- This opens the site to **everyone on that network**, including use of your Gemini key (up to the daily caps above), for as long as it runs.
- Office networks often block device-to-device traffic or forbid this, so a home Wi-Fi is better.

The countdown, games, and companion artwork work as a static website with no keys, accounts, or network access, but poker, online rooms and companion dialogue need this server. A separately hosted static build shows the companion as away and cannot play poker or join online rooms; the key is never placed in the browser bundle and the two providers never fall back to each other. This project uses React, TypeScript, Vite, plain CSS, Vitest, React Testing Library, and the `ws` package for poker and room connections.

## Desk companions and AI

The companion stands in a place each page makes for it, such as beside the countdown on Home or at the side of a game board. Where a page has none, it stands bottom right on wider screens; on phones it is reached from **Chat** in the tab bar. Click the character (or **Chat**) to open the chat; its settings button mutes automatic reactions, hides the companion or clears the chat. The selected theme decides who is there: **Anime** brings **Satoru Gojo**, **Heroes** brings **Deadpool** and **Sitcom** brings **Michael Scott**, each with their own SVG drawing, personality instructions and countdown lines. These are franchise characters; `themeCharacters` in `src/companion/characters/index.ts` picks who is shown, and each one lives in its own folder under `src/companion/characters/` (see the README there). Idle and hover movements are controlled by CSS, never the model. Reduced-motion mode uses static poses. **Close** or **Escape** closes chat and cancels a pending manual reply, but automatic reactions remain enabled; **Hide companion** leaves a **Show desk companion** button.

The companion packs a bag with 15 minutes remaining and gets ready to leave with 5 minutes remaining. Completion only appears with a valid user-set finish time. These phases do not measure verified attendance or infer how long you have worked.

With Gemini the companion **connects automatically when the page loads** (and again when it becomes available after being hidden or after private pass & play); the status check only asks Google whether the model exists and sends none of your data. It never retries in a loop. With the local provider, open the chat and select **Connect locally**. Opening chat, hovering, and connecting do not send a chat or generate a greeting.

**When the AI is not configured or cannot be reached** (no key, no internet, a static host), visitors see the character as usual, and the chat says they are away for now, with a **Try again** button. No technical reason is shown to visitors. The daily thought comes from the built-in collection, and everything else works.

### Gemini setup (default)

The companion uses Google's Gemini API through its OpenAI-compatible endpoint, model `gemini-3.5-flash-lite` with minimal reasoning. It needs an internet connection and an API key:

1. Create a key in [Google AI Studio](https://aistudio.google.com/apikey).
2. Copy `.env.example` to `.env` or `.env.local` and set `GEMINI_API_KEY=` to your key. Both files are git-ignored and both are read; never commit a key.
3. Restart `npm run dev` (or `npm start`). The key is read once at server start. On a deployed site you enter it in the host's dashboard instead, see below.
4. Open the site. The companion connects by itself (see below); its panel says the companion is here.

The key is read by the server only (it is not a `VITE_` variable and is never bundled, logged, or returned to the browser). The server always calls the fixed Google endpoint; the browser cannot choose a URL, model, or key. Without a key nothing is sent, and `npm start` says `no Gemini key` in its start-up line. If the companion stays away, check the key, the model name, your quota or rate limit ([aistudio.google.com/rate-limit](https://aistudio.google.com/rate-limit)) and your connection. The bridge never silently switches to the local model.

**What is sent to Google once the companion has connected automatically:** your chat messages (only when you send one) (and up to six previous exchanges for that character), the bounded public activity summaries (at most once a minute) described below (navigation/settings, solo-game moves and numeric progress, public results), and the countdown context (theme, current game, sound on/off, timer stage, and seconds remaining). Brick Breaker, Alien Waves, and Maze Chase count as solo games: starts, pauses, resumes, and cleared levels or waves go with the score, level, and lives, and the end of a run is a public result. Four in a Row and Dots & Boxes against the computer send no moves, only the result. Tic-Tac-Tactics and Whodunit-vs-computer commentary also sends the board string, or the category, question, yes/no answer and remaining count. **What is never sent:** private pass & play data (Whodunit selections, Hangman words, Battleship placements and shots), anything from online rooms, the computer's secret or candidate names, raw typing or typed text in games, storage contents, files, or your API key. Do not enter work or private information in chat.

**Google's data use:** on the free tier, Google may use submitted content to improve its products; on paid usage it does not. See Google's Gemini API terms for the current policy. The chat panel always shows a short notice of this. **Mute automatic reactions** or **Hide companion** stops automatic activity from being sent; the companion is also fully absent during Inner Clock, private pass & play, online rooms and online poker. To avoid any Google traffic from the companion, set `provider: 'local'`.

### Local AI (optional)

To use a local model instead, set `provider: 'local'` in **`companion.config.ts`**. No key or network is needed, and nothing leaves your machine. This is for running on your own computer: a public site (`PUBLIC_HOST` set, or Render) refuses the local provider. The Toolkit instructions below apply only to this provider.

#### Installed Toolkit runtime

The inference address, exact model IDs, provider, and all dialogue/rate limits live in **`companion.config.ts`**. The verified installed non-reasoning model is `phi-4-mini-instruct-openvino-gpu:2`, not the `phi-4-mini` alias. Its existing cache uses the OpenVINO GPU execution provider. The reasoning model is not used as a fallback.

This machine's runtime is the **VS Code AI/Foundry Toolkit inference agent**, not a `foundry` executable on PATH. The already-installed model successfully answered a real local request. No models or tooling were downloaded to enable this feature.

If the agent is not running, open a separate PowerShell terminal and start the installed agent:

```powershell
$toolkit = Get-ChildItem "$env:USERPROFILE\.vscode\extensions" -Directory |
  Where-Object Name -Like 'ms-windows-ai-studio.windows-ai-studio-*' |
  Sort-Object Name -Descending | Select-Object -First 1
if (-not $toolkit) { throw 'AI Toolkit is not installed in the stable VS Code extension directory.' }
& (Join-Path $toolkit.FullName 'ai-mlstudio\bin\Inference.Service.Agent.exe') --urls 'http://127.0.0.1:5272'
```

For an Insiders-only installation, use `.vscode-insiders\extensions` instead. Keep that terminal open. Do not start a second agent if port 5272 is already owned by a running Toolkit instance; reuse it. Do not expose this service on a network interface.

In another terminal, explicitly load the existing cached model without downloading anything or unloading other models:

```powershell
$model = [uri]::EscapeDataString('phi-4-mini-instruct-openvino-gpu:2')
$cache = Join-Path $env:USERPROFILE '.aitk\cache\models\Microsoft\phi-4-mini-instruct-openvino-gpu-2\v2'
if (-not (Test-Path -LiteralPath $cache)) { throw 'The expected installed model cache is missing. Do not download a replacement automatically.' }
$path = [uri]::EscapeDataString($cache)
Invoke-RestMethod "http://127.0.0.1:5272/openai/load/${model}?unload=false&ep=OpenVINOExecutionProvider&path=$path"
Invoke-RestMethod 'http://127.0.0.1:5272/openai/loadedmodels'
```

Toolkit may return an empty `/v1/models` list even after successful loading. The bridge checks `/openai/loadedmodels` as well; the exact configured ID must be listed. If the runtime unloads an idle model, rerun the load command and select **Try again**. A missing/incompatible OpenVINO GPU/provider must be resolved locally in Toolkit; no cloud/model substitution happens automatically.

Then run `npm run dev` (or `npm run build` followed by `npm run preview`), open the printed `127.0.0.1` address, and select **Connect locally** (Gemini connects automatically). Both Vite modes, and `npm start` by default, bind to loopback. The bridge only exposes fixed status/chat routes, rejects cross-origin requests and unknown payload fields, and cannot forward to a browser-supplied URL/model or execute model output.

#### Chat, reactions, and privacy

- Each character has separate in-memory chat history, so switching themes switches chats. **Clear chat** clears the current character, including a pending turn. Refreshing clears all chats. Hidden/minimized state, and automatic-reaction preference are stored separately under `office-sidequests:companion:v1`; existing countdown/record storage is unchanged.
- Meaningful public actions are logged in a **session-only, 200-entry memory buffer**, never persisted or written to bridge logs. This covers navigation/settings, countdown changes, companion controls, solo-game moves and numeric progress, and completed public results. Repeated actions are aggregated into at most 24 activity summaries per review; activity older than two minutes is excluded. No mouse tracking, DOM scraping, raw keystrokes, typed text, chat content, hidden cards, private words/selections/boards, storage dumps, or files enter this feed.
- Inputs are limited to 1,000 characters, history to six previous exchanges and 6,000 characters, chat output to 120 generated tokens/600 displayed characters, automatic decisions to 120 tokens per attempt with at most 240 characters of speech, and play-along commentary to 60 tokens/160 characters at least 2.5 seconds apart. Gemini requests add 512 tokens of headroom to these output limits (`thinkingHeadroomTokens`) because its thought tokens can count against them; displayed text keeps the same character limits. Requests have a 60-second timeout, byte limits, one inference at a time, and a three-second manual-message interval. A malformed automatic decision gets **one format-correction attempt**, sharing the original timeout and cancellation signal; only a bounded fragment of that decision, never chat history, is included. The bridge logs the validation reason without model text or activity contents. If correction fails, an explicit error remains visible, manual chat stays connected, and new public activity can prompt another review. Transport/model failures still require **Try again**. Failed turns and malformed decisions are never fabricated or treated as successful silence.
- After connecting, new public activity and changing countdown context can be reviewed **at most every 60 seconds** (`reviewIntervalMs`, kept low for cloud quota and to send less data). The model decides whether a reaction is worthwhile and may explicitly choose silence; there are no fixed spoken milestone triggers. Routine actions usually need no comment. Reviews include only minimal current theme/game/sound/countdown context and up to three prior automatic reactions for the current character, never chat history. There is a **60-second minimum gap between spoken reactions and no hourly cap**. No inference runs when there is nothing new, during another request, or during that speech cooldown. Suppressed/background activity is discarded rather than replayed.
- Reactions appear in a separate, non-modal **speech bubble above the character**, without opening chat or moving keyboard focus. Reading time scales with text length, bounded to **5–15 seconds**; hovering/focusing the bubble pauses dismissal, and **Dismiss** closes it immediately. Chat remains usable while a review is running and takes priority over inference.
- **Hide** and **Mute automatic reactions** stop automatic reviews without affecting the countdown; closing chat does not. Backgrounding cancels pending work. Switching themes, clearing chat, hiding, private-game entry, and unmounting invalidate late responses. Closing chat invalidates a pending manual response but allows an in-progress automatic decision to finish.
- The entire companion, restore control, and automatic activity are absent throughout **Inner Clock**. Attendance completion sound/notices are also suppressed there; the saved countdown still completes normally, with no deferred cue on return.
- **Play-along commentary:** in Tic-Tac-Tactics and Whodunit vs computer, after connecting, the companion playfully roots for the computer and comments only at key moments. Tic-Tac-Tactics: game start, blocks, threats, forks, and the result. Whodunit: start, big eliminations, few candidates left, and the result. It appears in the speech bubble. Only the public fields needed are sent: the board string for Tic-Tac-Tactics; the category, question ID, yes/no answer, and remaining count for Whodunit. The computer's secret and candidate names are never sent. Commentary is bounded to 160 characters and 60 generated tokens, at least 2.5 seconds apart, with a one-slot queue where results win; if the model is busy, a moment is skipped silently. Muting or hiding the companion stops it. It counts as speech, so automatic reviews rest for 60 seconds afterwards.
- During **pass & play** setup, handoffs, and gameplay (and the opponent choice screen), companion text/chat are hidden and pending requests are cancelled. Whodunit selections, Hangman words, Battleship placements/shots, and other private match data never enter companion context. At match end, only a public outcome can produce a stateless reaction; earlier chat stays closed until returning to the arcade. Vs-computer modes are public: the companion stays visible and chat is available.
- This is a shared-device website, not separate private player accounts. Returning to the arcade can expose earlier deliberately entered chat; clear it before passing the device if needed. Avoid sharing private information.

There are no needs, neglect penalties, streaks, guilt messages, or incentives to remain at the office. The companion is optional company, not another responsibility.

## Poker

Poker is No-Limit Texas Hold'em for 2 to 8 players, each on their own device. It uses **play chips only, with no value**: there is no real money, no prizes, and nothing to buy or cash out.

**How to play**

1. Open **Poker** in the Arcade and enter a nickname (1 to 16 characters).
2. Choose **Create table**, then share the 6-character code or the link (`/?table=CODE`) with friends. They open the link, or choose **Join with code** and type it.
3. The host presses **Start** once two players with chips are seated. Everyone starts with 2,000 chips and blinds are 10/20. The next hand begins about 6 seconds after each one ends.
4. On your turn choose fold, check, call or raise. Raises have a slider plus half-pot, pot and all-in buttons. The result explains the winning hands in words.
5. The host can add or remove **bots** (clearly labelled "Bot") and remove players. If the host leaves, another player becomes host. Players can join or leave between hands, and a player who runs out of chips can take fresh play chips.

**Timer and reconnecting.** You have 30 seconds per turn. When time runs out you check if you can, otherwise you fold; after two timeouts in a row you are sat out until you return. Refreshing the page or losing your connection briefly keeps your seat (a random token in `sessionStorage` restores it). A seat is released after 5 minutes away. Empty or bot-only tables close after 5 minutes.

**Privacy.** The server deals and decides everything; clients only send the action they want. Other players' hidden cards, and the deck, stay on the server until showdown, and bots see only what a person at their seat would see. Your nickname and moves go to this site's server and nowhere else. Tables live in the server's memory only: nothing is saved to disk, and a table disappears when the server restarts. The companion is hidden during poker and nothing about poker is sent to Gemini. There is no chat, no account and no saved history.

Tables are limited to 50 on the server, with limits per network on creating tables and on wrong codes. Joining a table needs its code.

## Online rooms

Whodunit, Hangman, Battleship, Four in a Row, and Dots & Boxes can also be played with friends on their own devices: open the game and choose **Online with friends**, or pick it on the Play together page.

**How to play**

1. Enter a nickname (1 to 16 characters) and choose **Create a room**. Hangman asks for the number of rounds (1, 2, 3 or 5), Whodunit for a category, and Dots & Boxes for a board size; Battleship and Four in a Row have nothing to set.
2. Share the 6-character code or the link (`/?room=CODE&game=hangman`, or `battleship`, `whodunit`, `fourrow` or `dots`). Friends open the link, or type the code into **Join room** on Home or Play together.
3. Battleship, Whodunit, and Four in a Row are for two players and start as soon as both are in. Hangman takes 2 to 8 and Dots & Boxes 2 to 6, and the host presses **Start match**.
4. After a match, **Play again** starts the next one once both players ask (in Hangman and Dots & Boxes the host starts it). Wins are counted per seat while the room lasts. The host can remove players and change the settings between matches.

**The games online**

- **Battleship:** both players place their fleets at the same time, then take one shot each, also after a hit. The other fleet stays on the server until the match is over.
- **Hangman:** players take turns setting a secret word, and everyone else guesses it at the same time on their own board, with six wrong letters each. A solve is one point and the highest score wins; ties are allowed. Someone who joins during a word starts guessing with the next one. Others see how far you are, never your letters.
- **Whodunit:** both pick a secret, then take turns typing one yes/no question or making a final guess. The other player answers yes, no or unsure (after unsure you ask again). A correct guess wins and a wrong one loses. You rule cards out yourself, only on your screen.
- **Four in a Row:** take turns dropping discs into a 7-by-6 rack; four in a line wins and a full rack is a draw. Who starts alternates between matches. A player who leaves mid-match forfeits it.
- **Dots & Boxes:** take turns drawing one line; closing a box claims it and you draw again. The host picks Small (3 by 3), Medium (5 by 5, the default) or Large (7 by 7) boxes, and the starting player rotates between matches. Someone who joins mid-match watches and plays in the next one. A player who leaves keeps their boxes on the board but cannot win; if only one player is left, they win. The host can remove someone who is away so the others can carry on. Most boxes wins and ties are allowed.

**Reconnecting.** There are no turn timers. Refreshing or briefly losing your connection keeps your seat (a random token in `sessionStorage` restores it), and others see you as away. A seat is released after 5 minutes away. If you go back to the arcade the seat is kept for those 5 minutes, and **Leave room** gives it up. When the host leaves, or is away for 30 seconds, another player becomes host.

**Privacy and limits.** The server decides every move and only sends you what you are allowed to see. Your nickname, moves, secret words and typed questions go to this site's server and never to Google, and the companion is hidden while you play online. Rooms live in the server's memory only: nothing is saved to disk, and **every room ends when the server restarts**. A room closes after 5 minutes with nobody connected, or after 2 hours without a move or message. The server holds at most 50 rooms, with limits per network on creating rooms and on wrong codes.

## Deploy to Render

`render.yaml` describes one free Render web service for this site. These are steps for you to do yourself; nothing here runs automatically, and **this setup has not been tested on Render yet**.

1. Check that `.env` and `.env.local` are not in git: `git ls-files .env .env.local` should print nothing, and `git check-ignore .env` should print `.env`.
2. The repository is already on GitHub. Check that the changes you want are merged to `main`, which Render deploys from.
3. In the Render dashboard, first check whether an `office-sidequests` service already exists.
   - If it does not, choose **New > Blueprint**, connect the repository and review the plan. When asked, enter `GEMINI_API_KEY`. Creating the Blueprint starts the first deploy.
   - If it does, Render will not ask for the key again (a `sync: false` value is only asked for at first creation). Add `GEMINI_API_KEY` under the service's **Environment** if it is missing, then deploy.

   The key is deliberately not in `render.yaml`. Use a key from a project with no billing enabled (see Limits).
4. After the deploy, open `https://<your-service>.onrender.com/healthz`: it should show `ok`. Then open the site and check the companion connects.
5. Test poker with two devices: create a table on one, join from the other by link, add a bot, play a hand, refresh one device and confirm it keeps its seat.
6. Test an online room with two devices: create a Battleship, Whodunit, Hangman, Four in a Row or Dots & Boxes room on one, join from the other by link, and play a turn.
7. Check visitor addresses are read correctly. On Render, with `TRUSTED_PROXY_HOPS` unset, the server uses the `CF-Connecting-IP` header that Cloudflare sets, and falls back to `X-Forwarded-For` if it is missing or not an address. If this goes wrong, visitors share one address and so **share limits**. To test, set `GEMINI_VISITOR_DAILY_LIMIT` to `1` for a while (one network then gets 4 chats a day), send one chat from each of four private windows on one network, then one from a second network (for example your phone on mobile data). The last one should be answered. If it says the companion is resting, the limits are shared: set `TRUSTED_PROXY_HOPS` to `2` or `3` in the dashboard (this switches to `X-Forwarded-For`) and repeat. Put the limit back to `40` afterwards.

Deploys are manual (`autoDeployTrigger: "off"`) because a restart ends every live poker table and online room. Deploy from the dashboard when nobody is playing. `region` is set to `singapore` in `render.yaml`; change it if you prefer another.

### Limits

- **Render's free plan** spins the service down after 15 minutes without traffic, and waking takes about a minute. Open poker and room connections count as traffic. Render may also restart a free service at any time, and every restart or deploy **ends all poker tables and online rooms**, because they are in memory. The service must stay at **one instance**; do not scale it.
- **Daily caps are in memory** and reset when the server restarts, so they are not a guarantee. The dependable protection is a Gemini key from a project **with no billing enabled**, so Google stops at its free quota. Automatic reactions may use at most half of each cap, so chat still works; when a cap is reached the companion says it is resting until tomorrow.
- **Google's data use:** on Gemini's free tier, Google may use submitted messages to improve its products. The companion panel says so, and visitors should not type private information.
- The deployed site publicly serves the bundled character and celebrity photos in `public`. Check you are comfortable with their usage terms (see Star photographs) before deploying. The default companions on `main` are Satoru Gojo, Deadpool and Michael Scott, which are franchise characters rather than originals; `themeCharacters` in `src/companion/characters/index.ts` picks which are shown.
- The site is open to anyone with the link. Strangers can create tables and rooms, but joining yours needs your code.

## Countdown behavior

Enter the local clock time when your full day is reached, then explicitly start the countdown. A time that has already passed resolves to tomorrow; the resolved date/time is shown. Editing the input alone does not change a running timer.

The absolute deadline is saved. Refreshing, reopening, or returning after device sleep does not start a new day or extend it. Remaining time is calculated from the device clock, stops at zero, and stays complete until a new countdown is set. Session progress measures time since you set the countdown, **not verified attendance**. The browser tab title shows the remaining hours:minutes (rounded up), a finish message when complete, and the plain title during Inner Clock.

Completion displays a gentle celebration without ending your game. Sound is off by default and requires opt-in on the current page; browser audio permissions may block playback after reopening. The tab must be open for sound to run. This is not a background alarm or attendance-system integration.

## Arcade

- **Memory Match:** reveal pairs on a Quick (6 pairs), Classic (8 pairs, default) or Big (12 pairs) board, chosen before the first flip. Best result is fewest moves, then fastest time, kept per size, with a 1-3 star rating at the end.
- **Pixel Snake:** pick Chill, Classic or Turbo speed (each keeps its own best), then press an arrow/WASD on the board, tap or swipe to start. Up to two quick turns are buffered and Space pauses/resumes. Every fifth snack drops a short-lived golden bonus worth +30. Leaving the page pauses the game.
- **2048:** use arrow keys/WASD with the board focused, swipe, or the on-screen controls. Matching tiles merge once per move; reaching 2048 lets you keep playing. You get up to three undos per game, and your highest tile is saved.
- **Lightning Reflex:** play a series of five attempts: wait for the signal, then react. False starts are counted separately and do not use up an attempt; backgrounded attempts are invalid. The summary shows your average, fastest time and false starts.
- **Typing Sprint:** pick 15, 30 or 60 seconds and type straight onto the passage; the clock starts with the first character. Each duration keeps its own best. Results show correct-character WPM, accuracy and most-missed characters; pasted input cannot earn a record.
- **Tic-Tac-Tactics:** play X on Easy, Clever (default) or Unbeatable. Who starts alternates when you play again. Wins, draws, and losses are saved per level. Arrow keys move between squares and 1-9 play one.
- **Inner Clock:** get a random whole-second target from 1-7, 1-20 (default) or 12-30, each range with its own best. Press Start, count in your mind with the stopwatch hidden, then Stop. The page's finish-time countdown and its settings are also hidden only in this game to avoid timing hints; the countdown continues in the background. See how early or late you were and your last five rounds, then take a new target or retry the same one. Switching tabs invalidates the round without saving a score.

- **Poker (online, 2-8 players):** everyone plays from their own device at one shared table. See [Poker](#poker).

- **Brick Breaker:** bounce the ball off your paddle and clear every breakable brick to reach the next level. Seven layouts repeat in order, and the ball gets faster with the level and as you keep hitting bricks. The nearer the ball lands to an end of the paddle, the sharper it leaves. Bordered bricks take two hits and striped steel bricks never break. Breaking several before the ball returns to the paddle raises the points, up to triple. Falling tags give a wide paddle (W), extra balls (E), slow time (S), sticky catching (N) or an extra life (L). You start with three lives and can hold five. Move with the mouse, a finger, arrows or A/D; a tap or Space launches, and Space or P pauses. Your best score is saved.
- **Alien Waves:** shoot down each wave of office gremlins before it reaches your desk, sheltering behind three desk dividers that wear away as they are hit and are rebuilt each wave. Higher rows score more, diving gremlins score double, a delivery drone that crosses the top is worth a bonus, and every fourth wave is a boss, the Shredder. Caught badges give triple shot (3) or rapid fire (R) for ten seconds, or a one-hit shield (S). You start with three lives and get one extra at 5,000 points. Arrows or A/D move, Space or Up fires, P pauses; you can also drag on the board, which fires for you on touch screens. The result shows your wave and accuracy, and your best score is saved.
- **Maze Chase:** collect every crumb while dodging four chasers, each with its own habit; the cast changes with the theme. Power items fluster them for a short while so you can bump them for 200, 400, 800 and 1600, and a ! warns that they are about to recover. A bonus item appears twice per maze. Three mazes repeat in order and the pace rises with the level. You start with three lives and get one extra at 10,000 points. Steer with arrows or WASD, by swiping or dragging, or with the on-screen arrows on touch screens; side tunnels wrap around, and Space or P pauses. Your best score is saved.

The three games above pause when you switch away from the window. Their on-screen movement pads are hidden on devices with a mouse, where the keyboard and pointer do the same.

Whodunit, Hangman, Battleship, Four in a Row, and Dots & Boxes each start by asking who you are playing: **Pass and play** (the rules below), **Against the computer**, or **Online with friends** (see [Online rooms](#online-rooms)). Pass & play is for two, except Dots & Boxes, which takes 2 to 6.

- **Whodunit (pass & play):** choose **Bollywood**, **Cricketers**, **Superheroes from movies**, **Sitcom Characters**, or **Harry Potter** before starting. Each category contains 40 distinct candidates; both players share the selected category and shuffled order. Two players pass one device, secretly selecting a candidate behind handoff screens; both may choose the same candidate. Players take turns asking one yes/no question aloud and manually eliminating/restoring cards (**Undo last** reverts the latest tap). A correct final guess wins; a wrong final guess immediately ends the round and awards the other player the win. Both secrets are revealed when the round ends. Final guesses require confirmation and warn that a wrong guess loses; cancelling does not end the turn. Ask about films, shows, or public career facts you both know; the app does not judge spoken answers. Handoff screens are not tamper-proof privacy. Selections and boards are never saved. Restart returns to category selection, clears both boards and secrets, and shuffles a fresh round.
- **Whodunit vs computer:** pick a category; the computer secretly picks a candidate. Ask from a menu of yes/no questions grouped **About them** and **About the name**, each usable once; questions that can no longer split the remaining cards are marked **No longer helps**, and you can tap any remaining card to start a final guess. A win in 5 questions or fewer earns 3 stars, 7 (par) or fewer earns 2. The answers come from a curated trait table in `src/games/whodunit-traits.json` (name questions come from the name on the card), and matching/non-matching cards are eliminated automatically. Make a final guess when ready: correct wins, wrong loses. Your record is the fewest questions on a win. The traits are curated public facts and may contain mistakes.

- **Hangman (2 players):** choose 1-10 rounds (default 3). Each round contains two words: Player 1 sets a secret for Player 2, then roles reverse. Enter a custom word/phrase with 2-50 English letters; spaces and hyphens are allowed and revealed automatically. Input is hidden by default, with a Show secret proofreading toggle. No dictionary check is performed. The guesser uses the on-screen A-Z keyboard (QWERTY rows) or types letters on a physical keyboard; the word shows as letter tiles, lives as six pips, and a loss marks the missed letters. Repeated guesses cost nothing; six wrong distinct letters end the turn. Solving earns one point, failure earns nobody a point. Every selected round is played; highest score wins and ties are allowed. The result card offers a replay with the same number of rounds.
- **Hangman vs computer:** choose 1-10 rounds and a theme (Movies & TV, Animals, Office life, Food & drink, Travel & places, Sports & games, Science & space, or Surprise me for a mix); the computer picks words from a bundled list, and you guess each with the same keyboard and six-wrong-letter limit. Once per word, **Hint** reveals one letter at the cost of a life (never your last). The result reads "You solved X of N", lists each word as solved or missed, and your best is kept. Replay keeps your rounds and theme.
- **Battleship (2 players):** privately place a fixed fleet on each 10-by-10 board: Carrier (5), Battleship (4), Cruiser (3), Submarine (3), Destroyer (2). **Random layout** places the whole fleet for you. Otherwise choose a ship and orientation, then its starting square; ships may touch but cannot overlap or leave the board. Press R to rotate. Choose a placed ship to reposition/remove it, or clear the layout. Arrow keys move between squares, Enter selects/places, and Rotate changes orientation. Locking requires a complete fleet. During gameplay, **Player 1's fleet stays on the left and Player 2's on the right** (top/bottom on narrow screens). Both ship layouts remain hidden: boards show only hit bursts, miss ripples, and fully sunk ships, with sunk counts and a fleet tracker beneath them and a short battle log. Only the opponent's board is targetable. Player 1 fires first: select an untried target, then select it again or press Fire missile. Hits do not grant extra shots. Read the result, then explicitly end the turn and pass the device. Only fully sunk ships are identified; first to sink all five wins. Final results reveal both boards.
- **Battleship vs computer:** the same rules against a computer that answers each shot. Choose Easy (mostly random shots), Normal (hunts around its hits), or Hard (works out where ships can still be) before the battle. Wins, losses, and Hard wins are saved; the result shows shots fired and accuracy and reveals the computer's fleet.

- **Four in a Row (pass & play):** two players take turns dropping discs; the first four in a line, across, down or diagonally, wins. The loser starts the next game (after a draw the other player does). Names and games won are kept only for this visit. Click or tap a column, or choose one with left and right and drop with Enter, Space or down; 1-7 drop straight in.
- **Four in a Row vs computer:** choose Easy, Clever (default) or Expert. Who starts alternates when you play again. Easy and Clever allow three undos per game, each taking back your move and the reply; Expert has none. Wins, draws, and losses are saved per level.
- **Dots & Boxes (pass & play):** 2 to 6 players take turns drawing one line between neighbouring dots on a Small (3 by 3), Medium (5 by 5, default) or Large (7 by 7) board of boxes. Closing a box claims it and you draw again; when all are taken the most boxes wins, and ties are allowed. Each player has a colour and a shape. Arrow keys move between lines and Enter or Space draws; on the Large board a finger taps a line once to preview and again to draw. The starting player rotates on replay.
- **Dots & Boxes vs computer:** the same rules against one, two or three computers on Easy, Clever (default) or Expert. Wins, draws, and losses are saved per level.

The Whodunit, Hangman, and Battleship pass & play modes use private handoff screens: the other player should look away until their turn. This is friendly same-device privacy, not protection against inspecting browser memory. Hangman secrets/scores and Battleship layouts/shots are never saved in pass & play. Pass & play and vs computer have no timers and send nothing to a server; the computer opponent is local deterministic game logic, not the AI model. Restart (not shown online) clears the entire match and returns to the opponent choice. The finish-time countdown remains independent.

Only the focused game board captures movement keys. Each game has restart and back-to-arcade controls, with confirmation before discarding an active run. Unfinished runs intentionally reset on refresh.

### Star photographs

The board uses compact portraits in a viewport-sized layout: eight columns on desktop and five on narrow screens for 40 candidates. Extremely short windows or enlarged accessibility text can still require scrolling rather than clipping controls. The list is shuffled once when a new category round starts, then stays in the same order for both players. Eliminations, guesses, and turns do not reshuffle it.

Portraits in `public/stars` come from Wikimedia Commons (except the supplied photos below) and are bundled locally; viewing the game makes no external image requests. The category rosters are in `src/games/whodunit-rosters.json`; reusable portrait metadata is in `src/games/whodunit-photos.json`. In-game **Photo credits and licenses** lists the selected category's sources and terms. Commons portraits are resized/cropped for display; their CC BY / CC BY-SA licenses continue to apply. No endorsement is implied. If no verified reusable portrait is available, or an image fails to load, its card explicitly reports this and shows initials.

Photos supplied by the project owner are listed by category and name in `src/games/whodunit-supplied-photos.json` and take precedence over other portraits. Their source and license are not recorded, so they are not covered by the Commons licensing described above.

All 40 sitcom cards use **in-character photographs** from TVmaze's character records, not its actor-profile images. Images are cached locally in `public/characters` as explicitly permitted by the [TVmaze image API terms](https://www.tvmaze.com/api#images). Metadata in `src/games/whodunit-character-photos.json` identifies the character, source and terms; API data is [CC BY-SA 4.0](https://www.tvmaze.com/api#licensing), while underlying image rights remain with their respective owners. In-game credits link to TVmaze and the character pages. These images are not represented as Commons-licensed portraits.

Superhero and Harry Potter cards currently retain **performer portraits, not movie stills**, pending a suitable authorized movie-image source. Hovering a fictional-character card shows its image type, performer and film/show; selecting it for a secret or final guess displays the same detail. The named character is the guess target, not the actor. These categories include roles from Marvel/DC movies, the Harry Potter films, and Friends, The Office, The Big Bang Theory, How I Met Your Mother, Brooklyn Nine-Nine, Parks and Recreation, and Modern Family.

Loki (Tom Hiddleston) and Groot (voiced by Vin Diesel) replace Doctor Fate and Hawkman. Their actor portraits are temporary placeholders until character images are provided.

To fetch the category portraits and regenerate metadata, run `node scripts\fetch-whodunit-photos.mjs`. This optional maintenance step needs internet access to Wikipedia/Wikimedia; it rejects unverified licenses and reports missing portraits and download failures. The previous 24 Bollywood sources remain in `src/games/bollywood-photos.json`, used as a verified cache by the importer. Normal gameplay needs no API or external image connection.

To refresh sitcom character photos, run `node scripts\fetch-character-photos.mjs`. It looks up each show's IMDb ID through TVmaze, matches both the performer and character, downloads the character image, and fails explicitly if a role or photo cannot be verified. No API key is required.

## Themes, privacy, and accessibility

The anime, comic-book hero and sitcom-office themes use their own SVG and CSS artwork; only the desk companions are franchise characters. Typing passages are bundled original text. The **thought of the day** is written once per local calendar day by the configured model (Gemini by default) and cached in this browser under `office-sidequests:thought:v1`, so refreshes are instant and stable; the card says **Written by Gemini** (or **Written by Local AI**). If it is still loading or the model is unavailable, the card shows a bundled original thought labelled **From the built-in collection** (stable per day), with no error, and tries again only on the next page load or after 30 minutes. The thought is independent of the companion's Mute/Hide settings and is not requested while Inner Clock is open. Only a date-based prompt is sent (the date and a topic chosen from a server-side list); no chat, activity, countdown, theme, or storage data is included. The server caches it per date in memory and shares one request between simultaneous visitors; it rejects thoughts over 160 characters rather than cutting them.

The countdown, theme, sound preference, and game records are saved under `office-sidequests:v1` in this browser's localStorage. Sound in Brick Breaker, Alien Waves, Maze Chase, Four in a Row, and Dots & Boxes is separate from the countdown sound: it is off by default, one switch covers all five, and the choice is remembered under `office-sidequests:arcade-sound:v1`. There are no accounts, analytics, remote fonts, content feeds, or cloud saves. The network features are the optional companion, online poker and online rooms. With the default Gemini provider, companion chat and public activity and the daily-thought prompt go to Google as described above; with the local provider nothing leaves your machine. Poker and online rooms send your nickname and moves (in rooms also your secret words and typed questions) to this site's own server, and never to Google (see Poker and Online rooms). The nickname is remembered in localStorage and the seat token in sessionStorage. Everything else stays in your browser. Clearing site data removes these settings. Different ports/origins have separate storage.

Invalid or unavailable storage produces a visible message; the current session can still be used but changes may not survive refresh. A changed system clock affects real-world timing.

The interface supports keyboard focus, touch controls, reduced motion, and meaningful status announcements without reading out every countdown second. Completion does not claim that your employer has marked attendance.
