// English Opening repertoire for White (1.c4), built around a Nc3 / g3 / Bg2 setup.
// Sources: Wikibooks "Chess Opening Theory/1. c4" pages, Wikipedia "English Opening",
// extended with standard main-line theory. Every line is checked for legality on load.
//
// Line format: moves in SAN; notes keyed by ply index (0 = White's 1st move, 1 = Black's reply, ...).

export default {
  id: 'english',
  name: 'English Opening',
  side: 'white',
  intro: `The English (1.c4) fights for the d5 square from the side. White usually develops with Nc3, g3 and Bg2,
    so the light-squared bishop rakes the long diagonal toward b7 and the queenside. Plans revolve around
    queenside expansion (Rb1, a3, b4), a timely d4 break, or e4 to clamp d5 (the Botvinnik setup).`,
  groups: [
    { id: 'e5',  name: '1…e5 · Reversed Sicilian', blurb: 'Black takes the centre with e5. You are playing a Sicilian with an extra tempo.' },
    { id: 'c5',  name: '1…c5 · Symmetrical',       blurb: 'Black mirrors you. Fianchetto, castle, then choose the moment for d4.' },
    { id: 'nf6', name: '1…Nf6 · Anglo-Indian',      blurb: 'The most flexible reply. Some lines transpose to 1…e5 or 1…c5.' },
    { id: 'other', name: 'Other replies',          blurb: '1…e6, 1…c6, 1…g6, 1…f5, 1…b6 and 1…d5.' },
  ],
  lines: [
    /* ---------------- 1...e5 ---------------- */
    {
      group: 'e5', name: 'Four Knights · 4…d5 (Reversed Dragon)',
      moves: 'c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5 cxd5 Nxd5 Bg2 Nb6 O-O Be7 d3 O-O Be3',
      notes: {
        0: '1.c4: the English. White controls d5 and keeps every option open.',
        1: 'The Reversed Sicilian. Black gets an open Sicilian with colours reversed, but White is a tempo up.',
        2: 'Nc3 adds a second attacker on d5 and keeps e4 under control.',
        6: 'g3, then Bg2: the bishop on the long diagonal is the soul of the English.',
        7: 'Black strikes in the centre, just like White does in the Dragon Sicilian.',
        9: 'After the exchange, Black has a strong centre but the d5 knight can be harassed.',
        10: 'Bg2 pressures the knight on d5 and the b7 pawn along the diagonal.',
        11: 'Nb6 is the most solid retreat, staying out of the way of the g2 bishop.',
        14: 'd3 keeps the centre compact. White plans Be3, Rc1, a3 and b4 with queenside pressure.',
        16: 'Be3 eyes the b6 knight and c5. Typical next moves: Rc1, a3/b4 or d4 when the moment is right.',
      },
    },
    {
      group: 'e5', name: 'Four Knights · 4…Bb4 main line',
      moves: 'c4 e5 Nc3 Nf6 Nf3 Nc6 g3 Bb4 Bg2 O-O O-O e4 Ng5 Bxc3 bxc3 Re8 f3 exf3 Nxf3 d5 d4',
      notes: {
        7: '4…Bb4 pins the c3 knight and plans …Bxc3 to fight for e4.',
        11: '6…e4 drives the f3 knight away and grabs space.',
        12: 'Ng5 attacks e4 at once. The knight is not trapped: f3 is coming.',
        14: 'Recapture towards the centre. The doubled c-pawns control d4 and d5, and you keep the bishop pair.',
        16: 'f3 challenges the e4 spearhead to open the f-file for your rook.',
        18: 'Nxf3: White has a free centre, the bishop pair and the half-open f-file.',
        20: 'd4: White has a big, mobile centre. Plans: Bg5, Qd3, e3/e4 and pressure on the f-file.',
      },
    },
    {
      group: 'e5', name: 'Four Knights · 4…Bb4 6…Re8',
      moves: 'c4 e5 Nc3 Nf6 Nf3 Nc6 g3 Bb4 Bg2 O-O O-O Re8 d3 Bxc3 bxc3 e4 Nd4 h6 dxe4 Nxe4 Qc2',
      notes: {
        11: '6…Re8 supports …e4 first.',
        12: 'd3 prepares to answer …e4 with dxe4 and keeps the centre flexible.',
        16: 'Nd4: the knight centralises and hits c6. Your c3 pawn guards it.',
        18: 'Open the d-file. After …Nxe4 White plays Qc2 with ideas of Nxc6 and Bxe4.',
        20: 'Qc2 attacks e4 twice. White has the bishop pair and pressure down the long diagonal.',
      },
    },
    {
      group: 'e5', name: 'Four Knights · 4…g6',
      moves: 'c4 e5 Nc3 Nf6 Nf3 Nc6 g3 g6 d4 exd4 Nxd4 Bg7 Nxc6 bxc6 Bg2 O-O O-O Re8 Rb1',
      notes: {
        8: 'When Black fianchettoes too, d4 opens the centre while Black\'s bishop is not yet on g7.',
        12: 'Nxc6 gives Black doubled, isolated pawns on the queenside.',
        14: 'Bg2 eyes the c6 pawn.',
        18: 'Rb1 and then b4-b5 to attack the weak queenside pawns. Qa4 and Ba3 are also typical.',
      },
    },
    {
      group: 'e5', name: 'Four Knights · 4…Bc5',
      moves: 'c4 e5 Nc3 Nf6 Nf3 Nc6 g3 Bc5 Bg2 d6 O-O O-O d3 h6 a3 a6 b4 Ba7 Bb2',
      notes: {
        7: '4…Bc5 aims at f2, but the bishop can be chased by the queenside pawns.',
        14: 'a3 and b4 gain space with tempo on the c5 bishop: the standard English queenside expansion.',
        18: 'Bb2 completes development. Next: Rb1, Nd2 and pressure on the queenside.',
      },
    },
    {
      group: 'e5', name: '2…Nc6 3…g6 (Closed with d4)',
      moves: 'c4 e5 Nc3 Nc6 Nf3 g6 d4 exd4 Nxd4 Bg7 Nxc6 bxc6 g3 Ne7 Bg2 O-O O-O',
      notes: {
        4: 'Nf3 is flexible. Against 3…Nf6 it is the Four Knights.',
        6: 'Again: if Black fianchettoes before developing g8, strike with d4.',
        10: 'Nxc6 damages Black\'s queenside. Then fianchetto and target c6/c5 with Qa4, Rb1 and Ba3.',
      },
    },
    {
      group: 'e5', name: '2…Nc6 3…f5',
      moves: 'c4 e5 Nc3 Nc6 Nf3 f5 d4 e4 Bg5 Be7 Bxe7 Ngxe7 Ng5 Ng6 Qd2 h6 Nh3',
      notes: {
        5: '3…f5 is an aggressive reversed Grand Prix: Black wants …e4.',
        6: 'd4! hits the centre before Black is coordinated.',
        7: '…e4 attacks your f3 knight. Remember that it is hanging.',
        8: 'Bg5 trades Black\'s good bishop first: Black has to answer the attack on the queen.',
        12: 'Ng5! The knight had to move (…exf3 was threatened). From g5 it eyes e4 and e6.',
        16: 'Nh3 heads for f4, where it hits g6 and d5. Then e3, Be2 and O-O, with f3 or g4 later to undermine e4/f5.',
      },
    },
    {
      group: 'e5', name: 'Kramnik–Shirov · 2…Bb4',
      moves: 'c4 e5 Nc3 Bb4 Nd5 Bc5 Nf3 c6 Nc3 d6 e3 Nf6 d4 Bb6 dxe5 dxe5 Qxd8+ Bxd8 Nxe5',
      notes: {
        3: '2…Bb4 wants to give up the bishop for the c3 knight.',
        4: 'Nd5 hits b4 and avoids the doubled pawns.',
        8: 'After …c6 the knight has to go back, but Black has spent time on …c6.',
        12: 'd4 hits e5 and opens the centre.',
        14: 'dxe5! opens the d-file and leads to a queen trade on your terms.',
        17: 'If …Kxd8 instead, Black loses castling rights and White keeps a pleasant endgame.',
        18: 'Nxe5: with the queens off, the e5 pawn falls. White is a clean pawn up.',
      },
    },
    {
      group: 'e5', name: '2…Nf6 3…e4',
      moves: 'c4 e5 Nc3 Nf6 Nf3 e4 Nd4 Nc6 Nc2 Be7 Ne3 O-O g3 Re8 Bg2',
      notes: {
        5: '3…e4 kicks the knight at once.',
        6: 'Nd4 centralises.',
        8: 'Nc2! avoids the trade. With fewer pieces off, Black\'s advanced e4 pawn is the more exposed one.',
        10: 'Ne3 is an excellent square: it eyes d5, f5 and g4.',
        14: 'Bg2 attacks e4. Next: O-O and d3 to break up Black\'s centre.',
      },
    },
    {
      group: 'e5', name: '2…Nf6 3…Bb4 (wins a pawn)',
      moves: 'c4 e5 Nc3 Nf6 Nf3 Bb4 Nxe5 O-O e3 Re8 Nd3 Bf8 Nf4',
      notes: {
        5: '…Bb4 in this move order is a mistake: nothing defends the e5 pawn.',
        6: 'Nxe5! just wins a pawn.',
        10: 'Nd3 guards the knight and hits the bishop.',
        12: 'Nf4 controls d5. You are a clean pawn up: finish with Be2, O-O, b3 and Bb2.',
      },
    },

    /* ---------------- 1...c5 ---------------- */
    {
      group: 'c5', name: 'Rubinstein system · 3…d5',
      moves: 'c4 c5 Nf3 Nf6 Nc3 d5 cxd5 Nxd5 g3 Nc6 Bg2 Nc7 O-O e5 d3 Be7 Nd2 Bd7 Nc4 f6 f4',
      notes: {
        1: '1…c5: the Symmetrical English.',
        2: 'Nf3 keeps the option of d4.',
        5: 'Black opens the centre with …d5.',
        11: 'Nc7 defends e6/b5 and supports the Rubinstein setup with …e5 (a Maroczy bind for Black).',
        13: 'Black builds a big centre, which also leaves the d4 and d5 squares weak.',
        16: 'Nd2 goes to c4, hitting e5 and the d6 square.',
        20: 'f4! undermines Black\'s e5 pawn: a key break in this structure. The g2 bishop wakes up.',
      },
    },
    {
      group: 'c5', name: 'Symmetrical · 3…Nc6 main line',
      moves: 'c4 c5 Nf3 Nf6 Nc3 Nc6 g3 g6 Bg2 Bg7 O-O O-O d4 cxd4 Nxd4 Nxd4 Qxd4 d6 Qd3',
      notes: {
        7: 'Fully symmetrical. The side to move (you) gets to choose when to break.',
        12: 'd4! The central break. White opens the long diagonal first.',
        16: 'Qxd4 centralises with tempo threats along the diagonal. Black has to be careful about the b7 pawn.',
        18: 'Qd3 keeps the queen safe. Plans: Bd2, Rac1, b3 and queenside pressure.',
      },
    },
    {
      group: 'c5', name: 'Hedgehog · 3…e6 4…b6',
      moves: 'c4 c5 Nf3 Nf6 Nc3 e6 g3 b6 Bg2 Bb7 O-O Be7 d4 cxd4 Qxd4 d6 Rd1 a6 b3 Nbd7 e4',
      notes: {
        7: 'Black chooses the Hedgehog: pawns on a6, b6, d6 and e6, waiting to counterattack.',
        12: 'd4: you take the space Black has given you.',
        14: 'Qxd4: the queen is safe on d4 because the long diagonal is blocked.',
        16: 'Rd1 puts pressure on the backward d6 pawn.',
        20: 'e4: White has the space advantage. Watch for Black\'s …b5 and …d5 breaks; stop them before attacking.',
      },
    },
    {
      group: 'c5', name: '2…Nc6 3…e5 (Botvinnik for Black)',
      moves: 'c4 c5 Nf3 Nc6 Nc3 e5 g3 g6 Bg2 Bg7 O-O Nge7 a3 O-O b4',
      notes: {
        5: 'Black sets up a Botvinnik-style bind on d4.',
        12: 'a3 and b4: break on the queenside where you are stronger.',
        14: 'b4! If …cxb4, axb4 and the a-file opens. Next: Rb1, d3, Bb2 with queenside play.',
      },
    },
    {
      group: 'c5', name: '2…g6 (Maroczy-style)',
      moves: 'c4 c5 Nf3 g6 d4 cxd4 Nxd4 Nc6 Nc2 Bg7 e4 d6 Be2',
      notes: {
        3: '2…g6: Black wants the long diagonal.',
        4: 'd4! You get a Maroczy-bind-like position.',
        8: 'Nc2 avoids trades (fewer pieces would help the cramped side).',
        10: 'e4: pawns on c4 and e4 clamp d5. Plans: Nc3, O-O, Be3, then queenside or f4.',
      },
    },

    /* ---------------- 1...Nf6 ---------------- */
    {
      group: 'nf6', name: 'Transposition to Four Knights · 2…e5',
      moves: 'c4 Nf6 Nc3 e5 Nf3 Nc6 g3 d5 cxd5 Nxd5 Bg2 Nb6 O-O Be7 d3 O-O Be3',
      notes: {
        1: '1…Nf6: the most popular reply. It keeps Black flexible.',
        2: 'Nc3 controls d5 and e4.',
        3: 'This transposes to the Reversed Sicilian. See the 1…e5 section.',
      },
    },
    {
      group: 'nf6', name: 'Transposition to Symmetrical · 2…c5',
      moves: 'c4 Nf6 Nc3 c5 Nf3 Nc6 g3 g6 Bg2 Bg7 O-O O-O d4',
      notes: { 3: 'This transposes to the Symmetrical English. See the 1…c5 section.' },
    },
    {
      group: 'nf6', name: 'Mikenas–Carls · 2…e6 3…d5 (Flohr)',
      moves: 'c4 Nf6 Nc3 e6 e4 d5 e5 d4 exf6 dxc3 bxc3 Qxf6 d4 e5 Nf3 exd4 Bg5 Qe6+ Be2',
      notes: {
        3: '2…e6 heads for a Nimzo-Indian or Queen\'s Gambit setup.',
        4: 'The Mikenas–Carls: 3.e4! takes the centre and avoids the Nimzo.',
        6: 'e5 kicks the knight. The game gets sharp right away.',
        8: 'exf6: both sides capture a piece.',
        12: 'd4: White has a strong centre and quick development. Bg5 is coming with tempo on the queen.',
        18: 'Be2 blocks the check. White is well ahead in development and will castle quickly.',
      },
    },
    {
      group: 'nf6', name: 'Mikenas–Carls · 2…e6 3…c5',
      moves: 'c4 Nf6 Nc3 e6 e4 c5 e5 Ng8 Nf3 Nc6 d4 cxd4 Nxd4 Nxe5 Ndb5 a6 Nd6+ Bxd6 Qxd6 f6 Be3 Ne7 Bb6 Nf5 Qc5',
      notes: {
        5: '3…c5 counterattacks the centre.',
        7: 'The knight has to go back to g8, so Black is behind in development.',
        14: 'Ndb5! is aiming for d6. The e5 pawn was a gambit for activity.',
        16: 'Nd6+ wins the dark-squared bishop. Black\'s dark squares become very weak.',
        22: 'Bb6 paralyses Black\'s queen.',
        24: 'Qc5: huge pressure on the dark squares and the uncastled king. White has excellent compensation.',
      },
    },
    {
      group: 'nf6', name: 'Mikenas–Carls · 2…e6 3…Bb4',
      moves: 'c4 Nf6 Nc3 e6 e4 Bb4 e5 Ng8 Qg4 Kf8 d4',
      notes: {
        5: '3…Bb4 is a Nimzo-style pin.',
        6: 'e5 drives the knight back again.',
        8: 'Qg4 attacks g7 and forces an awkward reply.',
        10: 'd4: a big centre, and Black has lost the right to castle. Next: a3 to question the bishop, Nf3, Bd3.',
      },
    },
    {
      group: 'nf6', name: 'Anglo-Grünfeld · 2…d5',
      moves: 'c4 Nf6 Nc3 d5 cxd5 Nxd5 g3 g6 Bg2 Nb6 d3 Bg7 Be3 Nc6 Rc1',
      notes: {
        3: '2…d5: the Anglo-Grünfeld.',
        6: 'g3: the g2 bishop will hit the d5 knight straight away.',
        9: 'The knight retreats to avoid Bxd5 tricks.',
        12: 'Be3 and Rc1: pressure on c5/c7 and the c-file. Typical later moves: Nf3/Nh3, O-O, Na4 to trade the b6 knight.',
      },
    },
    {
      group: 'nf6', name: 'King\'s Indian setup · 2…g6',
      moves: 'c4 Nf6 Nc3 g6 g3 Bg7 Bg2 O-O e4 d6 Nge2 e5 O-O c6 d3',
      notes: {
        3: '2…g6: Black plans a King\'s Indian setup.',
        8: 'e4: the Botvinnik setup. Pawns on c4 and e4 clamp d5.',
        10: 'Nge2 keeps the f-pawn free to advance (f4 is a key plan).',
        14: 'd3: then Rb1, a3, b4 on the queenside, or Be3, Qd2, f4 to play in the centre.',
      },
    },
    {
      group: 'nf6', name: '2…c6',
      moves: 'c4 Nf6 Nc3 c6 e4 d5 e5 d4 exf6 dxc3 bxc3 exf6 d4 Bd6 Bd3 O-O Ne2',
      notes: {
        3: '2…c6 prepares …d5.',
        4: 'e4 again: use the Mikenas-style central grab.',
        12: 'White has the better pawn structure and a strong centre, against Black\'s doubled f-pawns.',
        16: 'Ne2, then O-O with a comfortable position.',
      },
    },

    /* ---------------- Others ---------------- */
    {
      group: 'other', name: '1…e6 · Agincourt 2…d5',
      moves: 'c4 e6 Nc3 d5 d4 Nf6 cxd5 exd5 Bg5 Be7 e3 O-O Bd3 Nbd7 Qc2',
      notes: {
        1: '1…e6 hints at a Queen\'s Gambit Declined.',
        4: 'd4 heads into a QGD where you get the Exchange Variation.',
        6: 'cxd5 exd5: the Carlsbad structure.',
        14: 'Qc2: plans include the minority attack (Rb1, b4-b5) or Nge2 and f3/e4.',
      },
    },
    {
      group: 'other', name: '1…e6 2…Bb4',
      moves: 'c4 e6 Nc3 Bb4 Qb3 Nc6 Nf3 Nf6 a3 Bxc3 Qxc3',
      notes: {
        3: '2…Bb4 pins straight away.',
        4: 'Qb3 attacks the bishop and avoids doubled pawns.',
        10: 'Qxc3: the bishop pair. Continue with g3, Bg2, b4, Bb2.',
      },
    },
    {
      group: 'other', name: '1…c6 · Anglo-Slav',
      moves: 'c4 c6 Nf3 d5 e3 Nf6 Nc3 e6 b3 Nbd7 Bb2 Bd6 Qc2 O-O Be2',
      notes: {
        1: '1…c6 prepares …d5 with Slav ideas.',
        4: 'e3 and b3 make a solid setup that keeps the c4 pawn protected.',
        12: 'Qc2 controls e4. Then O-O, d4 or a quick cxd5 depending on Black\'s setup.',
      },
    },
    {
      group: 'other', name: '1…g6 · Great Snake',
      moves: 'c4 g6 Nc3 Bg7 g3 d6 Bg2 e5 e4 Nc6 Nge2 Nge7 O-O O-O d3',
      notes: {
        1: '1…g6: Black fianchettoes at once.',
        8: 'The Botvinnik setup again: c4 + e4 clamps d5.',
        14: 'Plans: Be3, Qd2, f4 or Rb1 and b4. Avoid opening the centre too early.',
      },
    },
    {
      group: 'other', name: '1…f5 · Anglo-Dutch',
      moves: 'c4 f5 Nc3 Nf6 g3 g6 Bg2 Bg7 d3 O-O e3 d6 Nge2',
      notes: {
        1: '1…f5: the Anglo-Dutch. Black wants control of e4.',
        8: 'd3 and e3 take the sting out of …e4 ideas.',
        12: 'Nge2: then O-O, Rb1 and b4, or prepare e4 to challenge the f5 pawn.',
      },
    },
    {
      group: 'other', name: '1…b6 · English Defence',
      moves: 'c4 b6 Nc3 Bb7 e4 e6 Nf3 Bb4 Bd3',
      notes: {
        1: '1…b6: Black aims at e4 with the bishop.',
        4: 'e4: just take the centre.',
        8: 'Bd3 defends e4. Next: O-O, Qc2, a3 and d4.',
      },
    },
    {
      group: 'other', name: '1…d5 · Anglo-Scandinavian 2…Qxd5',
      moves: 'c4 d5 cxd5 Qxd5 Nc3 Qa5 Nf3 Nf6 g3 c6 Bg2 Bf5 O-O',
      notes: {
        1: '1…d5 gives up the centre early.',
        2: 'cxd5: take the pawn.',
        4: 'Nc3 gains time on the queen.',
        12: 'White is ahead in development. Plans: d4 or d3, Bd2, Qb3 hitting b7.',
      },
    },
    {
      group: 'other', name: '1…d5 2…Nf6 (into the Anglo-Grünfeld)',
      moves: 'c4 d5 cxd5 Nf6 Nc3 Nxd5 g3 g6 Bg2 Nb6 d3 Bg7 Be3 Nc6 Rc1',
      notes: { 3: '2…Nf6 regains the pawn and transposes to the Anglo-Grünfeld. See the 1…Nf6 section.' },
    },
  ],
};
