import { Chess } from '../vendor/chess.js';
import { Chessground } from '../vendor/chessground.min.js';
import { getPool, dropPool, poolSize } from './engine.js';
import { reviewAll, evaluate } from './evaluate.js';
import { getArchives, getGames, archiveLabel, parseGameUrl, findGameById } from './chesscom.js';
import { CLASSES, CLASS_ORDER, toWhitePov, winPct, evalText, classifyMove, gameAccuracy } from './analysis.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const DRAW_CODES = new Set(['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient']);

const state = {
  game: null,        // { headers, moves[], meta, startFen }
  positions: [],     // [{ fen, turn, evalW, best, bestLine, second, legalCount, depth }]
  results: [],       // per ply (1..n): { cls, loss, accuracy }
  ply: 0,
  explore: null,     // { basePly, moves:[{ san, uci, from, to, fen }], idx }
  orientation: 'white',
  analysisId: 0,
  analyzing: false,
  live: null,        // { fen, lines, depth }
  username: '',
};

let engineFlavor = null; // flavor of the pool the review is using
let cg = null;

/* ---------------- Engine ---------------- */

function setEngineStatus(text, busy = false) {
  const el = $('engineStatus');
  el.textContent = text;
  el.classList.toggle('busy', busy);
}

const engineLabel = (pool) => `${pool.name} · ${pool.size} engine${pool.size > 1 ? 's' : ''}`;

async function getEngines() {
  const flavor = $('engineSelect').value;
  if (engineFlavor && engineFlavor !== flavor) dropPool(engineFlavor); // frees its memory
  engineFlavor = flavor;
  const pool = getPool(flavor);
  if (pool.engines.length) return pool;
  setEngineStatus(flavor === 'full' ? 'Downloading Stockfish 19 Full (≈95 MB)…' : 'Loading Stockfish 19…', true);
  try {
    await pool.init();
  } catch (e) {
    setEngineStatus('Engine failed to load', false);
    throw e;
  }
  setEngineStatus(engineLabel(pool));
  return pool;
}

function showPoolSize() {
  const n = poolSize($('engineSelect').value);
  $('threadInfo').textContent = n > 1 ? `Analyses ${n} positions at once` : '';
}

// Load the engines as soon as someone starts importing a game, so they are ready when it opens.
$('importPanel').addEventListener('focusin', () => {
  if ($('engineSelect').value === 'lite') getPool('lite').warmUp().catch(() => {});
}, { once: true });

$('engineSelect').addEventListener('change', () => {
  localStorage.setItem('engine', $('engineSelect').value);
  showPoolSize();
  if (state.game) startAnalysis();
});
$('depthSelect').addEventListener('change', () => localStorage.setItem('depth', $('depthSelect').value));
if (localStorage.getItem('engine')) $('engineSelect').value = localStorage.getItem('engine');

// The full engine (~95 MB) is optional: if it wasn't deployed, hide the option.
fetch('engine/stockfish-19-single.wasm', { method: 'HEAD' }).then((r) => {
  if (r.ok) return;
  const opt = $('engineSelect').querySelector('option[value="full"]');
  opt.disabled = true;
  opt.textContent += ' (not installed)';
  if ($('engineSelect').value === 'full') $('engineSelect').value = 'lite';
  showPoolSize();
}).catch(() => {});
if (localStorage.getItem('depth')) $('depthSelect').value = localStorage.getItem('depth');
showPoolSize();

/* ---------------- Import UI ---------------- */

document.querySelectorAll('.tab').forEach((t) => t.addEventListener('click', () => {
  document.querySelectorAll('.tab').forEach((x) => x.classList.toggle('active', x === t));
  document.querySelectorAll('.tab-body').forEach((b) => (b.hidden = b.dataset.body !== t.dataset.tab));
}));

function showMsg(text, isError = false) {
  const el = $('importMsg');
  el.hidden = !text;
  el.textContent = text || '';
  el.classList.toggle('error', isError);
}

let archives = [];

$('userForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const name = $('username').value.trim();
  if (!name) return;
  state.username = name.toLowerCase();
  localStorage.setItem('username', name);
  showMsg('Fetching game archives from chess.com…');
  $('gameList').innerHTML = '';
  try {
    archives = await getArchives(name);
    if (!archives.length) { showMsg('This player has no games yet.', true); return; }
    const sel = $('monthSelect');
    sel.innerHTML = archives.map((a, i) => `<option value="${i}">${esc(archiveLabel(a))}</option>`).join('');
    sel.hidden = false;
    await loadMonth(0);
  } catch (err) {
    showMsg(err.message || String(err), true);
  }
});

$('monthSelect').addEventListener('change', (e) => loadMonth(+e.target.value));

async function loadMonth(i) {
  showMsg(`Loading games from ${archiveLabel(archives[i])}…`);
  try {
    const games = await getGames(archives[i]);
    renderGameList(games);
    showMsg(games.length ? '' : 'No standard chess games this month.');
  } catch (err) {
    showMsg(err.message || String(err), true);
  }
}

