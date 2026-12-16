# Ludo Night 🎲

A Ludo **tournament** for 2–16 players on the same Wi-Fi or hotspot, one of the [Game Night](../README.md) games. Start the server at the repo root, pick **Ludo** on the home page, and share the address it prints.

## How the tournament works

- Everyone is split into tables of **at most 4** (as even as possible: 8 → 4 + 4, 9 → 3 + 3 + 3).
- Each table plays a round of Ludo. Places score **3, 2, 1, 0** points (2 players: 3 and 0).
- With **quick rounds** (on by default) a table stops as soon as one player has every piece home; the others are ranked by how far their pieces got.
- When every table is done there's a short break with the results, then everyone is **re-seated**, picking the seating where people have met each other least.
- The first to the **target score** (checked at the end of a round) wins. Ties go to who won more tables.

## Rules (Ludo King style)

- Roll a 6 to bring a piece out. Move one piece by the roll, clockwise around the board, then up your colored lane to the middle. Exact roll to get home.
- Land on an opponent's piece to send it back to their corner. Start squares and ★ squares are safe.
- Roll again after a 6, a capture, or a piece reaching home. Three 6s in a row lose the turn.
- If only one move is possible it plays itself.

## Made to be easy to follow

- Your corner is always drawn **bottom left**, with your name on it; the yard of whoever is playing is ringed.
- The pieces you can move stand on a **yellow pad**; an opponent's piece you can catch, on a **red** one.
- Pieces **walk**: one hop per square, the pawn lifting off while its shadow stays on the ground and shrinks. Out of the yard, back to it and home, a piece flies. The **Effects** switch in the ☰ menu turns all of it off (calm mode: the same journey in a straight line); it follows the system "reduce motion" setting until you flip it.
- **Under the board, where the thumb is**: the die (it says ROLL on your turn), whose turn it is, what to do, and a line saying how. On a phone the button sits under the words, so a hint is never cut short.
- **Play for me** hands your turns to the computer until you tap **I'm back** or move yourself. It also plays for anyone who leaves: reload or reopen the page to take your seat back.
- "Ludo in 30 seconds" the first time, full rules behind **How to play** in the ☰ menu. With several tables there's a tab each in the side panel: tap one to watch it.
- Standings with everyone's score after each table, and a results sheet between rounds.
- **Bots** to fill seats or practice solo.
- **Who can join** is the host's choice, as everywhere on Game Night: anyone, with a 4-digit code, or ask first. See the [main README](../README.md).
- Chat, game log, sounds generated in code
- **English & French** 🌐: each player picks their own language (French browsers get it automatically)
- Works on phones. A screen too short for the board, the die and the standings together scrolls to the standings; the board and the die stay within reach

Settings: target score, pieces per player (2–4; fewer = shorter rounds), quick rounds, turn timer, next round by itself.

## Project layout

```
src/plugin.js      what the hub server needs to run Ludo (moves, bot timing, the break between rounds)
src/game.js        pure tournament + rules engine
src/ai.js          bot / autopilot strategy
src/messages.js    Ludo's server messages
public/            the browser client, served at /ludo/ (no build step, no CDN)
test/              engine unit tests, 200 simulated tournaments, translations
```
