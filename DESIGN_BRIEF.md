# Game Night: design brief

## What it is
Game Night is a set of party games that friends play in the browser on the same Wi-Fi or a phone hotspot during a break. One PC runs a Node server (no dependencies, no internet needed). Everyone else opens a link on their phone or laptop, picks a game, types a name and joins a 4-letter room. An online mode shares the server through a Cloudflare tunnel link with a QR code.

- **UNO Night** (2–10 players): full rules, UNO Flip (light and dark card sides), house rules (stacking, blank cards, jump-in, last one standing), bots, catching players who forget UNO
- **Monopoly Night** (2–8 players): auctions, trades, houses and hotels, mortgages, a 60-minute time limit so a game fits in a break
- **Ludo Night** (2–16 players): a tournament of 4-player tables, re-seated every round, first to the target score wins

Shared across all games: voice chat (WebRTC), text chat, emoji reactions, game log, bots and autopilot for disconnected players, English and French, sounds generated in code.

## Who uses it, and how
- A group of 3–10 friends in one room, mostly on **phones held in portrait**, some on laptops
- Games are short and loud. People glance at the screen between talking, so **whose turn it is and what I can do** must be readable in under a second
- Many players are casual and new to the house rules

## Screens to design
1. **Hub**: pick a game, see open rooms, join by code, show the LAN or online address and a QR code
2. **Game home** (one per game): enter a name, create or join a room
3. **Lobby**: room code, player list (humans and bots), host settings (house rules), invite QR, voice and chat
4. **Game table**
   - UNO: opponents around a round table, discard pile and draw pile in the middle, direction ring, my hand at the bottom, action buttons (Draw / Pass / **UNO!** / Challenge), turn timer ring
   - Monopoly: square board filling the width, player cash panel, buy / auction / end-turn actions, title deed, trade and auction modals
   - Ludo: board with my corner always bottom-left, die, a status card ("what's happening, what to do")
5. **Overlays**: color picker (wild cards), swap-target picker, round results and leaderboard, menu, rules, chat drawer, toasts

## Visual language (December 2026: "a games table at night")
- Defined in `shared/base.css`: midnight-indigo felt under a soft light (a radial glow and a fine weave), dark lacquered indigo panels with a lit top edge and soft shadows, brass gold for the one thing to do now. No thick outlines and no hard offset shadows on the interface
- Printed things stay paper: the Ludo and Monopoly boards, title deeds, drawn cards and UNO cards are cream or colour with dark print, lifted off the felt by a real shadow. A game sheet gives them the light tokens back locally (`--ink: var(--dark)`)
- Gold (`--gold-grad`) always carries dark text (`--dark`); light text (`--ink`) only sits on felt or panels. Every text pairing passes 4.5:1, large display text 3:1
- Colors: red `#e5322d`, yellow `#f5b800`, green `#2f9e4f`, blue `#1f6fd1`, gold `#e7b24a`; the room `#080a1c` → felt `#1b2150` (lamp `#242b5e`), panels `#212858` → `#131737`; UNO Flip's dark side is plum felt (`#3a1440`) with pink, teal, orange and purple
- **Why indigo, not green:** the room must not share a hue with any of the four game colours. On green felt a green UNO card read at 2.7:1 and the green Ludo player sank into the table; on a dark, low-saturation indigo all four stand out alike (green card 4.75:1), and indigo against brass is the complementary pair that makes the gold action carry. Plain buttons printed on paper (a Monopoly card) are cream with dark words, never the lacquered ones
- Fonts: system fonts only (Segoe UI Variable, then system-ui; Arial Black on cards). No web fonts, because the app must work offline
- Game feel is on for everyone: cards fly on arcs, bursts, callouts, confetti, and a sound for every press, with a short generated room reverb. A device that asks for reduced motion gets them gently (no screen shake, flashes or long flights); the Effects switch in the menu turns them all off
- Comfort first: every control at least 44px to tap (40px for small secondary buttons), a visible focus ring, nothing that relies on color alone