function gameOutcome(g, me) {
  const side = g.white.username.toLowerCase() === me ? g.white : g.black.username.toLowerCase() === me ? g.black : null;
  const r = (side || g.white).result;
  if (r === 'win') return side ? 'win' : 'white';
  if (DRAW_CODES.has(r)) return 'draw';
  return side ? 'loss' : 'black';
}

function renderGameList(games) {
  const me = state.username;
  const list = $('gameList');
  list.innerHTML = '';
  for (const g of games) {
    const out = gameOutcome(g, me);
    const date = g.end_time ? new Date(g.end_time * 1000).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '';
    const btn = document.createElement('button');
    btn.className = 'game-item';
    btn.innerHTML = `
      <span class="res ${out === 'white' ? 'win' : out === 'black' ? 'loss' : out}"></span>
      <span class="players">
        <span class="dot w"></span><b>${esc(g.white.username)}</b> (${esc(g.white.rating)})<br>
        <span class="dot b"></span><b>${esc(g.black.username)}</b> (${esc(g.black.rating)})
      </span>
      <span class="meta">${esc(g.time_class)}${g.rated ? '' : ' · casual'}<br>${esc(date)}</span>`;
    btn.addEventListener('click', () => loadGame(g.pgn, g));
    list.appendChild(btn);
  }
}

$('linkForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const parsed = parseGameUrl($('gameLink').value);
  if (!parsed) { showMsg('Could not find a game id in that link. It should look like chess.com/game/live/123456789.', true); return; }
  const user = $('linkUser').value.trim();
  state.username = user.toLowerCase();
  localStorage.setItem('username', user);
  try {
    const g = await findGameById(user, parsed.id, 36, (m) => showMsg(`Searching ${m}…`));
    if (!g) { showMsg('Game not found in that player\'s last 36 months of games.', true); return; }
    showMsg('');
    loadGame(g.pgn, g);
  } catch (err) {
    showMsg(err.message || String(err), true);
  }
});

$('pgnForm').addEventListener('submit', (e) => {
  e.preventDefault();
  loadGame($('pgnInput').value, null);
});

/* ---------------- Game loading ---------------- */

function parseClocks(chess) {
  const clocks = new Map();
  for (const { fen, comment } of chess.getComments()) {
    const m = comment && comment.match(/\[%clk\s+([\d:.]+)\]/);
    if (m) clocks.set(fen, m[1].replace(/^0:/, '').replace(/\.\d+$/, ''));
  }
  return clocks;
}

function loadGame(pgn, meta) {
  const chess = new Chess();
  try {
    chess.loadPgn(pgn.trim());
  } catch (err) {
    showMsg('Could not read that PGN: ' + (err.message || err), true);
    return;
  }
  const history = chess.history({ verbose: true });
  if (!history.length) { showMsg('That game has no moves to review.', true); return; }
  const headers = chess.getHeaders();
  const clocks = parseClocks(chess);
  const startFen = history[0].before;
  const moves = history.map((m) => ({
    san: m.san, uci: m.from + m.to + (m.promotion || ''), from: m.from, to: m.to,
    color: m.color, before: m.before, after: m.after, clock: clocks.get(m.after),
  }));
  state.game = { headers, moves, meta, startFen };
  state.positions = [startFen, ...moves.map((m) => m.after)].map((fen) => {
    const c = new Chess(fen);
    return { fen, turn: c.turn(), legalCount: c.moves().length, chess: c };
  });
  state.results = [];
  state.explore = null;
  state.live = null;
  state.ply = 0;

  const me = state.username;
  state.orientation = me && (headers.Black || '').toLowerCase() === me ? 'black' : 'white';

  showMsg('');
  $('review').hidden = false;
  $('summary').hidden = true;
  ensureBoard();
  renderGameInfo();
  renderMoveList();
  render();
  $('review').scrollIntoView({ behavior: 'smooth', block: 'start' });
  startAnalysis();
}

/* ---------------- Batch analysis ---------------- */

$('btnAnalyze').addEventListener('click', () => startAnalysis({ fresh: true }));

let review = null; // the running full-game analysis

