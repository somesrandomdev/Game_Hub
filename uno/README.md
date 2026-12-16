# UNO Night 🃏

Browser UNO for 2–10 players on the same Wi-Fi or hotspot, one of the [Game Night](../README.md) games.

## Play

UNO runs on the Game Night server at the repo root: double-click **`start.bat`** there (or run `node server.js`), pick **UNO** on the home page, and share the address it prints. See the [main README](../README.md) for hotspots, firewall and the online link.

## Features

- Full official rules: Skip, Reverse, Draw Two, Wild, Wild Draw Four with **challenges**, UNO calls with **Catch!** penalties, scoring to a target
- **UNO Flip** (lobby option): two-sided cards with a light and a dark side. Flip turns every card over; the dark side brings Draw Five, Skip Everyone and Wild Draw Color. You can see the other side of everyone else's cards
- **Voice chat** 🎧: talk with the table (peer-to-peer WebRTC, the server only relays the setup). The mic needs the https online link or the server PC itself; on a plain LAN address you can listen only
- **Multi-card play**: drop several cards of the same number/symbol at once, any colors (on by default)
- **Last one standing**: going out doesn't end the round; the last player holding cards scores 0, the others 50 pts per player still in when they went out (on by default)
- **QR code** in the lobby so phones can join in one scan
- **Game feel**: drag cards (or a whole multi-card group) onto the pile, cards fly on arcs and flip over mid-air, impacts with sparks, +2/+4 shake the screen, a big UNO! label, a direction ring that swings round on Reverse. The **Effects** switch in the ☰ menu turns all of it off (calm mode); it follows the system "reduce motion" setting until you flip it
- A round table on dark felt inside a board-game box: opponents around it as paper seats with their avatar and card count, the colour in play as the table's border, the draw and discard piles in the middle, the discard pile ringed by a dotted arrow that turns with play. Under the table: whose turn it is, what to do, and the buttons. Your hand is at the bottom, on an arc; on a phone held upright a big hand sits on two rows
- **Who can join** is the host's choice, as everywhere on Game Night: anyone, with a 4-digit code, or ask first. See the [main README](../README.md)
- House rules: UNO only on the last card, stacking +2/+4, draw until playable, forced play, blank cards (+20, swap hands, rotate hands, shuffle all hands…), jump-in, turn timer, starting hand size, UNO penalty
- **Bots** to fill seats or practice solo
- **Autopilot** for anyone who disconnects; reload or reopen the page to take your seat back
- Players who join mid-game are dealt in at the next round
- Chat, emoji reactions, game log, sounds generated in code, animations, confetti
- **English & French** 🌐: each player picks their own language (French browsers get it automatically)
- Works on phones (fullscreen option in the ☰ menu). Held upright, a phone is told once that the table is bigger sideways; Android can lock it there
- Keyboard: `D` draw · `P` pass · `U` UNO (press it before playing to call UNO with your play) · `C` challenge · `S` sort · `T` chat · `V` mute mic · `Esc` close

## Project layout

```
src/plugin.js      what the hub server needs to run UNO (moves, bot timing)
src/game.js        pure UNO rules engine
src/ai.js          bot / autopilot strategy
src/messages.js    UNO's server messages
public/            the browser client, served at /uno/: its table, hand and actions (the home, lobby, chat, menu and rules come from shared/ at the repo root)
test/              engine unit tests, 300 simulated games, translations
```

The server, voice chat and other shared pieces live at the repo root. Run every test with `npm test` there.
