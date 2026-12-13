// Opening trainer: learn a repertoire line by line, then practise it against the computer.
import { Chess } from '../vendor/chess.js';
import { Chessground } from '../vendor/chessground.min.js';
import { Engine } from './engine.js';
import { toWhitePov, winPct, evalText } from './analysis.js';
import english from './openings/english.js';
import london from './openings/london.js';
import caroKann from './openings/caro-kann.js';

const OPENINGS = [english, london, caroKann];

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const posKey = (fen) => fen.split(' ').slice(0, 4).join(' ');
const me = () => (st.rep.side === 'white' ? 'White' : 'Black');
const opp = () => (st.rep.side === 'white' ? 'Black' : 'White');

/* ---------------- Repertoire tree ---------------- */

// Lines are merged into a tree keyed by position, so transpositions
// (e.g. 1.c4 Nf6 2.Nc3 e5 = 1.c4 e5 2.Nc3 Nf6) share the same node.
function buildRepertoire(op) {
  const nodes = new Map();
  const node = (key) => { if (!nodes.has(key)) nodes.set(key, { children: new Map() }); return nodes.get(key); };

  // Optional per-move explanations keyed by move sequence. They are attached to the
  // position + move, so every move order that reaches the same position shares them.
  const edgeNotes = new Map();
  for (const [path, text] of Object.entries(op.moveNotes || {})) {
    const c = new Chess();
    const sans = path.trim().split(/\s+/);
    let before = c.fen();
    try { sans.forEach((s) => { before = c.fen(); c.move(s); }); } catch { console.warn(`Bad note path "${path}"`); continue; }
    edgeNotes.set(posKey(before) + '|' + new Chess(before).move(sans.at(-1)).san, text);
  }

  const lines = op.lines.map((l, idx) => {
    const c = new Chess();
    const plies = [];
    const start = c.fen();
    const notes = { ...l.notes };
    for (const san of l.moves.trim().split(/\s+/)) {
      const before = c.fen();
      let m;
      try { m = c.move(san); } catch { console.warn(`Illegal move ${san} in line "${l.name}"`); break; }
      const edgeNote = edgeNotes.get(posKey(before) + '|' + m.san);
      if (notes[plies.length] == null && edgeNote) notes[plies.length] = edgeNote;
      plies.push({ san: m.san, uci: m.from + m.to + (m.promotion || ''), from: m.from, to: m.to, color: m.color, before, after: c.fen() });
      const n = node(posKey(before));
      if (!n.children.has(m.san)) n.children.set(m.san, { san: m.san, uci: m.from + m.to + (m.promotion || ''), from: m.from, to: m.to, color: m.color, after: c.fen(), lines: new Set(), note: null });
      const child = n.children.get(m.san);
      child.lines.add(idx);
      if (!child.note) child.note = notes[plies.length - 1] || null;
    }
    node(posKey(c.fen()));
    return { ...l, idx, plies, start, notes };
  });
  return { ...op, lines, nodes };
}

/* ---------------- State ---------------- */

const st = {
  rep: null,
  mode: 'learn',
  orientation: 'white',
  // learn
  line: 0,
  ply: 0,
  // practice
  scope: 'all',
  pr: null, // { moves: [], fen, candidates:Set, mistakes, waiting, finished, hintLevel }
  stats: { tries: 0, perfect: 0, mistakes: 0 },
  engineOn: false,
  evalFen: null,
  evalRes: null,
};

let cg = null;
let engine = null;

const OP_BRUSHES = Object.fromEntries(Object.entries({
  green: ['g', '#15781B', 1, 10], red: ['r', '#882020', 1, 10], blue: ['b', '#003088', 1, 10],
  yellow: ['y', '#e68f00', 1, 10], paleBlue: ['pb', '#003088', 0.4, 15], paleGreen: ['pg', '#15781B', 0.4, 15],
  paleRed: ['pr', '#882020', 0.4, 15], paleGrey: ['pgr', '#4a4a4a', 0.35, 15], purple: ['purple', '#68217a', 0.65, 10],
  pink: ['pink', '#ee2080', 0.5, 10], white: ['white', 'white', 1, 10],
}).map(([name, [key, color, opacity, lineWidth]]) => [name, { key: key + '-op', color, opacity, lineWidth }]));

function storageKey() { return `opening:${st.rep.id}:mastered`; }
function mastered() { try { return JSON.parse(localStorage.getItem(storageKey())) || {}; } catch { return {}; } }
function setMastered(m) { localStorage.setItem(storageKey(), JSON.stringify(m)); }

/* ---------------- View switching (Game review / Opening) ---------------- */