/** fresh: search again even if this game's evaluations are already saved. */
async function startAnalysis({ fresh = false } = {}) {
  if (!state.game) return;
  if (review) review.cancel();
  cancelLive();
  const id = ++state.analysisId;
  state.analyzing = true;
  state.results = [];
  for (const p of state.positions) { delete p.evalW; delete p.best; delete p.bestLine; delete p.second; }
  $('summary').hidden = true;
  renderMoveList();
  render();

  let pool;
  try {
    pool = await getEngines();
  } catch (err) {
    if (id !== state.analysisId) return;
    $('progressText').textContent = 'Engine failed to load: ' + (err.message || err);
    state.analyzing = false;
    return;
  }
  if (id !== state.analysisId) return;

  const depth = +$('depthSelect').value;
  const n = state.positions.length;
  const t0 = performance.now();
  setEngineStatus(`${engineLabel(pool)} · analysing`, true);

  let count = 0;
  let raf = 0;
  const finish = (i) => {
    count++;
    // A move can be labelled once the positions before and after it are both evaluated.
    for (const k of [i, i + 1]) {
      const before = state.positions[k - 1];
      const after = state.positions[k];
      if (!before || !after || !before.evalW || !after.evalW) continue;
      const m = state.game.moves[k - 1];
      state.results[k] = classifyMove(before, after, m.uci, m.color, +state.game.headers[m.color === 'w' ? 'WhiteElo' : 'BlackElo'] || 0);
      updateMoveCell(k);
    }
    // Results arrive in bursts from all the engines: draw at most once per frame.
    raf ||= requestAnimationFrame(() => {
      raf = 0;
      if (id !== state.analysisId || !state.analyzing) return;
      $('progressText').textContent = `Analysed ${count} of ${n} positions (depth ${depth})…`;
      $('progressBar').style.width = `${(count / n) * 100}%`;
      renderGraph();
      render();
    });
  };

  const todo = [];
  state.positions.forEach((p, i) => {
    if (p.chess.isGameOver()) {
      p.evalW = { result: p.chess.isCheckmate() ? (p.turn === 'w' ? 0 : 1) : 0.5 };
      p.bestLine = [];
      finish(i);
    } else todo.push(i);
  });
  review = reviewAll(todo.map((i) => state.positions[i].fen), {
    flavor: engineFlavor, depth, fresh,
    onResult: (j, res) => {
      if (id !== state.analysisId) return;
      const p = state.positions[todo[j]];
      const [l1, l2] = res.lines;
      p.evalW = l1 ? toWhitePov(l1, p.turn) : { cp: 0 };
      p.second = l2 ? toWhitePov(l2, p.turn) : null;
      p.best = res.bestmove;
      p.bestLine = l1 ? l1.pv : [res.bestmove];
      p.depth = l1 ? l1.depth : depth;
      p.lines = res.lines.map((l) => ({ ev: toWhitePov(l, p.turn), pv: l.pv, depth: l.depth }));
      finish(todo[j]);
    },
  });
  let saved;
  try {
    saved = await review.done;
  } catch (err) {
    if (id !== state.analysisId) return;
    $('progressText').textContent = 'The engine stopped: ' + (err.message || err);
    state.analyzing = false;
    return;
  }
  if (id !== state.analysisId) return;

  state.analyzing = false;
  const secs = ((performance.now() - t0) / 1000).toFixed(2);
  $('progressText').textContent = `Analysis complete · depth ${depth} · ${secs}s${saved === todo.length ? ' (saved earlier)' : ''}`;
  $('progressBar').style.width = '100%';
  setEngineStatus(engineLabel(pool));
  renderSummary();
  renderGraph();
  render();
}

/* ---------------- Live analysis of the viewed position ---------------- */

let liveTimer = null;
let liveRaf = 0;
let liveJobs = []; // the viewed position, then its likely next positions

function cancelLive(keep) {
  clearTimeout(liveTimer);
  for (const j of liveJobs) if (j !== keep) j.cancel();
  liveJobs = keep ? [keep] : [];
}

function scheduleLive() {
  clearTimeout(liveTimer);
  // Game positions show the stored full-game analysis (stable, matches the move labels).
  // The engine only thinks live for positions you reach by exploring.
  if (state.analyzing) return;
  if (!state.explore || state.explore.idx === 0) { cancelLive(); return; } // left the variation: stop thinking
  if (state.live && state.live.fen === currentFen()) return; // already on it
  liveTimer = setTimeout(runLive, 30);
}

async function runLive() {
  const fen = currentFen();
  const c = new Chess(fen);
  if (c.isGameOver()) { cancelLive(); state.live = { fen, lines: [], over: true }; renderLines(); return; }
  let pool;
  try { pool = await getEngines(); } catch { return; }
  if (state.analyzing || fen !== currentFen()) return;
  const live = state.live = { fen, lines: [] };
  const current = () => state.live === live;
  setEngineStatus(`${engineLabel(pool)} · thinking`, true);
  const opts = { flavor: engineFlavor, depth: Math.max(+$('depthSelect').value + 4, 20), multipv: 3 };
  const draw = () => { renderLines(); renderBoardShapes(); renderEvalBar(); };
  // Start (or join, if it was already being prepared) before cancelling the rest.
  const job = evaluate(fen, {
    ...opts,
    onInfo: (lines) => {
      if (!current()) return;
      live.lines = lines;
      if (!liveRaf) liveRaf = requestAnimationFrame(() => { liveRaf = 0; draw(); });
    },
  });
  const same = liveJobs.find((j) => j.key === job.key);
  cancelLive(same || job);
  let res;
  try { res = await job.promise; } catch { setEngineStatus('Engine stopped', false); return; }
  if (!current()) return;
  if (!res) { state.live = null; return; } // cancelled
  live.lines = res.lines;
  live.done = true;
  draw();
  setEngineStatus(engineLabel(pool));
  // Spare engines get a head start on the moves most likely to be tried next.
  if (pool.size < 8) return;
  for (const l of res.lines) {
    const next = new Chess(fen);
    const u = l.pv[0];
    next.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
    if (!next.isGameOver()) {
      const j = evaluate(next.fen(), opts);
      j.promise.catch(() => {});
      liveJobs.push(j);
    }
  }
}

