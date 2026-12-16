# Game Night 🎮

Browser games to play with friends during the break, on the same Wi-Fi or a phone/PC hotspot. **No internet needed**: one PC runs the server, everyone else opens a link and picks a game.

| Game | Players | Folder |
|---|---|---|
| 🃏 **UNO Night**: full rules, UNO Flip, house rules, bots, voice chat | 2–10 | [`uno/`](uno/) |
| 🎩 **Monopoly Night**: auctions, trades, houses & hotels, time limit, bots | 2–8 | [`monopoly/`](monopoly/) |
| 🎲 **Ludo Night**: tournament with tables of 4, re-mixed every round, first to the score wins | 2–16 | [`ludo/`](ludo/) |

## Play in 30 seconds

You need [Node.js](https://nodejs.org) (v18+) on the host PC. There's nothing to `npm install`: zero dependencies.

1. On the host PC, double-click **`start.bat`**. It opens the game hub and prints addresses like `http://192.168.1.8:3000`.
2. Friends join the **same network**:
   - same Wi-Fi router (it doesn't need internet), **or**
   - no router? Turn on **Windows Mobile Hotspot** (Settings → Network & internet → Mobile hotspot) and have them connect to it. The address will look like `http://192.168.137.1:3000`.
3. Everyone opens that address in any browser (PC or phone), picks a game, types a name and creates or joins a room. Rooms of every game show on the hub, and a room code typed anywhere finds the right game.
4. If Windows Firewall shows a popup, click **Allow**. If friends still can't connect, run **`allow-firewall.bat`** once (it asks for admin rights).

Or from a terminal: `node server.js` (optional port: `node server.js 8080`).

## Who can join a room

You choose when you create a room, and the host can change it in the lobby at any time:

| Choice | How people get in |
|---|---|
| **Anyone** | The room is on the hub's list, and anyone with the code walks in. |
| **With a code** | Friends need the room's **4-digit code**, or the host's **invite link**, which carries a key that gets past the code. The room isn't on the hub's list. |
| **Ask me first** | The room is on the list, but whoever wants in **asks** first: the host sees their name and taps **Let in** or **No**. |

- The host can **remove** someone from the lobby (the button asks "Sure?" first). That browser then stays out of the room for 10 minutes.
- A wrong 4-digit code is counted for the room: forty in ten minutes lock the code for a while, and after two hundred the host has to set a new one. The invite link keeps working either way.
- A closed tab or a lost connection doesn't lose the seat: reopen the link and you're back where you were (the computer plays for you meanwhile, and says so). A room nobody comes back to is closed after half an hour.

For a private game prefer **With a code** or **Ask me first**. There are no accounts: a browser is only known by an ID it keeps itself, so someone who was removed could come back under a new one, and a host decides who gets in only in those two modes.

## Play online (friends at home)

1. Double-click **`start-online.bat`** (or run `node server.js --online`).
2. The first time, it downloads Cloudflare's free `cloudflared` tool into `bin/` (~20 MB). No account, router or firewall changes.
3. After a few seconds the window prints a link like `https://some-random-words.trycloudflare.com`. It also shows on the hub and in every lobby as the 🌍 link, with a QR code.
4. Send that link to your friends.

Notes: the games run on your PC, so keep the window open and the PC awake. You get a new link every time. Anyone with the link can open it, so only share it with friends, and make the room **With a code** or **Ask me first**. macOS: `brew install cloudflared` first.

## Hosting it in public

The server is written for strangers: it was checked with a scripted attack pass (path tricks, malformed and oversized requests, guessed tokens, floods, hostile moves in every game, and scripts planted in names and chat).

- **Limits everywhere.** Every request is counted per browser and per address: rooms, joins, wrong codes, chat, moves, streams, and session tokens that aren't found.
- **Sessions are 128-bit tokens.** A live update stream opens with a one-use ticket, never with the token itself, because URLs end up in proxy logs.
- **Only what the site sends is accepted.** POSTs must be JSON from the site's own pages (no CORS at all), pages carry a strict Content-Security-Policy, and only known web files come out of the public folders.
- **What players type is cleaned** on the server (markup out of names, control and invisible characters out) and shown as plain text in every browser.

If you put it on the internet:

- Serve it over **HTTPS** (the microphone needs it anyway) and let the platform's proxy be the only way in. Behind a proxy the server reads the client's address from the right end of `X-Forwarded-For` (the part the proxy wrote, not the client); if two proxies sit in front, such as a CDN before the platform's router, set `PROXY_HOPS=2`. A connection that reaches the port directly could claim any address.
- Set `PUBLIC_URL` to the address people open (Render's `RENDER_EXTERNAL_URL` works too): the hub then shows that link instead of the server's own.
- The limits are per browser and per address, and a big event has many people behind one address. For something larger than a party, add a rate limit on the proxy.

## How it's built

```
server.js        the hub server: rooms, who may join, chat, voice setup, reconnects, Server-Sent Events / long polling
lib/             shared server code (messages, rate limits and address handling, the online tunnel)
hub/             the home page: pick a game, see open rooms, join by code
shared/          what every page is made of: the shell (home, lobby, chat, menu, rules), i18n, styles, effects, voice
uno/ monopoly/ ludo/  one folder per game: src/ (the rules engine and bots) and public/ (its page: the table and its actions)
test/            end-to-end server tests, and the tests on the words (two languages, no missing line)
```

Nothing to build and nothing to download: plain HTML, CSS and JS, with system fonts only, so it works offline.

Adding a game means a new folder with a `src/plugin.js` (see `uno/src/plugin.js` for the shape: settings, `create`, `action`, `schedule`), its `public/` page built on `shared/shell.js`, and one line in `server.js`.

## Tests

```bash
npm test
```

Three kinds, all with Node's own test runner:

- **Server**, end to end over HTTP: rooms, who may join (code, invite link, ask first), limits, streams and long polling, a full game, the autopilot.
- **Words**: every line exists in English and French with the same placeholders, every key the pages ask for exists, every server message has a translation, nothing shows a raw key.
- **Engines**: the rules of each game, with hundreds of simulated games and tournaments.

Tests run automatically on every push (GitHub Actions).