function showView() {
  const view = location.hash === '#opening' ? 'opening' : 'review';
  $('viewReview').hidden = view !== 'review';
  $('viewOpening').hidden = view !== 'opening';
  document.querySelectorAll('.nav-link').forEach((a) => a.classList.toggle('active', a.dataset.view === view));
  if (view === 'opening') {
    if (!cg) init();
    else requestAnimationFrame(() => cg.redrawAll());
  }
}
window.addEventListener('hashchange', showView);

/* ---------------- Init ---------------- */

function init() {
  $('opSelect').innerHTML = OPENINGS.map((o, i) => `<option value="${i}">${esc(o.name)} (as ${o.side === 'white' ? 'White' : 'Black'})</option>`).join('');
  $('opSelect').addEventListener('change', (e) => loadOpening(OPENINGS[+e.target.value]));

  cg = Chessground($('opBoard'), {
    coordinates: true,
    animation: { enabled: true, duration: 200 },
    highlight: { lastMove: true, check: true },
    movable: { free: false, showDests: true, events: { after: onBoardMove } },
    premovable: { enabled: false },
    // Own brush keys: Chessground names its arrowhead markers "arrowhead-<key>", and the game-review
    // board uses the default keys. Duplicate ids make the browser pick the hidden board's markers,
    // so arrows on this board would lose their heads.
    drawable: { enabled: true, visible: true, brushes: OP_BRUSHES },
  });
  // Skip redraws while the view is hidden (size 0): arrows drawn then get NaN coordinates.
  new ResizeObserver(([e]) => { if (e.contentRect.width > 0) cg.redrawAll(); }).observe($('opBoard'));
  // Chessground caches the board's screen position. Re-measure right before every grab,
  // so a layout shift (eval bar, scrollbar, panels) can never make you pick up the wrong piece.
  for (const ev of ['mousedown', 'touchstart']) {
    $('opBoard').addEventListener(ev, () => cg.state.dom.bounds.clear(), { capture: true, passive: true });
  }

  $('opLineSelect').addEventListener('change', (e) => selectLine(+e.target.value));
  $('opPrevLine').onclick = () => selectLine((st.line - 1 + st.rep.lines.length) % st.rep.lines.length);
  $('opNextLine').onclick = () => selectLine((st.line + 1) % st.rep.lines.length);

  document.querySelectorAll('.seg-btn').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
  $('opStart').onclick = () => nav('start');
  $('opPrev').onclick = () => nav(-1);
  $('opNext').onclick = () => nav(1);
  $('opEnd').onclick = () => nav('end');
  $('opFlip').onclick = () => { st.orientation = st.orientation === 'white' ? 'black' : 'white'; cg.set({ orientation: st.orientation }); };
  $('opReset').onclick = () => { if (confirm('Forget which lines you have mastered?')) { setMastered({}); renderLines(); renderMastery(); } };
  $('opNewLine').onclick = () => startPractice();
  $('opRetry').onclick = () => startPractice(st.pr && st.pr.target);
  $('opHint').onclick = () => hint(1);
  $('opShow').onclick = () => hint(2);
  $('opScope').addEventListener('change', (e) => { st.scope = e.target.value; startPractice(); });
  $('opEngine').addEventListener('change', (e) => { st.engineOn = e.target.checked; $('opEvalBar').classList.toggle('off', !st.engineOn); st.evalFen = null; refreshEval(); render(); });

  document.addEventListener('keydown', (e) => {
    if ($('viewOpening').hidden || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    const k = e.key;
    if (k === 'ArrowLeft') nav(-1);
    else if (k === 'ArrowRight') nav(1);
    else if (k === 'Home' || k === 'ArrowUp') nav('start');
    else if (k === 'End' || k === 'ArrowDown') nav('end');
    else if (k === 'f' || k === 'F') $('opFlip').onclick();
    else return;
    e.preventDefault();
  });

  loadOpening(OPENINGS[0]);
}

function loadOpening(op) {
  st.rep = buildRepertoire(op);
  st.orientation = op.side;
  st.line = 0;
  st.ply = 0;
  $('opIntro').textContent = op.intro.replace(/\s+/g, ' ');
  $('opPracticeHelp').textContent = `You play ${me()}. The trainer answers with ${opp()} moves from the repertoire and favours lines you haven't mastered yet. Finish a line without mistakes to master it. If you play a move outside the repertoire, it still counts: Stockfish answers so you can explore the idea, and “Back to the book” takes you back.`;
  st.pr = null;
  st.evalFen = null;
  $('opEvalBar').classList.toggle('flipped', st.orientation === 'black');
  $('opScope').innerHTML = `<option value="all">All lines (${st.rep.lines.length})</option>` +
    op.groups.map((g) => `<option value="g:${g.id}">${esc(g.name)}</option>`).join('') +
    `<option value="unmastered">Only lines not mastered yet</option>`;
  $('opLineSelect').innerHTML = op.groups.map((g) => `<optgroup label="${esc(g.name)}">` +
    st.rep.lines.filter((l) => l.group === g.id).map((l) => `<option value="${l.idx}">${esc(l.name)}</option>`).join('') +
    '</optgroup>').join('');
  renderLines();
  renderMastery();
  setMode(st.mode);
}

function setMode(mode) {
  st.mode = mode;
  document.querySelectorAll('.seg-btn').forEach((b) => b.classList.toggle('active', b.dataset.mode === mode));
  $('opLearn').hidden = mode !== 'learn';
  $('opPractice').hidden = mode !== 'practice';
  if (mode === 'practice' && !st.pr) startPractice();
  render();
}

/* ---------------- Navigation ---------------- */

function nav(d) {
  if (st.mode === 'learn') {
    const len = st.rep.lines[st.line].plies.length;
    st.ply = d === 'start' ? 0 : d === 'end' ? len : Math.max(0, Math.min(len, st.ply + d));
  } else {
    // In practice the arrows let you review the moves played so far.
    const pr = st.pr;
    if (!pr) return;
    const len = pr.moves.length;
    pr.view = d === 'start' ? 0 : d === 'end' ? len : Math.max(0, Math.min(len, (pr.view ?? len) + d));
  }
  render();
}

function selectLine(idx, ply = 0) {
  st.line = idx;
  st.ply = ply;
  renderLines();
  render();
}

/* ---------------- Board interaction ---------------- */

function currentFen() {
  if (st.mode === 'learn') {
    const l = st.rep.lines[st.line];
    return st.ply === 0 ? l.start : l.plies[st.ply - 1].after;
  }
  const pr = st.pr;
  const v = pr.view ?? pr.moves.length;
  return v === 0 ? new Chess().fen() : pr.moves[v - 1].after;
}

function onBoardMove(from, to) {
  const fen = currentFen();
  const c = new Chess(fen);
  let m;
  try { m = c.move({ from, to, promotion: 'q' }); } catch { render(); return; }
  if (st.mode === 'learn') learnMove(fen, m);
  else practiceMove(m);
}

// In Learn mode you can play the moves yourself: the next move of the line advances,
// any other repertoire move jumps to a line that contains it.
function learnMove(fen, m) {
  const l = st.rep.lines[st.line];
  if (l.plies[st.ply] && l.plies[st.ply].san === m.san) { st.ply++; render(); return; }
  const child = st.rep.nodes.get(posKey(fen))?.children.get(m.san);
  if (child) { jumpTo(child); return; }
  // Not in the repertoire: switch to Practice and let Stockfish play on from here.
  const prefix = l.plies.slice(0, st.ply).map((p) => ({ san: p.san, from: p.from, to: p.to, color: p.color, before: p.before, after: p.after }));
  st.pr = { moves: prefix, candidates: new Set([st.line]), allowed: new Set([st.line]), mistakes: 0, hintLevel: 0, finished: false, msg: null, target: st.line, view: undefined };
  st.mode = 'practice';
  setMode('practice');
  startExplore(m, `<b>${esc(m.san)}</b> is not in the repertoire${l.plies[st.ply] ? ` (the line continues with <b>${esc(l.plies[st.ply].san)}</b>)` : ''}. Stockfish plays on so you can see where it leads.`);
}

// Switch to a line containing this branch, at the position after the branch move.
function jumpTo(child) {
  const fen = currentFen();
  for (const idx of child.lines) {
    const plies = st.rep.lines[idx].plies;
    for (let i = 0; i < plies.length; i++) {
      if (posKey(plies[i].before) === posKey(fen) && plies[i].san === child.san) { selectLine(idx, i + 1); return; }
    }
  }
}

let flashMsg = null;
function flash(msg) { flashMsg = msg; setTimeout(() => { if (flashMsg === msg) { flashMsg = null; render(); } }, 2500); }

/* ---------------- Practice ---------------- */

function scopeLines() {
  const all = st.rep.lines.map((l) => l.idx);
  const m = mastered();
  if (st.scope === 'all') return new Set(all);
  if (st.scope === 'unmastered') { const s = all.filter((i) => !m[i]); return new Set(s.length ? s : all); }
  const g = st.scope.slice(2);
  return new Set(st.rep.lines.filter((l) => l.group === g).map((l) => l.idx));
}

function startPractice(target) {
  st.pr = { moves: [], candidates: scopeLines(), mistakes: 0, hintLevel: 0, finished: false, msg: null, target, view: undefined };
  if (target != null) st.pr.candidates = new Set([target]);
  st.stats.tries++;
  st.pr.allowed = new Set(st.pr.candidates);
  render();
  if (st.rep.side === 'black') setTimeout(computerMove, 400);
}

function prNode() {
  const fen = st.pr.moves.length ? st.pr.moves.at(-1).after : new Chess().fen();
  return { fen, node: st.rep.nodes.get(posKey(fen)) };
}

/** Repertoire moves allowed from the current practice position. */
function prChildren() {
  const { node } = prNode();
  if (!node) return [];
  return [...node.children.values()].filter((ch) => [...ch.lines].some((i) => st.pr.allowed.has(i)));
}

function practiceMove(m) {
  const pr = st.pr;
  if (pr.view != null && pr.view !== pr.moves.length) { pr.view = undefined; render(); return; }
  if (pr.explore) { pushMove(m); afterExploreMove(); return; }
  if (pr.finished) {
    // The line is over: keep playing against Stockfish to see how the game could go on.
    startExplore(m, 'The repertoire line is over. You are now playing on against Stockfish.', { afterEnd: true });
    return;
  }
  const kids = prChildren();
  const hit = kids.find((k) => k.san === m.san);
  if (!hit) {
    pr.mistakes++;
    st.stats.mistakes++;
    const expected = kids.map((k) => `<b>${esc(k.san)}</b>`);
    startExplore(m, `<b>${esc(m.san)}</b> is not the repertoire move (the book move is ${expected.join(' or ')}). ` +
      'You can keep playing: Stockfish answers, so you can see where your idea leads. Press “Back to the book” to try again.');
    return;
  }
  pr.msg = { type: 'good', text: `✓ <b>${esc(m.san)}</b> is correct.` };
  pr.myNote = { label: sanLabel({ san: hit.san, color: hit.color, before: currentFen() }), text: hit.note };
  pr.oppNote = null;
  playPracticeMove(hit);
  if (!checkFinished()) setTimeout(computerMove, 450);
}

function playPracticeMove(child) {
  const pr = st.pr;
  const before = pr.moves.length ? pr.moves.at(-1).after : new Chess().fen();
  pr.moves.push({ san: child.san, from: child.from, to: child.to, color: child.color, before, after: child.after });
  // Narrow down which lines we are in (handles transpositions by falling back to the branch's lines).
  const inter = new Set([...pr.candidates].filter((i) => child.lines.has(i)));
  pr.candidates = inter.size ? inter : new Set([...child.lines].filter((i) => pr.allowed.has(i)));
  pr.hintLevel = 0;
  pr.view = undefined;
  render();
}

function computerMove() {
  const pr = st.pr;
  if (pr.finished) return;
  const kids = prChildren();
  if (!kids.length) { checkFinished(); return; }
  // Prefer replies that lead to lines you have not mastered yet.
  const m = mastered();
  const weights = kids.map((k) => {
    const ls = [...k.lines].filter((i) => pr.allowed.has(i));
    return 1 + 3 * ls.filter((i) => !m[i]).length + ls.length * 0.5;
  });
  let r = Math.random() * weights.reduce((a, b) => a + b, 0);
  let pick = kids[0];
  for (let i = 0; i < kids.length; i++) { r -= weights[i]; if (r <= 0) { pick = kids[i]; break; } }
  pr.oppNote = { label: sanLabel({ san: pick.san, color: pick.color, before: prNode().fen }), text: pick.note };
  playPracticeMove(pick);
  checkFinished();
}

function checkFinished() {
  const pr = st.pr;
  if (prChildren().length) return false;
  pr.finished = true;
  // The lines that end exactly here are the ones completed.
  const done = [...pr.candidates].filter((i) => st.rep.lines[i].plies.length === pr.moves.length);
  const ids = done.length ? done : [...pr.candidates];
  const names = ids.map((i) => st.rep.lines[i].name);
  if (pr.mistakes === 0) {
    const m = mastered();
    ids.forEach((i) => (m[i] = (m[i] || 0) + 1));
    setMastered(m);
    st.stats.perfect++;
    pr.msg = { type: 'done', text: `🏆 Line complete with no mistakes: <b>${esc(names.join(', '))}</b>. Marked as mastered.` };
  } else {
    pr.msg = { type: 'done', text: `Line complete: <b>${esc(names.join(', '))}</b>, with ${pr.mistakes} mistake${pr.mistakes > 1 ? 's' : ''}. Play it again without mistakes to master it.` };
  }
  pr.doneLines = ids;
  renderLines();
  renderMastery();
  render();
  return true;
}

/* ---------------- Off-book exploration ----------------
   A move outside the repertoire is still played. Stockfish then answers for the
   opponent, so you can see where your idea leads. "Back to the book" undoes it all. */

let replyEngine = null;

function pushMove(m) {
  const pr = st.pr;
  pr.moves.push({ san: m.san, from: m.from, to: m.to, color: m.color, before: m.before, after: m.after });
  pr.view = undefined;
}

function startExplore(m, text, opts = {}) {
  const pr = st.pr;
  pr.explore = { at: pr.moves.length, afterEnd: !!opts.afterEnd, savedMsg: pr.msg, savedFinished: pr.finished };
  pr.finished = false;
  pr.msg = { type: opts.afterEnd ? 'good' : 'bad', text };
  pr.myNote = null;
  pr.oppNote = null;
  pr.engineNote = null;
  pr.hintLevel = 0;
  if (m) pushMove(m);
  afterExploreMove();
}

function afterExploreMove() {
  const pr = st.pr;
  // Transposed back into the repertoire? Then continue the normal drill.
  if (!pr.explore.afterEnd) {
    const kids = prChildren();
    if (kids.length) {
      pr.explore = null;
      pr.engineNote = null;
      pr.candidates = new Set(kids.flatMap((k) => [...k.lines]).filter((i) => pr.allowed.has(i)));
      pr.msg = { type: 'good', text: 'Back in the repertoire by transposition. Carry on.' };
      render();
      if (kids[0].color !== st.rep.side[0]) setTimeout(computerMove, 450);
      return;
    }
  }
  render();
  const c = new Chess(prNode().fen);
  if (c.turn() !== st.rep.side[0] && !c.isGameOver()) setTimeout(engineReply, 250);
}

async function engineReply() {
  const pr = st.pr;
  if (!pr || !pr.explore) return;
  const fen = prNode().fen;
  const stale = () => st.pr !== pr || !pr.explore || prNode().fen !== fen;
  pr.thinking = true;
  render();
  if (!replyEngine) { replyEngine = new Engine('lite'); await replyEngine.init(); }
  const res = await replyEngine.analyze(fen, { depth: 14, cancelled: stale });
  pr.thinking = false;
  if (stale() || !res.bestmove || res.bestmove === '(none)') { render(); return; }
  const u = res.bestmove;
  const mv = new Chess(fen).move({ from: u.slice(0, 2), to: u.slice(2, 4), promotion: u[4] });
  const best = res.lines[0];
  pr.engineNote = { label: sanLabel({ san: mv.san, color: mv.color, before: fen }), ev: best ? toWhitePov(best, fen.split(' ')[1]) : null };
  pushMove(mv);
  afterExploreMove();
}

function backToBook() {
  const pr = st.pr;
  const ex = pr.explore;
  if (!ex) return;
  pr.moves.length = ex.at;
  pr.explore = null;
  pr.engineNote = null;
  pr.thinking = false;
  pr.view = undefined;
  pr.finished = ex.savedFinished;
  pr.msg = ex.afterEnd ? ex.savedMsg : { type: 'bad', text: 'Back where you left the book. Find the repertoire move.' };
  render();
}

function hint(level) {
  const pr = st.pr;
  if (!pr || pr.finished || pr.explore) return;
  pr.hintLevel = Math.max(pr.hintLevel, level);
  if (level === 2) { pr.mistakes++; st.stats.mistakes++; }
  render();
}

/* ---------------- Engine (optional) ---------------- */

let evalTimer = null;
function refreshEval() {
  clearTimeout(evalTimer);
  if (!st.engineOn) { if (engine && engine.searching) engine.send('stop'); return; }
  const fen = currentFen();
  if (st.evalFen === fen) return;
  st.evalFen = fen;
  st.evalRes = null;
  evalTimer = setTimeout(async () => {
    if (!engine) { engine = new Engine('lite'); await engine.init(); }
    const c = new Chess(fen);
    if (c.isGameOver()) return;
    const res = await engine.analyze(fen, {
      depth: 18, multipv: 1,
      cancelled: () => st.evalFen !== fen || !st.engineOn,
      onInfo: (lines) => { if (st.evalFen === fen && lines[0]) { st.evalRes = lines[0]; renderEval(); } },
    });
    if (!res.cancelled && st.evalFen === fen && res.lines[0]) { st.evalRes = res.lines[0]; renderEval(); }
  }, 200);
}

function renderEval() {
  const el = document.querySelector('.lesson:not([hidden]) .ev, #opLearn:not([hidden]) .ev, #opPractice:not([hidden]) .ev');
  const fen = currentFen();
  const r = st.evalRes;
  let text = st.engineOn ? 'Stockfish: thinking…' : '';
  if (st.engineOn && r && st.evalFen === fen) {
    const ev = toWhitePov(r, fen.split(' ')[1]);
    let best = '';
    try { best = new Chess(fen).move({ from: r.pv[0].slice(0, 2), to: r.pv[0].slice(2, 4), promotion: r.pv[0][4] }).san; } catch {}
    text = `Stockfish 19 (depth ${r.depth}): ${evalText(ev)}${best ? ` · engine prefers ${best}` : ''}`;
    $('opEvalBarWhite').style.height = `${winPct(ev)}%`;
    $('opEvalBarText').textContent = ev.mate !== undefined ? 'M' + Math.abs(ev.mate) : Math.abs(ev.cp / 100).toFixed(1);
    $('opEvalBar').classList.toggle('black-better', winPct(ev) < 50);
    $('opEvalBar').classList.toggle('flipped', st.orientation === 'black');
  }
  document.querySelectorAll('#viewOpening .ev').forEach((e) => (e.textContent = text));
  void el;
}

/* ---------------- Rendering ---------------- */

function render() {
  if (!st.rep || !cg) return;
  const fen = currentFen();
  const c = new Chess(fen);
  const turn = c.turn() === 'w' ? 'white' : 'black';
  let lastMove, shapes = [];
  let movableColor = turn;

  if (st.mode === 'learn') {
    const l = st.rep.lines[st.line];
    if (st.ply > 0) lastMove = [l.plies[st.ply - 1].from, l.plies[st.ply - 1].to];
    const next = l.plies[st.ply];
    if (next) shapes.push({ orig: next.from, dest: next.to, brush: next.color === st.rep.side[0] ? 'green' : 'paleBlue' });
    renderLesson();
    renderBranches();
    renderLineMoves();
  } else {
    const pr = st.pr;
    const v = pr.view ?? pr.moves.length;
    if (v > 0) lastMove = [pr.moves[v - 1].from, pr.moves[v - 1].to];
    const myTurn = turn === st.rep.side && !pr.finished && !pr.thinking && v === pr.moves.length;
    movableColor = myTurn ? turn : undefined;
    if (myTurn && pr.hintLevel > 0) {
      for (const k of prChildren()) {
        if (pr.hintLevel === 1) shapes.push({ orig: k.from, brush: 'yellow' });
        else shapes.push({ orig: k.from, dest: k.to, brush: 'green' });
      }
    }
    renderPrompt();
    renderPracticeMoves();
  }

  cg.set({
    fen,
    orientation: st.orientation,
    turnColor: turn,
    lastMove,
    check: c.inCheck() ? turn : false,
    movable: { color: movableColor, dests: movableColor ? dests(c) : new Map() },
  });
  cg.setAutoShapes(shapes);
  // Draw the new arrows now. Otherwise Chessground waits for the move animation to finish,
  // and the previous move's arrow stays on the board in the meantime.
  if ($('opBoard').offsetWidth > 0) cg.state.dom.redrawNow();
  refreshEval();
  renderEval();
}

function dests(c) {
  const d = new Map();
  for (const m of c.moves({ verbose: true })) { if (!d.has(m.from)) d.set(m.from, []); d.get(m.from).push(m.to); }
  return d;
}

function moveNo(fen) { return fen.split(' ')[5]; }
function sanLabel(p) { return `${moveNo(p.before)}${p.color === 'w' ? '.' : '…'} ${p.san}`; }

function renderLesson() {
  const l = st.rep.lines[st.line];
  const group = st.rep.groups.find((g) => g.id === l.group);
  let html = `<div class="lt">${esc(l.name)}<span class="tag">${esc(group ? group.name : '')}</span></div>`;
  if (flashMsg) html += `<div class="note" style="color:#ff9b8f">${esc(flashMsg)}</div>`;
  else if (st.ply === 0) {
    html += `<div class="note">${esc(group ? group.blurb : '')}</div>
      <div class="muted" style="margin-top:6px">Press ▶ or → to step through the line. The arrow shows the next move: <span style="color:#81b64c">green</span> for yours, <span style="color:#8fb3d9">blue</span> for ${opp()}'s. You can also play the moves on the board yourself.</div>`;
  } else {
    const p = l.plies[st.ply - 1];
    const note = l.notes[st.ply - 1];
    html += `<div class="note"><span class="mv-big">${esc(sanLabel(p))}</span> ${note ? esc(note) : `<span class="muted">${p.color === st.rep.side[0] ? 'Your move in the repertoire.' : `${opp()}'s reply.`}</span>`}</div>`;
    if (st.ply === l.plies.length) html += `<div class="muted" style="margin-top:6px">End of the line. Try it in 🎯 Practice, or pick another line below.</div>`;
  }
  html += `<div class="ev"></div><div style="margin-top:8px"><button class="btn small" id="opDrill">🎯 Practice this line</button></div>`;
  $('opLesson').innerHTML = html;
  $('opDrill').onclick = () => { st.mode = 'practice'; startPractice(st.line); setMode('practice'); };
}

function renderBranches() {
  const fen = currentFen();
  const node = st.rep.nodes.get(posKey(fen));
  const l = st.rep.lines[st.line];
  const next = l.plies[st.ply];
  const el = $('opBranches');
  if (!node || !node.children.size) { el.innerHTML = '<div class="hint">End of the repertoire here. From now on, follow the plans in the notes.</div>'; return; }
  const kids = [...node.children.values()];
  const yours = kids[0].color === st.rep.side[0];
  el.innerHTML = `<div class="hint">${yours ? 'Your repertoire move:' : `${opp()} replies covered here (${kids.length}):`}</div>` +
    kids.map((k) => {
      const names = [...k.lines].map((i) => st.rep.lines[i].name);
      const cur = next && next.san === k.san ? ' current' : '';
      return `<button class="branch${cur}" data-san="${esc(k.san)}"><span class="san">${esc(k.san)}</span><span class="names">${esc(names.slice(0, 3).join(' · '))}${names.length > 3 ? ` +${names.length - 3} more` : ''}</span></button>`;
    }).join('');
  el.querySelectorAll('.branch').forEach((b) => b.addEventListener('click', () => {
    const k = node.children.get(b.dataset.san);
    if (next && next.san === k.san) { st.ply++; render(); } else jumpTo(k);
  }));
}

function renderMoveSpans(plies, activeIdx, clickable) {
  let html = '';
  plies.forEach((p, i) => {
    if (p.color === 'w') html += `<span class="num">${moveNo(p.before)}.</span>`;
    else if (i === 0) html += `<span class="num">${moveNo(p.before)}…</span>`;
    const cls = i + 1 === activeIdx ? 'active' : i + 1 > activeIdx ? 'future' : '';
    html += `<span class="${cls}" ${clickable ? `data-i="${i + 1}"` : ''}>${esc(p.san)}</span> `;
  });
  return html;
}

function renderLineMoves() {
  const l = st.rep.lines[st.line];
  const el = $('opLineMoves');
  el.innerHTML = renderMoveSpans(l.plies, st.ply, true);
  el.querySelectorAll('[data-i]').forEach((s) => s.addEventListener('click', () => { st.ply = +s.dataset.i; render(); }));
}

function renderPracticeMoves() {
  const pr = st.pr;
  const el = $('opPracticeMoves');
  el.innerHTML = pr.moves.length ? renderMoveSpans(pr.moves, pr.view ?? pr.moves.length, true) : '<span class="hint">No moves yet.</span>';
  el.querySelectorAll('[data-i]').forEach((s) => s.addEventListener('click', () => { pr.view = +s.dataset.i; render(); }));
}

function renderPrompt() {
  const pr = st.pr;
  const el = $('opPrompt');
  const fen = currentFen();
  const reviewing = pr.view != null && pr.view !== pr.moves.length;
  let cls = 'card lesson';
  let html;
  if (reviewing) {
    html = `<div class="lt">Reviewing move ${pr.view} of ${pr.moves.length}</div><div class="muted">Press → or End to return to the current position.</div>`;
  } else if (pr.finished) {
    cls += ' done';
    html = `<div class="lt">Line finished</div><div class="note">${pr.msg ? pr.msg.text : ''}</div>`;
    const notes = (pr.doneLines || []).map((i) => st.rep.lines[i]).filter(Boolean);
    const last = notes[0] && notes[0].notes[pr.moves.length - 1];
    const lastShown = whyHtml();
    if (lastShown) html += lastShown;
    else if (last) html += `<div class="muted" style="margin-top:6px">Plan: ${esc(last)}</div>`;
    html += `<div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap"><button class="btn primary small" id="opNext2">Next line →</button>` +
      `<button class="btn small" id="opPlayOn">♟ Play on vs Stockfish</button></div>`;
  } else if (pr.explore) {
    const c = new Chess(fen);
    const myTurn = c.turn() === st.rep.side[0];
    if (pr.msg) cls += pr.msg.type === 'bad' ? ' bad' : ' good';
    const over = c.isCheckmate() ? 'Checkmate.' : c.isGameOver() ? 'Game over (draw).' : null;
    html = `<div class="lt">${over || (pr.thinking ? 'Stockfish is thinking…' : myTurn ? 'Your move · free play' : `${opp()} to move`)}</div>`;
    if (pr.msg) html += `<div class="note">${pr.msg.text}</div>`;
    if (pr.engineNote) {
      const ev = pr.engineNote.ev;
      html += `<div class="why opp"><b>Stockfish played ${esc(pr.engineNote.label)}</b>${ev ? `, evaluation <b>${esc(evalText(ev))}</b> (+ is good for White)` : ''}.</div>`;
    }
    html += `<div class="muted" style="margin-top:4px">${pr.explore.afterEnd ? 'Free play against Stockfish.' : 'You are off the repertoire.'} Keep playing to explore, tick “Show Stockfish eval” for a live evaluation, or go back.</div>`;
    html += `<div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap"><button class="btn primary small" id="opBackBook">↩ ${pr.explore.afterEnd ? 'Back to the end of the line' : 'Back to the book'}</button>` +
      `<button class="btn small" id="opNext2">Next line →</button></div>`;
  } else {
    const myTurn = new Chess(fen).turn() === st.rep.side[0];
    if (pr.msg) cls += pr.msg.type === 'bad' ? ' bad' : ' good';
    html = `<div class="lt">${myTurn ? 'Your move' : `${opp()} is thinking…`}</div>`;
    if (pr.msg) html += `<div class="note">${pr.msg.text}</div>`;
    html += whyHtml();
    if (myTurn && pr.moves.length) {
      const last = pr.moves.at(-1);
      html += `<div class="muted" style="margin-top:4px">${opp()} played <b>${esc(last.san)}</b>. What is the repertoire move?</div>`;
    } else if (myTurn) html += `<div class="muted">Play the first move of the ${esc(st.rep.name)}.</div>`;
    if (pr.hintLevel === 1) html += `<div class="muted" style="margin-top:4px">Hint: the highlighted piece moves.</div>`;
    if (pr.hintLevel === 2) html += `<div class="muted" style="margin-top:4px">The arrow shows the move. (This counts as a mistake.)</div>`;
  }
  html += `<div class="ev"></div>`;
  el.className = cls;
  el.innerHTML = html;
  const nx = $('opNext2');
  if (nx) nx.onclick = () => startPractice();
  const bb = $('opBackBook');
  if (bb) bb.onclick = backToBook;
  const po = $('opPlayOn');
  if (po) po.onclick = () => startExplore(null, 'The repertoire line is over. Play on against Stockfish to see how the game could continue.', { afterEnd: true });
  const s = st.stats;
  $('opStats').innerHTML = `<span>Lines tried: <b>${s.tries}</b></span><span>Perfect: <b>${s.perfect}</b></span><span>Mistakes: <b>${s.mistakes}</b></span><span>This line: <b>${pr.mistakes}</b> mistake${pr.mistakes === 1 ? '' : 's'}</span>`;
}

// Explanations of the last moves in Practice: why your move works, and what the reply means.
function whyHtml() {
  const pr = st.pr;
  let html = '';
  if (pr.myNote && pr.myNote.text) html += `<div class="why mine"><b>Why ${esc(pr.myNote.label)}:</b> ${esc(pr.myNote.text)}</div>`;
  if (pr.oppNote && pr.oppNote.text) html += `<div class="why opp"><b>${opp()} played ${esc(pr.oppNote.label)}:</b> ${esc(pr.oppNote.text)}</div>`;
  return html;
}

function renderLines() {
  const m = mastered();
  $('opLineSelect').value = String(st.line);
  [...$('opLineSelect').options].forEach((o) => {
    const name = st.rep.lines[+o.value].name;
    o.textContent = (m[+o.value] ? '✓ ' : '') + name;
  });
  $('opLinePos').textContent = `line ${st.line + 1} of ${st.rep.lines.length}`;
  const el = $('opLines');
  $('opLineCount').textContent = `${st.rep.lines.length} lines`;
  el.innerHTML = st.rep.groups.map((g) => {
    const ls = st.rep.lines.filter((l) => l.group === g.id);
    const done = ls.filter((l) => m[l.idx]).length;
    return `<div class="op-group">
      <div class="op-group-title">${esc(g.name)} <span class="cnt">${done}/${ls.length} mastered</span></div>
      <div class="op-group-blurb">${esc(g.blurb)}</div>
      ${ls.map((l) => `<button class="op-line${l.idx === st.line ? ' active' : ''}" data-idx="${l.idx}">
        <span class="mark">${m[l.idx] ? '✓' : ''}</span>${esc(l.name)}</button>`).join('')}
    </div>`;
  }).join('');
  el.querySelectorAll('.op-line').forEach((b) => b.addEventListener('click', () => selectLine(+b.dataset.idx)));
}

function renderMastery() {
  const m = mastered();
  const n = st.rep.lines.filter((l) => m[l.idx]).length;
  $('opMastery').textContent = `Mastered ${n} of ${st.rep.lines.length} lines`;
  $('opMasteryBar').style.width = `${(n / st.rep.lines.length) * 100}%`;
}

/* ---------------- Start ---------------- */
showView();
