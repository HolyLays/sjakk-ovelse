// Speed test page (bench.html): the old one-engine review against the engine pool.
import { Chess } from '../vendor/chess.js';
import { EnginePool, poolSize } from './engine.js';
import { reviewSearch, reviewAll, forgetMemory } from './evaluate.js';

const GAMES = [
  // Kasparov - Topalov, Wijk aan Zee 1999
  '1. e4 d6 2. d4 Nf6 3. Nc3 g6 4. Be3 Bg7 5. Qd2 c6 6. f3 b5 7. Nge2 Nbd7 8. Bh6 Bxh6 9. Qxh6 Bb7 10. a3 e5 11. O-O-O Qe7 12. Kb1 a6 13. Nc1 O-O-O 14. Nb3 exd4 15. Rxd4 c5 16. Rd1 Nb6 17. g3 Kb8 18. Na5 Ba8 19. Bh3 d5 20. Qf4+ Ka7 21. Rhe1 d4 22. Nd5 Nbxd5 23. exd5 Qd6 24. Rxd4 cxd4 25. Re7+ Kb6 26. Qxd4+ Kxa5 27. b4+ Ka4 28. Qc3 Qxd5 29. Ra7 Bb7 30. Rxb7 Qc4 31. Qxf6 Kxa3 32. Qxa6+ Kxb4 33. c3+ Kxc3 34. Qa1+ Kd2 35. Qb2+ Kd1 36. Bf1 Rd2 37. Rd7 Rxd7 38. Bxc4 bxc4 39. Qxh8 Rd3 40. Qa8 c3 41. Qa4+ Ke1 42. f4 f5 43. Kc1 Rd2 44. Qa7 1-0',
  // D. Byrne - Fischer, New York 1956
  '1. Nf3 Nf6 2. c4 g6 3. Nc3 Bg7 4. d4 O-O 5. Bf4 d5 6. Qb3 dxc4 7. Qxc4 c6 8. e4 Nbd7 9. Rd1 Nb6 10. Qc5 Bg4 11. Bg5 Na4 12. Qa3 Nxc3 13. bxc3 Nxe4 14. Bxe7 Qb6 15. Bc4 Nxc3 16. Bc5 Rfe8+ 17. Kf1 Be6 18. Bxb6 Bxc4+ 19. Kg1 Ne2+ 20. Kf1 Nxd4+ 21. Kg1 Ne2+ 22. Kf1 Nc3+ 23. Kg1 axb6 24. Qb4 Ra4 25. Qxb6 Nxd1 26. h3 Rxa2 27. Kh2 Nxf2 28. Re1 Rxe1 29. Qd8+ Bf8 30. Nxe1 Bd5 31. Nf3 Ne4 32. Qb8 b5 33. h4 h5 34. Ne5 Kg7 35. Kg1 Bc5+ 36. Kf1 Ng3+ 37. Ke1 Bb4+ 38. Kd1 Bb3+ 39. Kc1 Ne2+ 40. Kb1 Nc3+ 41. Kc1 Rc2# 0-1',
  // Morphy - Duke of Brunswick and Count Isouard, Paris 1858
  '1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7 8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7 14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0',
];

export const FENS = GAMES.flatMap((pgn) => {
  const c = new Chess();
  c.loadPgn(pgn);
  const h = c.history({ verbose: true });
  return [h[0].before, ...h.map((m) => m.after)].filter((f) => !new Chess(f).isGameOver());
});

/** The site's original search: best two moves together at full depth. */
export async function oldSearch(e, fen, depth) {
  const r = await e.analyze(fen, { depth, multipv: 2 });
  return { ...r, nodes: r.lines[0].nodes };
}

export async function measure(search, size, depth = 16) {
  const pool = new EnginePool('lite', size);
  await pool.warmUp();
  const t0 = performance.now();
  const out = await Promise.all(FENS.map((f) => pool.run((e) => search(e, f, depth)).promise));
  const ms = performance.now() - t0;
  pool.terminate();
  return { ms, nodes: out.reduce((a, r) => a + r.nodes, 0), out };
}

const $ = (id) => document.getElementById(id);
$('count').textContent = FENS.length;

$('go').onclick = async () => {
  $('go').disabled = true;
  $('rows').innerHTML = '';
  let base = 0;
  const row = (name, ms, nodes) => {
    base ||= ms;
    const x = base / ms;
    $('rows').insertAdjacentHTML('beforeend', `<tr><td>${name}</td><td>${ms < 1000 ? ms.toFixed(0) + ' ms' : (ms / 1000).toFixed(1) + ' s'}</td><td>${x < 10 ? x.toFixed(1) : Math.round(x)}×</td><td>${nodes ? (nodes / ms / 1000).toFixed(1) : 'none needed'}</td></tr>`);
  };
  try {
    $('status').textContent = 'Testing the old method…';
    let r = await measure(oldSearch, 1);
    row('Before: 1 engine', r.ms, r.nodes);
    const max = poolSize('lite');
    const sizes = [1, 2, 4, 8, 16, 32].filter((n) => n < max);
    for (const n of [...sizes, max]) {
      $('status').textContent = `Testing ${n} engine${n > 1 ? 's' : ''}…`;
      r = await measure(reviewSearch, n);
      row(`New search, ${n} engine${n > 1 ? 's' : ''}${n === max ? ' (what the site uses)' : ''}`, r.ms, r.nodes);
    }
    $('status').textContent = 'Testing a game that was reviewed before…';
    await reviewAll(FENS, { flavor: 'lite', depth: 16, onResult() {} }).done;
    forgetMemory();
    const t0 = performance.now();
    await reviewAll(FENS, { flavor: 'lite', depth: 16, onResult() {} }).done;
    row('Opening a reviewed game again', performance.now() - t0, 0);
    $('status').textContent = 'Done.';
  } catch (err) {
    $('status').textContent = 'The test failed: ' + (err.message || err);
  }
  $('go').disabled = false;
};