### Problems the old design had (each one is solved in the rebuild below)
- **Visual drift**: the UNO table uses a "dark glass felt" look while the hub and lobbies use cream paper. The three games each restyle the shared base differently (UNO's stylesheet is about 1,100 lines, Monopoly's 400, Ludo's 240)
- Emoji used as icons (🎧 💬 🎙️), which render differently on every platform
- The top bar is crowded with icon buttons on phones
- Too much is competing for attention at the table: effects, badges, glowing "hot" buttons

## Constraints
- **Offline-first**: no CDN, no web fonts, no build step. Plain HTML, CSS and JS served by the Node server
- Mobile first: 360px width, safe areas, thumb reach for the main actions; it must also work at desktop width
- Up to 10 seats at the UNO table, and up to 16 players in the Ludo lobby
- Two languages: French strings run about 20–30% longer than English
- Color is the core game mechanic (UNO colors, Ludo players). Never rely on color alone: always add a symbol or label, and check contrast

## Design goal
**One coherent system** across the hub and all three games. Tokens (color, type scale, spacing, radius, elevation, motion), plus a small set of components: button, icon button, panel, modal sheet, player seat, chip/badge, toast, card. Each game then adds only its board.

Tone: a polished card room: rich, tactile and lively, with effects that reward every action, but never cluttered and never at the cost of reading the table in under a second. Every element should earn its place.

## Engineering goal (for the rebuild after the design)
Small, readable, deliberate code, "Karpathy style": a few files you can read top to bottom.
- Pure rules engines already exist and are tested: `*/src/game.js` (no I/O)
- The clients are the weak spot: three `app.js` files (1,700–2,400 lines each) duplicate the home, lobby, chat, menu and toast logic. The redesign should pull that into `shared/` so each game page is only its board and its actions
- One token file (`shared/base.css`) that every game uses as-is, with no per-game overrides of the basics

## What the rebuild did (December 2026)

**One shell, three boards.** `shared/shell.js` draws what every page used to draw its own way: the home screen, the lobby, the chat and log drawer, the menu, the rules sheet, toasts and floating labels, the connection banner. A game page is its table, its actions and its words. `shared/i18n.js` holds the platform's lines and takes each game's own. The "words" tests make sure both languages say the same thing with the same placeholders, that every key the pages ask for exists, and that nothing on screen is a raw key.

**Who may join.** Three choices, made when the room is created and changeable in the lobby: anyone; with a 4-digit code (or an invite link that carries a key past it); ask me first, where the host lets each person in. The main README has the details.

**The look, applied everywhere.** Inline SVG icons (1.75px stroke, `currentColor`) instead of emoji; buttons with hard shadows; panels with a 2px outline; seats as paper cards with an avatar, a name and a card count; a status line that says whose turn it is and what to do; sheets that rise from the bottom on phones and sit in the middle on desktops, always keeping keyboard focus inside.

**Motion.** Feedback in 50–100 ms, state changes in 150 ms, entrances in 200–300 ms, and nothing loops. What still moves in calm mode is what carries meaning: a card still travels from the hand to the pile, in a slide, and a label appears and fades where it stands. The **Effects** switch in the menu is remembered per device for all games.

**A finding worth knowing.** Windows with "Animation effects" switched off (Settings → Accessibility → Visual effects; on Windows 10: Ease of Access → Display → Show animations in Windows) makes every browser on that PC ask for reduced motion. The calm games are then what that PC shows by default, which looks like broken effects to whoever is developing there. The lobby says so once ("Effects are off because this device asks for reduced motion"), and the switch turns them on. Phones are not affected unless "Reduce Motion" is on.

**Upright or sideways.** Laid out from 320 px wide. UNO's table is wider than it is tall, so a phone held upright is told once to turn it (Android can lock it sideways in fullscreen). A phone that stays upright gets a hand of seven or more cards on two rows, the back one peeking out above the front one, and the cards that can be played stand raised.

**Floating labels.** A label goes above what it names when the top bar leaves room. Over a seat that sits right under the bar it takes the seat's place for a moment: set beside it, it would read as the next player's. A token's label goes beside it, a die's label on the die.

**A dock that wraps by itself.** Ludo's dock (the die, whose turn it is, what to do) keeps the words beside the die, and puts the button under them when both don't fit, at any width: the row wraps on its own, so there is no width to get wrong. Two lessons are behind it. A container query can't ask about the width of the element it is written on: the first version did, and never applied. And a hint is never cut short with an ellipsis: the longest French line decides how much room the words keep. A screen too short for the board, the dock and the standings keeps all three at full size and scrolls to the standings; the board and the dock are never squeezed.

**Monopoly's advice.** The middle of a phone-sized board can't hold the advice next to the dice (nine of fifteen French lines were cut after three). So where the middle is small, the advice leaves the board for a line of its own under it, the dice move up beside whose turn it is, and the main line gets a third line. A big middle (a tablet, a window) shows the advice and the last moves inside the board, as before, without cutting them. The page is marked "roomy" from the one number that sizes the board, so the stylesheet and the script agree on where things go.
