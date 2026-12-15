Made with Claude Code

# Game Review: Stockfish 19 for chess.com games

A static website that imports your chess.com games and reviews them with **Stockfish 19**
(the newest release, via [stockfish.js](https://github.com/nmrugg/stockfish.js) v19.0.1).
The engine runs in each visitor's browser as WebAssembly, so you need **no server, no API key, and no build step**.
You just upload this folder to any static host.

## Features
- Import by **chess.com username** (browse games month by month), by **game link**, or by **pasting a PGN**
- Full-game analysis: an eval for every move, plus a brilliant / best / great / excellent / good / inaccuracy / mistake / blunder label
- An **accuracy %** for both players (chess.com's own accuracy is shown next to it when the API provides one)
- Eval bar, a clickable eval graph, best-move arrows, and live engine lines (top 3) for the position you're viewing
- Drag pieces to explore your own variations, or click a move in an engine line to play it out
- Two engines: **Lite** (1.7 MB, loads instantly) and **Full NNUE** (≈95 MB, strongest). Depth runs from 12 to 24
- Game moves show the stored full-game analysis, so the best move and eval stay put. The engine only thinks live on positions you reach by exploring
- **Fast**: runs one Stockfish per CPU core, each on its own position. On a Ryzen 7 9800X3D a depth-16 review is 28x faster than with one engine (203 positions: 94.9 s before, 3.4 s now). Open `bench.html` to measure your own device
- Finished evaluations are saved in the browser, so a game you reviewed before opens at once. **Re-analyze** searches again
- Keys: ← → to step through moves, Home/End (or ↑ ↓) to jump to the start or end, F to flip the board
- Link straight to a player's games: `https://your-site/?user=USERNAME`

## Run it locally
```powershell
powershell -ExecutionPolicy Bypass -File serve.ps1
```
Then open http://localhost:8080/. Opening `index.html` by double-clicking does not work, because browsers block web workers on `file://`.

## Host it on the internet
Upload the **contents of this folder** (the folder with `index.html` in it). There is no build step.

| Host | Notes |
| --- | --- |
| **Netlify** (recommended) | Drag the folder onto app.netlify.com/drop. No settings needed. Both engines work. |
| **Vercel** | `vercel deploy` in this folder. Both engines work. |
| **GitHub Pages** | Push the folder to a repo and turn on Pages. The 99 MB full-engine files are under GitHub's 100 MB limit, but git will warn about them. |
| **Cloudflare Pages** | Cloudflare caps files at 25 MB, so **delete** `engine/stockfish-19-single.*` and `engine/stockfish-19.{js,wasm}` first. The site then hides the "Full" option on its own. |

To keep the upload small on any host, you can delete the four full-engine files (`stockfish-19-single.js/.wasm`, `stockfish-19.js/.wasm`). Lite still plays far above any human level.

## Files
```
index.html          page
css/style.css       styles
js/app.js           UI, import, analysis loop
js/engine.js        UCI wrapper around the Stockfish web worker, and the engine pool
js/evaluate.js      how positions are searched, saved evaluations
bench.html, js/bench.js   speed test
js/chesscom.js      chess.com Published-Data API client
js/analysis.js      move classification and accuracy math
js/brilliant.js     finds real piece sacrifices, for brilliant (!!) moves
engine/             Stockfish 19 WASM builds (the site uses the two `-single` ones; threads inside one engine were slower)
vendor/             chess.js 1.4.0, chessground 9.2.1 (board), piece/board CSS
coi.js, sw.js       no longer used (they were for multi-threading)
netlify.toml, _headers, vercel.json, .nojekyll   host configs
serve.ps1           local preview server
```

## Notes
- The accuracy is computed with the published Lichess win-probability formula. Chess.com's exact formula
  is proprietary, so the numbers are close to chess.com's but won't match them.
- A **brilliant** (!!) move is a deliberate knight, bishop, rook or queen sacrifice that is the best or nearly best move,
  leaves you about equal or better, and was not already winning without it. In an endgame it must also be the only good move.
  This follows chess.com's published description; the exact numbers are ours, so the two sites will sometimes disagree.
- Chess.com's public API cannot fetch a game by link alone, so "Game link" searches the given player's archive.
- Licences: Stockfish and stockfish.js are GPLv3 (`engine/STOCKFISH-LICENSE.txt`), chessground is GPLv3, chess.js is BSD-2.
  If you host this publicly, keep the attribution footer and offer the source (e.g. link to your repo).
  The site is not affiliated with chess.com.

## Opening trainer (`#opening`)
Open the **Opening** tab to study a repertoire. Choose one from the **Opening** menu:
- **English Opening (as White)**: 31 lines in `js/openings/english.js`, covering 1…e5, 1…c5, 1…Nf6, 1…e6, 1…c6, 1…g6, 1…f5, 1…b6 and 1…d5.
- **London System (as White)**: 115 lines in `js/openings/london.js` (lines in `london-lines.js`). Against 1…d5 (2…c5, 2…e6, 2…Nf6, 2…Nc6, 2…Bf5, 2…c6, 2…f6, 2…g6, 2…h6) the lines follow the [Chessreps London System course](https://www.chessreps.com/opening/london) by GM Mitrabha Guha. Lines against 3…Qb6, 1…Nf6 (2…d5, 2…g6, 2…e6, 2…c5, 2…d6, 2…b6, 2…Nh5) and 1…e6, 1…g6, 1…f5 and 1…e5 were added and checked with Stockfish 19. Every move has an explanation.
- **Caro-Kann Defence (as Black)**: 18 lines in `js/openings/caro-kann.js` against 1.e4, covering the Classical (3.Nc3/3.Nd2), Advance, Exchange, Panov, Two Knights, 2.d3, 2.c4 and 3.f3.

How it works:
- **Learn**: step through a line with a note on each key move. Arrows show the next move, and a panel lists every opponent reply the repertoire covers at that point.
- **Practice**: you play your side and the trainer answers with repertoire replies, favouring lines you haven't mastered. After each move you see why your move is played and what the opponent's reply is about (when the opening has notes for it). Finish a line with no mistakes to master it (progress is saved in your browser). If you play a move that is not in the repertoire, it is still played: Stockfish answers so you can explore the idea, and "Back to the book" returns to where you left the line. Playing a non-repertoire move in Learn mode does the same, and "Play on vs Stockfish" continues a finished line.
- **Show Stockfish eval** turns on a live engine evaluation of the current position.

Every line is checked for legal moves when it loads. Each position has one repertoire move for your side, and transpositions share positions.
To add another opening, copy one of the files in `js/openings/`, set `side`, edit the lines, and add it to the `OPENINGS` list in `js/opening.js`.
Lines were based on Wikibooks *Chess Opening Theory* and Wikipedia, then extended and checked with Stockfish 19.
