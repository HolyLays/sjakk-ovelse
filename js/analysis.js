// Move classification and accuracy math.
// Uses the win-probability model popularised by Lichess, which is close to what chess.com shows.

import { findSacrifice, isEndgame } from './brilliant.js';

export const CLASSES = {
  brilliant:  { label: 'Brilliant',  glyph: '!!', color: '#1fada0' },
  great:      { label: 'Great move', glyph: '!',  color: '#5c8bb0' },
  best:       { label: 'Best move',  glyph: '★',  color: '#81b64c' },
  excellent:  { label: 'Excellent',  glyph: '👍', color: '#81b64c' },
  good:       { label: 'Good',       glyph: '✓',  color: '#95b776' },
  inaccuracy: { label: 'Inaccuracy', glyph: '?!', color: '#f7c631' },
  mistake:    { label: 'Mistake',    glyph: '?',  color: '#ff7769' },
  blunder:    { label: 'Blunder',    glyph: '??', color: '#fa412d' },
  forced:     { label: 'Forced',     glyph: '□',  color: '#96af8b' },
};
export const CLASS_ORDER = ['brilliant', 'great', 'best', 'excellent', 'good', 'inaccuracy', 'mistake', 'blunder'];

/** Engine score (side-to-move POV) -> white POV. */
export function toWhitePov(line, turn) {
  const s = turn === 'w' ? 1 : -1;
  if (line.mate !== undefined) return { mate: line.mate * s };
  return { cp: line.cp * s };
}

/** Win probability (0..100) for White from a white-POV evaluation. */
export function winPct(ev) {
  if (!ev) return 50;
  if (ev.result !== undefined) return ev.result * 100;
  if (ev.mate !== undefined) return ev.mate > 0 ? 100 : 0;
  const cp = Math.max(-1000, Math.min(1000, ev.cp));
  return 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
}

export function evalText(ev) {
  if (!ev) return '…';
  if (ev.result !== undefined) return ev.result === 1 ? '1-0' : ev.result === 0 ? '0-1' : '½-½';
  if (ev.mate !== undefined) return (ev.mate > 0 ? '+M' : '-M') + Math.abs(ev.mate);
  const v = ev.cp / 100;
  return (v > 0 ? '+' : '') + v.toFixed(2);
}

/** Per-move accuracy (0..100) from the mover's win-% loss. */
export function moveAccuracy(loss) {
  const a = 103.1668 * Math.exp(-0.04354 * loss) - 3.1669;
  return Math.max(0, Math.min(100, a));
}

const WINNING = winPct({ cp: 700 }); // already won: no brilliancies from here
const NOT_WORSE = winPct({ cp: -50 });

/**
 * Brilliant: a good piece sacrifice while the game is still open (chess.com's published rule;
 * the numbers are ours, because chess.com does not publish theirs).
 * wb / wa: mover's win % before and after, alt: the same for the best move that was not played.
 */
function brilliantSacrifice(before, playedUci, { wb, wa, alt, loss, rating }) {
  if (playedUci !== before.best && loss >= 2) return null;
  if (wa < NOT_WORSE || alt >= WINNING) return null;
  if (isEndgame(before.fen) && wb - alt < 10) return null; // in an endgame: the only good move
  // Newer players get credit for smaller sacrifices, such as a rook for a bishop and a pawn.
  return findSacrifice(before.fen, playedUci, rating && rating < 1500 ? 1 : 2);
}

/**
 * Classify one move.
 * before / after: position records { fen, evalW, best, second, legalCount }
 * playedUci: the move played. color: 'w' | 'b'. rating: the mover's rating, if known.
 * A brilliant move also returns sacrifice: { piece, square }.
 */
export function classifyMove(before, after, playedUci, color, rating = 0) {
  const sign = color === 'w' ? 1 : -1;
  const pov = (w) => (sign === 1 ? w : 100 - w);
  const wb = pov(winPct(before.evalW));
  const wa = pov(winPct(after.evalW));
  const loss = Math.max(0, wb - wa);
  const other = playedUci === before.best ? before.second : before.evalW;
  const alt = other ? pov(winPct(other)) : 0;
  let cls;
  let sacrifice = null;
  if (before.legalCount === 1) cls = 'forced';
  else if ((sacrifice = brilliantSacrifice(before, playedUci, { wb, wa, alt, loss, rating }))) cls = 'brilliant';
  else if (playedUci === before.best) {
    cls = 'best';
    // "Great": the only good move — the second-best line is much worse.
    if (before.second) {
      const w2 = pov(winPct(before.second));
      if (wb - w2 >= 15 && wb < 97 && wa > 30) cls = 'great';
    }
  } else if (loss < 2) cls = 'excellent';
  else if (loss < 5) cls = 'good';
  else if (loss < 10) cls = 'inaccuracy';
  else if (loss < 20) cls = 'mistake';
  else cls = 'blunder';
  return { cls, loss, accuracy: moveAccuracy(loss), sacrifice };
}

/** Game accuracy: blend of arithmetic and harmonic mean of move accuracies. */
export function gameAccuracy(accs) {
  if (!accs.length) return null;
  const mean = accs.reduce((a, b) => a + b, 0) / accs.length;
  const harm = accs.length / accs.reduce((a, b) => a + 1 / Math.max(1, b), 0);
  return (mean + harm) / 2;
}
