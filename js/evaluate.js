// Evaluations used by the whole site: how a position is searched, and the store of finished results.
import { getPool } from './engine.js';

/* ---------------- Saved results (IndexedDB, with a memory copy) ---------------- */

const VERSION = 'sf19-2'; // change this when the engine or the search recipe changes
const memory = new Map();

// The move number does not affect the evaluation, so games that share an opening share results.
const keyOf = (kind, flavor, depth, fen) => `${VERSION}|${kind}|${flavor}|${depth}|${fen.split(' ').slice(0, 5).join(' ')}`;

let dbPromise = null;
function openDb() {
  dbPromise ??= new Promise((resolve) => {
    try {
      const req = indexedDB.open('chess-evals', 1);
      req.onupgradeneeded = () => req.result.createObjectStore('evals');
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch { resolve(null); } // storage blocked: the memory copy still works
  });
  return dbPromise;
}

async function load(keys) {
  const missing = [...new Set(keys)].filter((k) => !memory.has(k));
  const db = missing.length ? await openDb() : null;
  if (db) {
    await new Promise((resolve) => {
      const tx = db.transaction('evals');
      const store = tx.objectStore('evals');
      for (const k of missing) {
        const req = store.get(k);
        req.onsuccess = () => { if (req.result) memory.set(k, req.result); };
      }
      tx.oncomplete = tx.onerror = tx.onabort = () => resolve();
    });
  }
  return keys.map((k) => memory.get(k));
}

/** Drop the memory copy, so the next lookup reads from disk as it would after a page reload. */
export function forgetMemory() { memory.clear(); }

function save(key, value) {
  memory.set(key, value);
  openDb().then((db) => {
    if (db) db.transaction('evals', 'readwrite').objectStore('evals').put(value, key);
  }).catch(() => {});
}

const slim = (l) => ({ depth: l.depth, pv: l.pv.slice(0, 20), ...(l.mate !== undefined ? { mate: l.mate } : { cp: l.cp }) });

/** Put the deep best line first, followed by the other moves from the shallower multi-line search. */
function merge(best, others, count) {
  if (!best) return others.slice(0, count);
  return [best, ...others.filter((l) => l.pv[0] !== best.pv[0])].slice(0, count);
}

/* ---------------- Full-game review ---------------- */

// Alternatives get a search 4 plies shallower; the best move and the evaluation always get the
// full depth. The shallow search also fills the hash table, so the deep one starts ahead.
const SHALLOWER = 4;

// A few positions (mostly near-repetitions) make a fixed-depth search explode to 20x the usual work
// and hold up the whole review. Normal positions stay well under this limit; one that reaches it
// keeps its last finished depth, which is what the page then shows.
const nodeLimit = (depth) => Math.round(5e5 * 1.45 ** (depth - 16)) * 2;

/** Search one position for the review on a given engine. */
export async function reviewSearch(e, fen, depth, cancelled = () => false) {
  // Start clean: leftovers from other positions set off runaway searches, and without them the same
  // position always gets the same answer, whichever engine it lands on.
  e.send('ucinewgame');
  const wide = await e.analyze(fen, { depth: depth - SHALLOWER, multipv: 2, nodes: nodeLimit(depth) / 2, cancelled });
  if (cancelled()) return null;
  const deep = await e.analyze(fen, { depth, multipv: 1, nodes: nodeLimit(depth), cancelled });
  if (cancelled()) return null;
  return {
    nodes: (wide.lines[0]?.nodes || 0) + (deep.lines[0]?.nodes || 0),
    bestmove: deep.bestmove,
    lines: merge(deep.lines[0], wide.lines, 2).map(slim),
  };
}

/**
 * Evaluate many positions at once, one per engine in the pool.
 * onResult(index, result) fires as each one finishes, in no particular order.
 * Returns { done: Promise<number of positions that were already saved>, cancel }.
 */
export function reviewAll(fens, { flavor, depth, fresh = false, onResult }) {
  let stopped = false;
  let jobs = [];
  const done = (async () => {
    const pool = getPool(flavor);
    const keys = fens.map((f) => keyOf('review', flavor, depth, f));
    const saved = fresh ? [] : await load(keys);
    if (stopped) return 0;
    let hits = 0;
    fens.forEach((fen, i) => {
      if (saved[i]) { hits++; onResult(i, saved[i]); return; }
      const job = pool.run((e, cancelled) => reviewSearch(e, fen, depth, cancelled));
      jobs.push(job);
      job.settled = job.promise.then((res) => {
        if (!res || stopped) return;
        const { nodes, ...value } = res;
        save(keys[i], value);
        onResult(i, value);
      });
    });
    await Promise.all(jobs.map((j) => j.settled));
    return hits;
  })();
  return { done, cancel() { stopped = true; jobs.forEach((j) => j.cancel()); } };
}

/* ---------------- Single positions (exploring, opening trainer) ---------------- */

const live = new Map(); // key -> { lines, done, result, onInfo, cancel }

/**
 * Evaluate one position. With multipv > 1 the best line and the alternatives are searched
 * side by side on two engines. Returns { promise, cancel }; a cancelled search resolves with null.
 */
export function evaluate(fen, { flavor = 'lite', depth, multipv = 1, onInfo } = {}) {
  const key = keyOf('live' + multipv, flavor, depth, fen);
  let s = live.get(key);
  if (!s) {
    s = { best: null, others: [], jobs: [], cancelled: false, onInfo: null };
    s.lines = () => merge(s.best, s.others, multipv);
    live.set(key, s);
    s.promise = (async () => {
      const [saved] = await load([key]);
      if (saved) return saved;
      if (s.cancelled) return null;
      const pool = getPool(flavor);
      const search = (d, n, store) => pool.run((e, cancelled) => e.analyze(fen, {
        depth: d, multipv: n, cancelled,
        onInfo: (lines) => { if (cancelled()) return; store(lines); s.onInfo?.(s.lines()); },
      }));
      s.jobs.push(search(depth, 1, (l) => { s.best = l[0]; }));
      if (multipv > 1) s.jobs.push(search(depth - SHALLOWER, multipv, (l) => { s.others = l; }));
      const [deep] = await Promise.all(s.jobs.map((j) => j.promise));
      if (s.cancelled || !deep) return null;
      const value = { bestmove: deep.bestmove, lines: s.lines().map(slim) };
      save(key, value);
      return value;
    })().finally(() => { if (live.get(key) === s) live.delete(key); });
    s.cancel = () => {
      s.cancelled = true;
      if (live.get(key) === s) live.delete(key);
      s.jobs.forEach((j) => j.cancel());
    };
  }
  if (onInfo) {
    s.onInfo = onInfo;
    const now = s.lines();
    if (now.length) onInfo(now);
  }
  return { promise: s.promise, cancel: s.cancel, key };
}
