// Thin UCI wrapper around the Stockfish 19 WASM web worker.
// Only one search runs at a time; starting a new one stops the previous one first.

const ENGINE_FILES = {
  lite: { single: 'engine/stockfish-19-lite-single.js', multi: 'engine/stockfish-19-lite.js' },
  full: { single: 'engine/stockfish-19-single.js', multi: 'engine/stockfish-19.js' },
};

// Multi-threading is opt-in (add ?threads to the URL). For fixed-depth game review the
// single-threaded build was as fast and more reliable in testing.
export function canUseThreads() {
  if (!new URLSearchParams(self.location.search).has('threads')) return false;
  return typeof SharedArrayBuffer !== 'undefined' && self.crossOriginIsolated === true &&
    (navigator.hardwareConcurrency || 1) > 1;
}

export class Engine {
  constructor(flavor = 'lite') {
    this.flavor = flavor;
    this.threaded = canUseThreads();
    this.threads = this.threaded ? Math.max(1, Math.min(8, (navigator.hardwareConcurrency || 2) - 1)) : 1;
    this.url = ENGINE_FILES[flavor][this.threaded ? 'multi' : 'single'];
    this.listeners = new Set();
    this.searching = null; // { done: Promise, resolve }
    this.chain = Promise.resolve();
    this.name = 'Stockfish 19';
  }

  async init() {
    try {
      await this.boot(this.flavor === 'full' ? 300000 : 20000);
    } catch (err) {
      if (!this.threaded) throw err;
      // Some browsers/embedded views block the nested workers that threads need: fall back.
      console.warn('Multi-threaded engine failed, falling back to single-threaded:', err);
      this.terminate();
      this.threaded = false;
      this.threads = 1;
      this.url = ENGINE_FILES[this.flavor].single;
      await this.boot(this.flavor === 'full' ? 300000 : 20000);
    }
    this.send(`setoption name Threads value ${this.threads}`);
    this.send(`setoption name Hash value ${this.threaded ? 64 : 32}`);
    await this.ready();
  }

  /** Start the worker and wait for "uciok"; rejects on worker error or timeout. */
  boot(timeoutMs) {
    this.listeners.clear();
    this.worker = new Worker(this.url);
    this.worker.onmessage = (e) => {
      const line = typeof e.data === 'string' ? e.data : String(e.data);
      for (const fn of this.listeners) fn(line);
    };
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('Engine did not start in time')), timeoutMs);
      this.worker.onerror = (e) => {
        e.preventDefault?.();
        clearTimeout(timer);
        reject(new Error('Engine worker error: ' + (e.message || 'unknown')));
      };
      this.waitFor('uci', (l) => l === 'uciok', (l) => {
        if (l.startsWith('id name ')) this.name = l.slice(8);
      }).then(() => {
        clearTimeout(timer);
        this.worker.onerror = (e) => console.error('Engine worker error', e);
        resolve();
      });
    });
  }

  send(cmd) { this.worker.postMessage(cmd); }

  waitFor(cmd, isDone, onLine) {
    return new Promise((resolve) => {
      const fn = (line) => {
        if (onLine) onLine(line);
        if (isDone(line)) { this.listeners.delete(fn); resolve(line); }
      };
      this.listeners.add(fn);
      if (cmd) this.send(cmd);
    });
  }

  ready() { return this.waitFor('isready', (l) => l === 'readyok'); }

  /** Stop any running search and wait until the engine has replied with bestmove. */
  async stop() {
    if (this.searching) {
      const s = this.searching;
      this.send('stop');
      await s.done;
    }
  }

  /**
   * Analyse a position.
   * opts: { depth, movetime, multipv, onInfo(lines) }
   * Resolves with { lines: [{multipv, depth, cp|mate, pv:[uci...]}], bestmove }.
   * Scores are from the side to move's point of view, as UCI reports them.
   */
  analyze(fen, opts = {}) {
    const run = async () => {
      await this.stop();
      if (opts.cancelled && opts.cancelled()) return { lines: [], bestmove: null, cancelled: true };
      const multipv = opts.multipv || 1;
      this.send(`setoption name MultiPV value ${multipv}`);
      await this.ready();
      const lines = [];
      let resolve;
      const done = new Promise((r) => (resolve = r));
      this.searching = { done };
      const fn = (line) => {
        if (line.startsWith('info ') && line.includes(' pv ') && !line.includes('bound')) {
          const info = parseInfo(line);
          if (info) {
            lines[info.multipv - 1] = info;
            if (opts.onInfo) opts.onInfo(lines.filter(Boolean));
          }
        } else if (line.startsWith('bestmove')) {
          this.listeners.delete(fn);
          this.searching = null;
          resolve({ lines: lines.filter(Boolean), bestmove: line.split(' ')[1] });
        }
      };
      this.listeners.add(fn);
      this.send(`position fen ${fen}`);
      if (opts.infinite) this.send('go infinite');
      else if (opts.movetime) this.send(`go movetime ${opts.movetime}`);
      else this.send(`go depth ${opts.depth || 16}`);
      return done;
    };
    // Interrupt the running search now; the queued run starts as soon as it reports bestmove.
    if (this.searching) this.send('stop');
    this.chain = this.chain.then(run, run);
    return this.chain;
  }

  /** Clear the hash table before analysing a different game. */
  newGame() {
    const run = async () => { await this.stop(); this.send('ucinewgame'); await this.ready(); };
    if (this.searching) this.send('stop');
    this.chain = this.chain.then(run, run);
    return this.chain;
  }

  terminate() {
    if (this.worker) this.worker.terminate();
    this.worker = null;
  }
}

function parseInfo(line) {
  const t = line.split(' ');
  const out = { multipv: 1, depth: 0, pv: [] };
  for (let i = 1; i < t.length; i++) {
    switch (t[i]) {
      case 'depth': out.depth = +t[++i]; break;
      case 'multipv': out.multipv = +t[++i]; break;
      case 'nodes': out.nodes = +t[++i]; break;
      case 'nps': out.nps = +t[++i]; break;
      case 'score':
        if (t[i + 1] === 'cp') out.cp = +t[i + 2];
        else if (t[i + 1] === 'mate') out.mate = +t[i + 2];
        i += 2;
        break;
      case 'pv': out.pv = t.slice(i + 1); i = t.length; break;
    }
  }
  if (out.cp === undefined && out.mate === undefined) return null;
  return out;
}
