// Caro-Kann Defence repertoire for Black (1.e4 c6), built around the solid 4…Bf5 Classical,
// 3…Bf5 against the Advance and the Carlsbad structure against the Exchange.
// Sources: Wikibooks "Chess Opening Theory/1. e4/1...c6" pages, Wikipedia "Caro–Kann Defence",
// extended with standard main-line theory and checked with Stockfish 19.
//
// Line format: moves in SAN; notes keyed by ply index (0 = White's 1st move, 1 = Black's reply, ...).

export default {
  id: 'caro-kann',
  name: 'Caro-Kann Defence',
  side: 'black',
  intro: `The Caro-Kann (1.e4 c6 and 2…d5) is one of the most reliable answers to 1.e4. Black supports d5 with the
    c-pawn, so the light-squared bishop can come out to f5 or g4 before …e6 closes it in. You get a solid pawn
    structure, few early tactics and a healthy endgame. The plans are simple: develop, castle, then break with
    …c5 or …e5.`,
  groups: [
    { id: 'classical', name: '3.Nc3 / 3.Nd2 · Classical 4…Bf5', blurb: 'White develops and Black takes on e4. The bishop goes to f5, then g6 and h7, and Black sets up …e6, …Nd7, …Ngf6.' },
    { id: 'advance',   name: '3.e5 · Advance 3…Bf5',            blurb: 'White grabs space. The bishop goes outside the pawn chain to f5, then …e6 and the …c5 break hit the d4 base.' },
    { id: 'exchange',  name: '3.exd5 · Exchange and Panov',    blurb: 'After …cxd5 the centre is symmetrical. Develop with …Nc6, …Nf6, and get the light bishop out to g4 or f5.' },
    { id: 'other',     name: 'Other second moves',              blurb: '2.Nc3 with Nf3 (Two Knights), 2.d3 (King\'s Indian Attack), 2.c4 and 3.f3 (Fantasy).' },
  ],
  lines: [
    /* ---------------- Classical ---------------- */
    {
      group: 'classical', name: 'Classical · 6.h4 main line',
      moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3 Bxd3 Qxd3 e6 Bd2 Ngf6 O-O-O Be7',
      notes: {
        1: '1…c6: the Caro-Kann. It prepares …d5 so that Black can meet e4xd5 by recapturing with the c-pawn.',
        3: '2…d5 challenges the centre at once. This is the move you always play.',
        5: '3…dxe4 gives up the centre for a moment but frees the position and opens a path for the bishop.',
        7: '4…Bf5: the Classical. The bishop develops actively before …e6 shuts it in.',
        8: 'Ng3 kicks the bishop. Do not fear it: the bishop simply drops back.',
        9: '5…Bg6 keeps the bishop on the b1–h7 diagonal.',
        10: 'h4 threatens h5 to trap the bishop.',
        11: '6…h6 makes an escape square on h7 for the bishop. Always answer h4 with …h6.',
        13: '7…Nd7 stops Ne5, which would attack the g6 bishop, and prepares …Ngf6.',
        15: '8…Bh7: the bishop is safe here.',
        17: 'Exchanging bishops removes White\'s best attacking piece.',
        19: '10…e6 opens the f8 bishop. Black\'s pawns sit on light squares and the position is very solid.',
        21: 'Ngf6 completes the knights. Now the king can go short.',
        23: '12…Be7 and …O-O next (or …Qc7 and …O-O-O). Later, break with …c5 to free the position.',
      },
    },
    {
      group: 'classical', name: 'Classical · 6.Nf3 move order',
      moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 Nf3 Nd7 h4 h6 h5 Bh7 Bd3 Bxd3 Qxd3 e6',
      notes: {
        10: '6.Nf3: White develops first and plays h4 a move later.',
        11: '6…Nd7 is the same move as in the main line and stops Ne5.',
        13: 'Same rule as always: answer h4 with …h6.',
        19: 'The position is now identical to the 6.h4 main line. Continue with …Ngf6, …Be7 and …O-O.',
      },
    },
    {
      group: 'classical', name: 'Classical · 7.h5 at once',
      moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 h5 Bh7 Nf3 Nd7 Bd3 Bxd3 Qxd3 e6',
      notes: {
        12: '7.h5 pushes straight away. The bishop still has h7.',
        13: '7…Bh7 and the rest is the main line by transposition.',
        19: 'Back in the main line. Next: …Ngf6, …Be7, …O-O or …Qc7 and …O-O-O.',
      },
    },
    {
      group: 'classical', name: 'Classical · 6.Bc4',
      moves: 'e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 Bc4 e6 N1e2 Nf6 Nf4 Bd6 Nxg6 hxg6',
      notes: {
        10: '6.Bc4 aims at e6 and f7.',
        11: '6…e6 blunts the c4 bishop and opens the way for the f8 bishop.',
        15: '8…Bd6 develops and challenges the f4 knight.',
        17: 'Recapture towards the centre with the h-pawn: the open h-file can help your rook later.',
      },
    },
    {
      group: 'classical', name: '3.Nd2 · same plan',
      moves: 'e4 c6 d4 d5 Nd2 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7 h5 Bh7 Bd3 Bxd3 Qxd3 e6',
      notes: {
        4: '3.Nd2 defends e4 like 3.Nc3 does, but keeps the c-pawn free. It changes nothing for you.',
        5: '3…dxe4 and 4…Bf5, exactly as against 3.Nc3.',
        7: 'After 4.Nxe4 the position is the same as in the 3.Nc3 lines.',
        19: 'The 6.h4 main line again. Continue with …Ngf6, …Be7 and castle.',
      },
    },

    /* ---------------- Advance ---------------- */
    {
      group: 'advance', name: 'Advance · Short System 4.Nf3 5.Be2',
      moves: 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 O-O Nc6 c3 cxd4 cxd4 Nge7',
      notes: {
        4: '3.e5: the Advance. White takes space and keeps your knight off f6.',
        5: '3…Bf5: the bishop gets outside the pawn chain before …e6.',
        7: '4…e6 opens the f8 bishop and supports d5.',
        9: '5…c5: the key break. Black attacks the base of White\'s pawn chain on d4.',
        11: 'Nc6 adds pressure on d4.',
        13: 'Take on d4 to open the c-file for your rook.',
        15: '8…Nge7 heads for f5, piling up on d4 together with the c6 knight. Then …Nf5, …Be7 and …O-O.',
      },
    },
    {
      group: 'advance', name: 'Advance · Short System 6.Be3',
      moves: 'e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 c5 Be3 cxd4 Nxd4 Ne7',
      notes: {
        10: '6.Be3 defends d4 with a piece.',
        11: '6…cxd4 releases the tension and gets the c-file.',
        13: '7…Ne7, then …Nbc6 or …Nec6. White\'s e5 pawn can become a target.',
      },
    },
    {
      group: 'advance', name: 'Advance · 4.Nc3 e6 5.g4 (Bayonet)',
      moves: 'e4 c6 d4 d5 e5 Bf5 Nc3 e6 g4 Bg6 Nge2 c5 h4 h5 Nf4 Bh7 Nxh5 cxd4 Qxd4 Nc6',
      notes: {
        6: '4.Nc3 and 5.g4 is the sharpest try: White chases the bishop with pawns.',
        9: '5…Bg6: the bishop stays on its diagonal.',
        11: '6…c5 hits the centre: the best answer to a wing attack is play in the centre.',
        13: '7…h5 stops h5 trapping the bishop.',
        15: '8…Bh7 keeps the bishop safe.',
        17: '9…cxd4 opens lines while White\'s pieces are on the edge.',
        19: '10…Nc6 develops with tempo on the queen. Black gets active play for the pawn structure.',
      },
    },
    {
      group: 'advance', name: 'Advance · 4.h4 h5',
      moves: 'e4 c6 d4 d5 e5 Bf5 h4 h5 c4 e6 Nc3 Ne7',
      notes: {
        6: '4.h4 threatens g4 and h5 to trap the bishop.',
        7: '4…h5 stops the h-pawn. The g5 square is weak, but the bishop is safe.',
        9: '5…e6, and against c4 the plan is …Ne7–f5 or …Nd7 and …dxc4.',
        11: '6…Ne7 heads for f5, a great square now that White cannot play g4 easily.',
      },
    },
    {
      group: 'advance', name: 'Advance · 4.Bd3',
      moves: 'e4 c6 d4 d5 e5 Bf5 Bd3 Bxd3 Qxd3 e6 Nf3 c5 c3 Nc6',
      notes: {
        6: '4.Bd3 offers to trade bishops.',
        7: 'Take it: the light-squared bishops come off and your remaining pieces fit well with pawns on light squares.',
        9: '5…e6 and Black is very comfortable.',
        11: '6…c5: the standard break against the d4 base.',
        13: '7…Nc6 adds pressure on d4. Next …Qb6, …Nge7 and …Nf5.',
      },
    },
    {
      group: 'advance', name: 'Advance · 4.c4',
      moves: 'e4 c6 d4 d5 e5 Bf5 c4 e6 Nc3 Ne7',
      notes: {
        6: '4.c4 hits d5 from the side.',
        7: '4…e6 keeps d5 solid.',
        9: '5…Ne7 heads for c6 or f5. Later …dxc4 and …Nd5 can win the d5 square.',
      },
    },

    /* ---------------- Exchange / Panov ---------------- */
    {
      group: 'exchange', name: 'Exchange · 4.Bd3 (Carlsbad)',
      moves: 'e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6 Bf4 Bg4 Qb3 Qd7 Nd2 e6 Ngf3 Bxf3 Nxf3 Bd6 Bxd6 Qxd6 O-O O-O',
      notes: {
        4: '3.exd5: the Exchange.',
        5: '3…cxd5 keeps a pawn in the centre. The structure is symmetrical.',
        7: '4…Nc6 hits d4.',
        9: '5…Nf6 develops and guards h7.',
        11: '6…Bg4: get the light bishop out before …e6.',
        13: '7…Qd7 defends b7. Do not worry about the queen: it can go to d6 later.',
        15: '8…e6 opens the f8 bishop.',
        17: 'Trade the bishop for the knight that could come to e5.',
        19: '10…Bd6 offers to trade the dark bishops.',
        23: 'Castle. Black plans the minority attack in reverse: …Rab8, …b5–b4 against White\'s queenside.',
      },
    },
    {
      group: 'exchange', name: 'Panov · 5.Nc3 e6 6.Nf3 Bb4',
      moves: 'e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3 e6 Nf3 Bb4 cxd5 Nxd5 Bd2 Nc6 Bd3 Be7 O-O O-O',
      notes: {
        6: '4.c4: the Panov Attack. White accepts an isolated d-pawn for active pieces.',
        7: '4…Nf6 develops and hits d5.',
        9: '5…e6 keeps the d5 pawn protected.',
        11: '6…Bb4: a Nimzo-Indian-style pin on c3.',
        13: 'Recapture with the knight to blockade d5.',
        15: '8…Nc6 hits d4.',
        19: 'Castle. The plan: blockade d5, trade pieces, and attack the isolated d4 pawn in the endgame.',
      },
    },
    {
      group: 'exchange', name: 'Panov · 6.Bg5',
      moves: 'e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3 e6 Bg5 Be7 Nf3 O-O',
      notes: {
        10: '6.Bg5 pins the knight.',
        11: '6…Be7 breaks the pin.',
        13: 'Castle, then …Nc6 and …dxc4 or …b6 and …Bb7.',
      },
    },

    /* ---------------- Other ---------------- */
    {
      group: 'other', name: 'Two Knights · 2.Nc3 3.Nf3',
      moves: 'e4 c6 Nc3 d5 Nf3 Bg4 h3 Bxf3 Qxf3 e6 d4 Nf6 Bd3 dxe4 Nxe4 Qxd4',
      notes: {
        2: '2.Nc3: after 3.d4 it is the Classical. 3.Nf3 is the Two Knights.',
        5: '3…Bg4 pins the knight.',
        7: 'Take the knight. White gets the bishop pair, but you get a solid position.',
        9: '5…e6 opens the f8 bishop.',
        11: '6…Nf6 develops.',
        13: 'Take on e4 to free your game.',
        15: '8…Qxd4 grabs the pawn. Develop fast with …Nbd7 and …Be7 afterwards.',
      },
    },
    {
      group: 'other', name: 'King\'s Indian Attack · 2.d3',
      moves: 'e4 c6 d3 d5 Nd2 e5 Ngf3 Bd6 g3 Nf6 Bg2 O-O O-O Re8',
      notes: {
        2: '2.d3: White plans a slow King\'s Indian setup.',
        5: '3…e5 takes the centre while White is passive.',
        7: '4…Bd6 supports e5.',
        9: 'Nf6 develops and prepares castling.',
        13: '7…Re8 protects e5. Then …Nbd7, …a5 and queenside space.',
      },
    },
    {
      group: 'other', name: '2.c4 · Accelerated Panov',
      moves: 'e4 c6 c4 d5 exd5 cxd5 cxd5 Nf6 Nc3 Nxd5 Nf3 Nc6 Bb5 e6',
      notes: {
        2: '2.c4 hits d5 before you play it.',
        3: 'Still 2…d5. If White plays d4 at any point it becomes the Panov.',
        7: '4…Nf6 regains the pawn on d5.',
        11: '6…Nc6 develops and controls e5 and d4.',
        13: '7…e6 opens the bishop. Then …Be7 and …O-O.',
      },
    },
    {
      group: 'other', name: 'Fantasy · 3.f3',
      moves: 'e4 c6 d4 d5 f3 e6 Nc3 Bb4 Bf4 Ne7',
      notes: {
        4: '3.f3: the Fantasy Variation. White props up e4.',
        5: '3…e6 keeps it simple: the pawn on f3 takes the knight\'s best square from White.',
        7: '4…Bb4 pins the knight and adds pressure on e4.',
        9: '5…Ne7 develops; next …O-O, …c5 or …Nd7 hitting the centre.',
      },
    },
  ],
};