/* ---------------- Navigation ---------------- */

function currentFen() {
  const ex = state.explore;
  if (ex) return ex.idx === 0 ? state.positions[ex.basePly].fen : ex.moves[ex.idx - 1].fen;
  return state.positions[state.ply].fen;
}

function goto(ply) {
  if (!state.game) return;
  state.explore = null;
  state.ply = Math.max(0, Math.min(state.positions.length - 1, ply));
  renderMoveList();
  render();
}

function step(d) {
  const ex = state.explore;
  if (ex) {
    ex.idx = Math.max(0, Math.min(ex.moves.length, ex.idx + d));
    renderMoveList();
    render();
  } else goto(state.ply + d);
}

$('btnStart').onclick = () => (state.explore ? (state.explore.idx = 0, renderMoveList(), render()) : goto(0));
$('btnPrev').onclick = () => step(-1);
$('btnNext').onclick = () => step(1);
$('btnEnd').onclick = () => (state.explore ? (state.explore.idx = state.explore.moves.length, renderMoveList(), render()) : goto(1e9));
$('btnFlip').onclick = flip;
$('btnBack').onclick = () => goto(state.explore ? state.explore.basePly : state.ply);

function flip() {
  state.orientation = state.orientation === 'white' ? 'black' : 'white';
  cg.set({ orientation: state.orientation });
  renderMoveBadge();
  renderPlayers();
  renderEvalBar();
}

