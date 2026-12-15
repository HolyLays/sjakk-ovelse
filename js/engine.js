// Thin UCI wrapper around the Stockfish 19 WASM web worker (Engine) and a pool of them (EnginePool).
// One engine runs one search at a time. The pool runs one engine per logical CPU core, each on its
// own position: for fixed-depth work that is far faster than threads inside one engine, which
// made depth 20 slower in testing (see bench.html for the pool measurements).

const ENGINE_FILES = {
  lite: 'engine/stockfish-19-lite-single',
  full: 'engine/stockfish-19-single',
};

/** Fetch the engine binary once and share it, instead of once per worker. */
const wasmUrls = {};
function wasmUrl(flavor) {
  wasmUrls[flavor] ??= fetch(ENGINE_FILES[flavor] + '.wasm').then(async (r) => {
    if (!r.ok) throw new Error(`Engine download failed (HTTP ${r.status})`);
    return URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'application/wasm' }));
  }).catch((err) => { delete wasmUrls[flavor]; throw err; });
  return wasmUrls[flavor];
}

export class Engine {
  constructor(flavor = 'lite') {
    this.flavor = flavor;
    this.listeners = new Set();
    this.searching = null; // { done: Promise, resolve }
    this.chain = Promise.resolve();
    this.name = 'Stockfish 19';
  }

  async init() {
    const wasm = await wasmUrl(this.flavor);
    this.url = `${ENGINE_FILES[this.flavor]}.js#${encodeURIComponent(wasm)}`;
    await this.boot(this.flavor === 'full' ? 120000 : 30000);
    this.send('setoption name Hash value 32');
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
   * opts: { depth, nodes, movetime, multipv, onInfo(lines) }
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
      if (opts.cancelled && opts.cancelled()) return { lines: [], bestmove: null, cancelled: true };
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
      else this.send(`go depth ${opts.depth || 16}${opts.nodes ? ` nodes ${opts.nodes}` : ''}`);
      return done;
    };
    // Interrupt the running search now; the queued run starts as soon as it reports bestmove.
    if (this.searching) this.send('stop');
    this.chain = this.chain.then(run, run);
    return this.chain;
  }

  terminate() {
    if (this.worker) this.worker.terminate();
    this.worker = null;
  }
}

/** How many engines to run side by side on this device. */
export function poolSize(flavor) {
  const cores = navigator.hardwareConcurrency || 4;
  const gb = navigator.deviceMemory || 8; // not reported by Firefox and Safari
  // Each Full engine holds its own ≈100 MB network; Lite is small.
  const byMemory = flavor === 'full' ? Math.floor(gb / 2) * (gb >= 8 ? 2 : 1) : gb * 4;
  return Math.max(1, Math.min(cores, byMemory, 32));
}

export class EnginePool {
  constructor(flavor = 'lite', size = poolSize(flavor)) {
    this.flavor = flavor;
    this.size = size;
    this.engines = [];
    this.idle = [];
    this.queue = [];
    this.running = new Set();
    this.booting = 0;
    this.name = 'Stockfish 19';
  }

  /** Resolves when the first engine is usable; the others join as they finish loading. */
  init() {
    this.first ??= this.addEngine().catch((err) => { this.first = null; throw err; });
    return this.first;
  }

  /** Load every engine now, so the first search does not have to wait. */
  async warmUp() {
    await this.init();
    await Promise.all(Array.from({ length: this.size - this.engines.length - this.booting }, () => this.addEngine().catch(() => {})));
  }

  async addEngine() {
    this.booting++;
    const e = new Engine(this.flavor);
    try {
      await e.init();
    } catch (err) {
      e.terminate();
      // Out of memory, most likely: carry on with the engines that did start.
      if (this.engines.length) this.size = this.engines.length;
      throw err;
    } finally {
      this.booting--;
    }
    if (this.dead) { e.terminate(); return; }
    this.name = e.name;
    this.engines.push(e);
    this.idle.push(e);
    this.pump();
  }

  /**
   * Run task(engine, isCancelled) on the next free engine.
   * Returns { promise, cancel }. A cancelled job resolves with null.
   */
  run(task) {
    const job = { task, cancelled: false };
    job.promise = new Promise((resolve, reject) => { job.resolve = resolve; job.reject = reject; });
    job.cancel = () => {
      if (job.cancelled) return;
      job.cancelled = true;
      const i = this.queue.indexOf(job);
      if (i >= 0) { this.queue.splice(i, 1); job.resolve(null); } else if (job.engine && job.engine.searching) job.engine.send('stop');
    };
    this.queue.push(job);
    this.pump();
    return job;
  }

  pump() {
    while (this.idle.length && this.queue.length) this.start(this.idle.pop(), this.queue.shift());
    const missing = Math.min(this.queue.length, this.size - this.engines.length) - this.booting;
    for (let i = 0; i < missing; i++) {
      this.addEngine().catch((err) => {
        if (!this.engines.length && !this.booting) for (const job of this.queue.splice(0)) job.reject(err);
      });
    }
  }

  async start(e, job) {
    job.engine = e;
    this.running.add(job);
    try {
      const res = await job.task(e, () => job.cancelled);
      job.resolve(job.cancelled ? null : res);
    } catch (err) {
      job.reject(err);
    }
    job.engine = null;
    this.running.delete(job);
    this.idle.push(e);
    this.pump();
  }

  terminate() {
    this.dead = true;
    for (const job of [...this.queue.splice(0), ...this.running]) job.resolve(null);
    for (const e of this.engines) e.terminate();
  }
}

const pools = {};
/** The one pool per engine type that the whole site shares. */
export function getPool(flavor = 'lite') { return (pools[flavor] ??= new EnginePool(flavor)); }

export function dropPool(flavor) {
  if (pools[flavor]) { pools[flavor].terminate(); delete pools[flavor]; }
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
