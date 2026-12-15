// Finds real piece sacrifices, the core of a "brilliant" move.
// Works on the board alone; classifyMove (analysis.js) checks the engine side of the rule.
import { Chess } from '../vendor/chess.js';

const VALUE = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 100 };
const NAMES = { n: 'knight', b: 'bishop', r: 'rook', q: 'queen' };
const other = (c) => (c === 'w' ? 'b' : 'w');

function tryMove(c, from, to) {
  try { return c.move({ from, to, promotion: 'q' }); } catch { return null; } // pinned, or the king may not take
}

/** Material the side to move wins by starting captures on this square, with every recapture counted. */
function winsOn(c, square) {
  const target = c.get(square);
  if (!target) return 0;
  const takers = c.attackers(square, c.turn()).sort((a, b) => VALUE[c.get(a).type] - VALUE[c.get(b).type]);
  for (const from of takers) {
    const m = tryMove(c, from, square);
    if (!m) continue;
    const gain = VALUE[target.type] + (m.promotion ? 8 : 0) - winsOn(c, square);
    c.undo();
    return Math.max(0, gain);
  }
  return 0;
}

const piecesOf = (c, color) => c.board().flat().filter((p) => p && p.color === color && NAMES[p.type]);

/** The same position with the other side to move. */
function passTurn(c) {
  const f = c.fen().split(' ');
  f[1] = other(f[1]);
  f[3] = '-';
  return new Chess(f.join(' '), { skipValidation: true }); // the waiting side may be in check
}

/**
 * True if taking the offered piece lets the mover win something just as big that was already
 * hanging elsewhere. Then both sides are capturing: an exchange, not a gift.
 * c: position after the sacrifice, opponent to move.
 */
function justAnExchange(c, offer) {
  const pass = passTurn(c); // as if the mover could go again
  const targets = piecesOf(pass, c.turn()).filter((p) => winsOn(pass, p.square) >= offer.net).map((p) => p.square);
  if (!targets.length) return false;
  // Every way of taking must leave one of those threats standing.
  let takes = 0;
  for (const from of c.attackers(offer.square, c.turn())) {
    if (!tryMove(c, from, offer.square)) continue;
    takes++;
    const survives = targets.some((sq) => sq !== from && winsOn(c, sq) >= offer.net);
    c.undo();
    if (!survives) return false;
  }
  return takes > 0;
}

/** True if taking the piece allows mate in one, so it was never really on offer. */
function takingAllowsMate(c, square) {
  const takers = c.attackers(square, c.turn());
  let legal = 0;
  for (const from of takers) {
    if (!tryMove(c, from, square)) continue;
    legal++;
    const mate = c.moves().some((san) => san.endsWith('#'));
    c.undo();
    if (!mate) return false;
  }
  return legal > 0;
}

/** After `m` has been played on `c`: each piece the opponent can win, minus what `m` captured. Biggest first. */
function offers(c, m) {
  const paid = m.captured ? VALUE[m.captured] : 0;
  return piecesOf(c, m.color)
    .map((p) => ({ net: winsOn(c, p.square) - paid, piece: p.type, square: p.square }))
    .filter((o) => o.net > 0)
    .sort((a, b) => b.net - a.net);
}

/**
 * Is this move a deliberate sacrifice of a knight, bishop, rook or queen?
 * minLoss: pawns of material that must really be on offer.
 * Returns { piece, square } of the offered piece, or null.
 */
export function findSacrifice(fen, uci, minLoss = 2) {
  const c = new Chess(fen);
  if (c.inCheck() || uci.length > 4) return null; // answering a check, or promoting
  const m = tryMove(c, uci.slice(0, 2), uci.slice(2, 4));
  if (!m || c.isCheckmate()) return null;
  const offer = offers(c, m).find((o) => o.net >= minLoss && !justAnExchange(c, o) &&
    !(VALUE[o.piece] < 5 && takingAllowsMate(c, o.square)));
  if (!offer) return null;
  c.undo();

  // It has to be a choice: another move must have kept clearly more material.
  // (Saving one of two attacked pieces is not a sacrifice of the other.)
  const couldKeep = c.moves({ verbose: true }).some((alt) => {
    const a = c.move(alt);
    const loss = offers(c, a)[0]?.net ?? 0;
    c.undo();
    return offer.net - loss >= minLoss;
  });
  return couldKeep ? { piece: NAMES[offer.piece], square: offer.square } : null;
}

/** Few enough pieces left to call it an endgame: six or fewer besides kings and pawns. */
export function isEndgame(fen) {
  return (fen.split(' ')[0].match(/[nbrq]/gi) || []).length <= 6;
}