document.addEventListener('keydown', (e) => {
  if (!state.game || $('viewReview').hidden || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
  const k = e.key;
  if (k === 'ArrowLeft') step(-1);
  else if (k === 'ArrowRight') step(1);
  else if (k === 'ArrowUp' || k === 'Home') $('btnStart').onclick();
  else if (k === 'ArrowDown' || k === 'End') $('btnEnd').onclick();
  else if (k === 'f' || k === 'F') flip();
  else return;
  e.preventDefault();
});

/* ---------------- Board ---------------- */

function ensureBoard() {
  if (cg) return;
  cg = Chessground($('board'), {
    coordinates: true,
    animation: { enabled: true, duration: 180 },
    highlight: { lastMove: true, check: true },
    movable: { free: false, showDests: true, events: { after: onUserMove } },
    draggable: { showGhost: true },
    premovable: { enabled: false },
    drawable: { enabled: true, visible: true },
  });
  // Skip redraws while the view is hidden (size 0): arrows drawn then get NaN coordinates.
  new ResizeObserver(([e]) => { if (e.contentRect.width > 0) { cg.redrawAll(); renderGraph(); } }).observe($('board'));
  // Re-measure the board before every grab so layout shifts never offset piece picking.
  for (const ev of ['mousedown', 'touchstart']) {
    $('board').addEventListener(ev, () => cg.state.dom.bounds.clear(), { capture: true, passive: true });
  }
}

function legalDests(chess) {
  const dests = new Map();
  for (const m of chess.moves({ verbose: true })) {
    if (!dests.has(m.from)) dests.set(m.from, []);
    dests.get(m.from).push(m.to);
  }
  return dests;
}

function onUserMove(from, to) {
  const chess = new Chess(currentFen());
  let mv;
  try { mv = chess.move({ from, to, promotion: 'q' }); } catch { render(); return; }
  const uci = mv.from + mv.to + (mv.promotion || '');
  const ex = state.explore;
  if (!ex) {
    const next = state.game.moves[state.ply];
    if (next && next.uci === uci) { goto(state.ply + 1); return; }
    state.explore = { basePly: state.ply, moves: [], idx: 0 };
  }
  const e2 = state.explore;
  e2.moves = e2.moves.slice(0, e2.idx);
  e2.moves.push({ san: mv.san, uci, from: mv.from, to: mv.to, fen: chess.fen() });
  e2.idx = e2.moves.length;
  renderMoveList();
  render();
}

function lastMoveSquares() {
  const ex = state.explore;
  if (ex && ex.idx > 0) { const m = ex.moves[ex.idx - 1]; return [m.from, m.to]; }
  const ply = ex ? ex.basePly : state.ply;
  if (ply > 0) { const m = state.game.moves[ply - 1]; return [m.from, m.to]; }
  return undefined;
}

function renderBoard() {
  const fen = currentFen();
  const chess = new Chess(fen);
  const turn = chess.turn() === 'w' ? 'white' : 'black';
  cg.set({
    fen,
    orientation: state.orientation,
    turnColor: turn,
    lastMove: lastMoveSquares(),
    check: chess.inCheck() ? turn : false,
    movable: { color: chess.isGameOver() ? undefined : turn, dests: legalDests(chess) },
  });
  renderBoardShapes();
}

function bestMoveForCurrent() {
  const fen = currentFen();
  if (state.live && state.live.fen === fen && state.live.lines[0]) return state.live.lines[0].pv[0];
  if (!state.explore) return state.positions[state.ply].best;
  if (state.explore.idx === 0) return state.positions[state.explore.basePly].best;
  return null;
}

function renderBoardShapes() {
  if (!cg) return;
  const shapes = [];
  const best = bestMoveForCurrent();
  if (best && best.length >= 4) shapes.push({ orig: best.slice(0, 2), dest: best.slice(2, 4), brush: 'green' });
  if (!state.explore && state.ply > 0) {
    const r = state.results[state.ply];
    const prev = state.positions[state.ply - 1];
    if (r && ['inaccuracy', 'mistake', 'blunder'].includes(r.cls) && prev.best) {
      shapes.push({ orig: prev.best.slice(0, 2), dest: prev.best.slice(2, 4), brush: 'paleBlue' });
    }
  }
  cg.setAutoShapes(shapes);
  // Draw the new arrows now instead of after the move animation, so a stale arrow never lingers.
  if ($('board').offsetWidth > 0) cg.state.dom.redrawNow();
  renderMoveBadge();
}

// Tint the destination square of the played game move in its classification colour,
// with a round badge (★, 👍, ?!, ??, ...) on the square's top-right corner.
function renderMoveBadge() {
  const badge = $('moveBadge');
  const ex = state.explore;
  const ply = !ex ? state.ply : ex.idx === 0 ? ex.basePly : 0;
  const r = ply > 0 ? state.results[ply] : null;
  const c = r && CLASSES[r.cls];
  if (!c) {
    badge.hidden = true;
    cg.set({ highlight: { custom: new Map() } });
    return;
  }
  const sq = state.game.moves[ply - 1].to;
  const f = 'abcdefgh'.indexOf(sq[0]);
  const rank = +sq[1];
  const col = state.orientation === 'white' ? f : 7 - f;
  const row = state.orientation === 'white' ? 8 - rank : rank - 1;
  badge.hidden = false;
  badge.textContent = c.glyph;
  badge.title = c.label;
  badge.style.background = c.color;
  badge.style.left = `${((col + 1) / 8) * 100}%`;
  badge.style.top = `${(row / 8) * 100}%`;
  badge.classList.toggle('emoji', r.cls === 'excellent');
  cg.set({ highlight: { custom: new Map([[sq, `cls-${r.cls}`]]) } });
}

/* ---------------- Rendering ---------------- */

function render() {
  renderBoard();
  renderPlayers();
  renderEvalBar();
  renderFeedback();
  renderGraph();
  $('btnBack').hidden = !state.explore;
  state.live = state.live && state.live.fen === currentFen() ? state.live : null;
  renderLines();
  scheduleLive();
}

function currentEval() {
  const fen = currentFen();
  if (state.live && state.live.fen === fen && state.live.lines[0]) {
    return toWhitePov(state.live.lines[0], fen.split(' ')[1]);
  }
  if (!state.explore) return state.positions[state.ply].evalW;
  if (state.explore.idx === 0) return state.positions[state.explore.basePly].evalW;
  const c = new Chess(fen);
  if (c.isCheckmate()) return { result: c.turn() === 'w' ? 0 : 1 };
  return null;
}

function renderEvalBar() {
  const ev = currentEval();
  const w = winPct(ev);
  const bar = $('evalBar');
  bar.classList.toggle('flipped', state.orientation === 'black');
  bar.classList.toggle('black-better', w < 50);
  $('evalBarWhite').style.height = `${w}%`;
  let t = ev ? evalText(ev).replace('+', '') : '';
  if (ev && ev.mate !== undefined) t = 'M' + Math.abs(ev.mate);
  if (ev && ev.cp !== undefined) t = Math.abs(ev.cp / 100).toFixed(1);
  $('evalBarText').textContent = t;
}

function renderPlayers() {
  const h = state.game.headers;
  const ply = state.explore ? state.explore.basePly : state.ply;
  const clockFor = (color) => {
    for (let i = ply - 1; i >= 0; i--) if (state.game.moves[i].color === color && state.game.moves[i].clock) return state.game.moves[i].clock;
    const tc = (h.TimeControl || '').split('+')[0];
    if (/^\d+$/.test(tc)) { const s = +tc; return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
    return '';
  };
  const acc = state.accuracy || {};
  const html = (color) => {
    const name = color === 'w' ? h.White : h.Black;
    const elo = color === 'w' ? h.WhiteElo : h.BlackElo;
    const a = acc[color];
    const clock = clockFor(color);
    return `<span class="dot ${color}"></span>${esc(name || (color === 'w' ? 'White' : 'Black'))}
      ${elo ? `<span class="elo">(${esc(elo)})</span>` : ''}
      ${a != null && !state.analyzing ? `<span class="acc">${a.toFixed(1)}%</span>` : ''}
      ${clock ? `<span class="clock">${esc(clock)}</span>` : ''}`;
  };
  const topColor = state.orientation === 'white' ? 'b' : 'w';
  $('playerTop').innerHTML = html(topColor);
  $('playerBottom').innerHTML = html(topColor === 'w' ? 'b' : 'w');
}

function openingName(h) {
  if (h.Opening) return h.Opening;
  if (h.ECOUrl) {
    const slug = h.ECOUrl.split('/').pop() || '';
    return decodeURIComponent(slug).replace(/-/g, ' ').replace(/\.{3}/g, '…');
  }
  return '';
}

function renderGameInfo() {
  const { headers: h, meta } = state.game;
  const result = h.Result || '*';
  const term = h.Termination || '';
  const date = (h.UTCDate || h.Date || '').replace(/\./g, '-');
  const tc = meta ? meta.time_class : '';
  const link = meta && meta.url ? `<a href="${esc(meta.url)}" target="_blank" rel="noopener">View on chess.com ↗</a>` : '';
  $('gameInfo').innerHTML = `
    <div class="title">${esc(h.White || 'White')} vs ${esc(h.Black || 'Black')} <span class="muted">· ${esc(result)}</span></div>
    <div class="muted">${esc(term)}</div>
    <div class="muted">${esc(openingName(h))}</div>
    <div class="muted">${esc([date, tc, h.TimeControl ? `TC ${h.TimeControl}` : ''].filter(Boolean).join(' · '))} ${link ? '· ' + link : ''}</div>`;
}

function glyphHtml(cls) {
  const c = CLASSES[cls];
  return c ? `<span class="glyph" style="background:${c.color}" title="${c.label}">${c.glyph}</span>` : '';
}

function moveCellHtml(ply) {
  const m = state.game.moves[ply - 1];
  const r = state.results[ply];
  return `${esc(m.san)}${r ? glyphHtml(r.cls) : ''}`;
}

function updateMoveCell(ply) {
  const el = document.querySelector(`.mv[data-ply="${ply}"]`);
  if (el) el.innerHTML = moveCellHtml(ply);
  if (cg && ply === (state.explore ? state.explore.basePly : state.ply)) renderMoveBadge();
}

function renderMoveList() {
  const list = $('moveList');
  const moves = state.game.moves;
  const ex = state.explore;
  let html = '';
  const firstBlack = moves[0].color === 'b';
  let ply = 1;
  let num = parseInt(state.game.startFen.split(' ')[5], 10) || 1;
  const exploreHtml = () => {
    const base = state.positions[ex.basePly];
    let moveNo = parseInt(base.fen.split(' ')[5], 10);
    let turn = base.turn;
    const parts = ex.moves.map((m, i) => {
      const prefix = turn === 'w' ? `${moveNo}. ` : i === 0 ? `${moveNo}… ` : '';
      if (turn === 'b') moveNo++;
      turn = turn === 'w' ? 'b' : 'w';
      return `<span data-ex="${i + 1}" class="${ex.idx === i + 1 ? 'active' : ''}">${prefix}${esc(m.san)}</span>`;
    });
    return `<div class="explore">Exploring: ${parts.join('')}</div>`;
  };
  if (ex && ex.basePly === 0) html += exploreHtml();
  while (ply <= moves.length) {
    const rowStart = ply;
    html += `<div class="num">${num}.</div>`;
    if (ply === 1 && firstBlack) html += `<div class="mv"></div>`;
    else { html += cell(ply); ply++; }
    if (ply <= moves.length) { html += cell(ply); ply++; } else html += '<div></div>';
    if (ex && ex.basePly >= rowStart && ex.basePly < ply) html += exploreHtml();
    num++;
  }
  function cell(p) {
    const active = !ex && p === state.ply ? ' active' : '';
    return `<div class="mv${active}" data-ply="${p}">${moveCellHtml(p)}</div>`;
  }
  list.innerHTML = html;
  list.querySelectorAll('.mv[data-ply]').forEach((el) => el.addEventListener('click', () => goto(+el.dataset.ply)));
  list.querySelectorAll('[data-ex]').forEach((el) => el.addEventListener('click', () => { ex.idx = +el.dataset.ex; renderMoveList(); render(); }));
  const act = list.querySelector('.mv.active, .explore');
  // Scroll only inside the move list, never the page, so the board stays in view.
  if (act) {
    const top = act.getBoundingClientRect().top - list.getBoundingClientRect().top + list.scrollTop;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (top + act.offsetHeight > list.scrollTop + list.clientHeight) list.scrollTop = top + act.offsetHeight - list.clientHeight;
  }
}

function uciLineToSan(fen, pv, max = 12) {
  const c = new Chess(fen);
  const out = [];
  for (const u of pv.slice(0, max)) {
    try {
      const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
      out.push({ san: m.san, color: m.color, num: m.before.split(' ')[5], uci: u });
    } catch { break; }
  }
  return out;
}

function sanLineHtml(fen, pv, max) {
  const moves = uciLineToSan(fen, pv, max);
  return moves.map((m, i) => {
    const prefix = m.color === 'w' ? `${m.num}. ` : i === 0 ? `${m.num}… ` : '';
    return `<span data-i="${i}">${prefix}${esc(m.san)}</span>`;
  }).join(' ');
}

function renderLines() {
  const el = $('engineLines');
  const fen = currentFen();
  const turn = fen.split(' ')[1];
  let lines = [];
  if (state.live && state.live.fen === fen) {
    if (state.live.over) { el.innerHTML = '<div class="hint">Game over.</div>'; $('liveDepth').textContent = ''; return; }
    lines = state.live.lines.map((l) => ({ ev: toWhitePov(l, turn), pv: l.pv, depth: l.depth }));
  } else {
    const p = state.explore ? (state.explore.idx === 0 ? state.positions[state.explore.basePly] : null) : state.positions[state.ply];
    if (p && p.lines) lines = p.lines;
    else if (p && p.evalW && p.evalW.result !== undefined) { el.innerHTML = '<div class="hint">Game over.</div>'; $('liveDepth').textContent = ''; return; }
  }
  $('liveDepth').textContent = lines[0] ? `depth ${lines[0].depth}` : '';
  if (!lines.length) {
    el.innerHTML = `<div class="hint">${state.analyzing ? 'Engine is busy with the full-game analysis…' : 'Thinking…'}</div>`;
    return;
  }
  el.innerHTML = lines.map((l, idx) => {
    const side = winPct(l.ev) >= 50 ? 'w' : 'b';
    return `<div class="engine-line" data-line="${idx}"><span class="score ${side}">${esc(evalText(l.ev))}</span><span class="pv">${sanLineHtml(fen, l.pv, 14)}</span></div>`;
  }).join('');
  // Clicking a move in a line plays the line up to that move as an exploration.
  el.querySelectorAll('.engine-line').forEach((row) => {
    const l = lines[+row.dataset.line];
    row.querySelectorAll('.pv span').forEach((sp) => sp.addEventListener('click', () => playLine(fen, l.pv.slice(0, +sp.dataset.i + 1))));
  });
}

function playLine(fen, pv) {
  if (!state.explore) state.explore = { basePly: state.ply, moves: [], idx: 0 };
  const ex = state.explore;
  ex.moves = ex.moves.slice(0, ex.idx);
  const c = new Chess(fen);
  for (const u of pv) {
    const m = c.move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
    ex.moves.push({ san: m.san, uci: u, from: m.from, to: m.to, fen: c.fen() });
  }
  ex.idx = ex.moves.length;
  renderMoveList();
  render();
}

function renderFeedback() {
  const el = $('feedback');
  if (state.explore) {
    const ev = currentEval();
    el.innerHTML = `<div class="head">Exploring a variation ${ev ? `<span class="ev">${esc(evalText(ev))}</span>` : ''}</div>
      <div class="sub">Drag pieces to try moves. Press <b>↩ Back to game</b> to return.</div>`;
    return;
  }
  const ply = state.ply;
  if (ply === 0) {
    el.innerHTML = `<div class="head">Starting position</div><div class="sub">Use ← → or click a move. You can also drag pieces to explore your own ideas.</div>`;
    return;
  }
  const m = state.game.moves[ply - 1];
  const r = state.results[ply];
  const after = state.positions[ply];
  const before = state.positions[ply - 1];
  if (!r) {
    el.innerHTML = `<div class="head">${esc(moveLabel(ply))}</div><div class="sub">Waiting for the engine…</div>`;
    return;
  }
  const c = CLASSES[r.cls];
  const what = { brilliant: 'is brilliant!', best: 'is the best move', great: 'is a great move, the only good one', excellent: 'is excellent', good: 'is good',
    inaccuracy: 'is an inaccuracy', mistake: 'is a mistake', blunder: 'is a blunder', forced: 'is forced' }[r.cls];
  let sub = '';
  if (r.sacrifice) sub += `It offers the ${r.sacrifice.piece} on ${r.sacrifice.square}, and the position still holds up. `;
  if (!['brilliant', 'best', 'great', 'forced'].includes(r.cls) && before.best) {
    const bestSan = uciLineToSan(before.fen, [before.best], 1)[0];
    if (bestSan) sub += `Best was <b>${esc(bestSan.san)}</b> (${esc(evalText(before.evalW))}). `;
  }
  if (r.loss >= 0.5 && !['brilliant', 'best', 'great'].includes(r.cls)) sub += `Win chance dropped ${r.loss.toFixed(1)}%. `;
  if (after.evalW && after.evalW.mate !== undefined) {
    const mateFor = after.evalW.mate > 0 ? 'White' : 'Black';
    sub += `${mateFor} has mate in ${Math.abs(after.evalW.mate)}.`;
  }
  el.innerHTML = `<div class="head">${glyphHtml(r.cls)}<span style="color:${c.color}">${esc(moveLabel(ply))} ${what}</span>
      <span class="ev">${esc(evalText(after.evalW))}</span></div>${sub ? `<div class="sub">${sub}</div>` : ''}`;
  void m;
}

function moveLabel(ply) {
  const m = state.game.moves[ply - 1];
  const num = m.before.split(' ')[5];
  return `${num}${m.color === 'w' ? '.' : '…'} ${m.san}`;
}

function renderSummary() {
  const counts = { w: {}, b: {} };
  const accs = { w: [], b: [] };
  state.game.moves.forEach((m, i) => {
    const r = state.results[i + 1];
    if (!r) return;
    counts[m.color][r.cls] = (counts[m.color][r.cls] || 0) + 1;
    if (r.cls !== 'forced') accs[m.color].push(r.accuracy);
  });
  state.accuracy = { w: gameAccuracy(accs.w), b: gameAccuracy(accs.b) };
  const h = state.game.headers;
  const cc = state.game.meta && state.game.meta.accuracies;
  const accCell = (c) => {
    const a = state.accuracy[c];
    const ccA = cc && cc[c === 'w' ? 'white' : 'black'];
    return `<span class="acc-box ${c}">${a == null ? '-' : a.toFixed(1)}</span>${ccA ? `<span class="cc">chess.com: ${ccA.toFixed(1)}</span>` : ''}`;
  };
  $('summary').innerHTML = `
    <div class="card-title">Game summary</div>
    <table>
      <tr><th></th><th>${esc(h.White || 'White')}</th><th>${esc(h.Black || 'Black')}</th></tr>
      <tr class="acc-row"><td style="font-size:14px;font-weight:600">Accuracy</td><td class="n">${accCell('w')}</td><td class="n">${accCell('b')}</td></tr>
      ${CLASS_ORDER.map((k) => `<tr><td>${glyphHtml(k)}${CLASSES[k].label}</td>
        <td class="n" style="color:${CLASSES[k].color}">${counts.w[k] || 0}</td>
        <td class="n" style="color:${CLASSES[k].color}">${counts.b[k] || 0}</td></tr>`).join('')}
    </table>`;
  $('summary').hidden = false;
  renderPlayers();
}

/* ---------------- Eval graph ---------------- */

function renderGraph() {
  const svg = $('graph');
  if (!state.game || !svg.clientWidth) return;
  const W = svg.clientWidth, H = svg.clientHeight;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const n = state.positions.length - 1;
  const x = (i) => (n === 0 ? 0 : (i / n) * W);
  const y = (w) => H - (w / 100) * H;
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const p = state.positions[i];
    if (!p.evalW) break;
    pts.push([x(i), y(winPct(p.evalW))]);
  }
  let html = `<line x1="0" y1="${H / 2}" x2="${W}" y2="${H / 2}" stroke="#777" stroke-width="1" stroke-dasharray="3 3"/>`;
  if (pts.length) {
    const d = `M0,${H} ` + pts.map(([a, b]) => `L${a.toFixed(1)},${b.toFixed(1)}`).join(' ') + ` L${pts[pts.length - 1][0].toFixed(1)},${H} Z`;
    html += `<path d="${d}" fill="#f2f2f2"/>`;
    html += `<polyline points="${pts.map(([a, b]) => `${a.toFixed(1)},${b.toFixed(1)}`).join(' ')}" fill="none" stroke="#bbb" stroke-width="1"/>`;
  }
  const cur = state.explore ? state.explore.basePly : state.ply;
  html += `<line x1="${x(cur)}" y1="0" x2="${x(cur)}" y2="${H}" stroke="#81b64c" stroke-width="2"/>`;
  for (let i = 1; i <= n; i++) {
    const r = state.results[i];
    if (r && ['inaccuracy', 'mistake', 'blunder', 'great', 'brilliant'].includes(r.cls) && pts[i]) {
      html += `<circle cx="${pts[i][0]}" cy="${pts[i][1]}" r="${r.cls === 'inaccuracy' ? 3 : 4.5}" fill="${CLASSES[r.cls].color}" stroke="#222" stroke-width="1"><title>${esc(moveLabel(i))}: ${CLASSES[r.cls].label}</title></circle>`;
    }
  }
  svg.innerHTML = html;
}

$('graph').addEventListener('click', (e) => {
  if (!state.game) return;
  const rect = e.currentTarget.getBoundingClientRect();
  const n = state.positions.length - 1;
  goto(Math.round(((e.clientX - rect.left) / rect.width) * n));
});
window.addEventListener('resize', renderGraph);

/* ---------------- Start-up ---------------- */

const params = new URLSearchParams(location.search);
const savedUser = params.get('user') || localStorage.getItem('username');
if (savedUser) $('username').value = savedUser, $('linkUser').value = savedUser;
if (params.get('user')) $('userForm').requestSubmit();
