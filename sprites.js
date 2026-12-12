// Pixel-art sprites. Each sprite is a list of rows; each character is a palette key.
// "." is transparent. A dark outline is added automatically around every sprite.
'use strict';

const PAL = {
  k: '#1a1c2c', p: '#5d275d', r: '#b13e53', o: '#ef7d57', y: '#ffcd75',
  l: '#a7f070', e: '#38b764', t: '#257179', d: '#29366f', b: '#3b5dc9',
  c: '#41a6f6', n: '#73eff7', w: '#f4f4f4', g: '#94b0c2', G: '#566c86',
  D: '#333c57', s: '#f2c7a5', m: '#8b5a3c', R: '#e43b44',
};

const SPRITES = {
  eiffel: [
    '....m....',
    '....m....',
    '...mmm...',
    '...mom...',
    '...mom...',
    '..mmmmm..',
    '..mo.om..',
    '..mmmmm..',
    '.mo...om.',
    '.mo...om.',
    'mo.....om',
    'mm.....mm',
  ],
  bigben: [
    '...y...',
    '..yyy..',
    '..ymy..',
    '.yyyyy.',
    '.ywwwy.',
    '.wwkww.',
    '.ywwwy.',
    '.yyyyy.',
    '.ymymy.',
    '.yyyyy.',
    '.ymymy.',
    '.yyyyy.',
    '.ymymy.',
    'yyyyyyy',
  ],
  liberty: [
    '.yy....',
    '.oy....',
    '..n....',
    '..nn.n.',
    '..nnnnn',
    '...nnn.',
    '..nnnn.',
    '..nnnn.',
    '..nnn..',
    '.nnnnn.',
    '.ggggg.',
    '.gGgGg.',
    'ggggggg',
  ],
  pyramids: [
    '....y.......',
    '...yyo......',
    '..yyyoo..y..',
    '.yyyyooo.yo.',
    'yyyyyoooyyoo',
  ],
  opera: [
    '.....w.......',
    '....ww..w....',
    '...www.ww..w.',
    '..wwwwwwww.ww',
    '.wwwwwwwwwwww',
    'GGGGGGGGGGGGG',
  ],
  snowpeak: [
    '.....ww.....',
    '....wwww....',
    '...wwwgGG...',
    '..GwGGGGGG..',
    '.GGGGGGDGGG.',
    'GGGDGGGGGGDG',
  ],
  flatpeak: [
    '...wwwwww...',
    '..wwGwwGww..',
    '.GGGGGGGGGG.',
    'GGGDGGGGGGDG',
  ],
  tablemtn: [
    '..wwwwwwwww.',
    '.GGGGGGGGGGG',
    'GGGDGGGGGDGG',
  ],
  greenpeak: [
    '....e.......',
    '...eee......',
    '..eeeee.e...',
    '..eggge.ee..',
    '.eeeeeeeeee.',
    'eeteeeeeetee',
  ],
  rockies: [
    '...w.....w..',
    '..wGG...wGG.',
    '.GGGGG.GGGGG',
    'GGDGGGGGGDGG',
  ],
  greatwall: [
    'g.g.........',
    'ggg....g.g..',
    'ggggggggg.g.',
    'gGgggGgggggg',
  ],
  taj: [
    '.....w.....',
    '....www....',
    '...wwwww...',
    'w..wwwww..w',
    'w.wwwwwww.w',
    'wwwwwwwwwww',
    'wwwkwwwkwww',
    'wwwkwwwkwww',
  ],
  capitol: [
    '.....w.....',
    '....www....',
    '...wwwww...',
    '...wgwgw...',
    '.wwwwwwwww.',
    '.wgwgwgwgw.',
    'wwwwwwwwwww',
  ],
  basil: [
    '..r.....b..',
    '.rrr...bbb.',
    '.rwr.y.bnb.',
    '..r.yyy.b..',
    '.oo.ryr.ll.',
    '.oooyyyolll',
    'rrrrrrrrrrr',
    'rwrwrwrwrwr',
  ],
  colosseum: [
    '.yyyyyyyyy.',
    'yykykykykyy',
    'yyyyyyyyyyy',
    'ykykykykyky',
    'yyyyyyyyyyy',
  ],
  christ: [
    '.....w.....',
    '.....w.....',
    'wwwwwwwwwww',
    '....www....',
    '....www....',
    '....www....',
    '...eeeee...',
    '..eeeeeee..',
    '.eeeteeeee.',
  ],
  needle: [
    '.....g.....',
    '.....g.....',
    '..ggggggg..',
    '.wwwwwwwww.',
    '..ggggggg..',
    '....g.g....',
    '....g.g....',
    '....g.g....',
    '...g...g...',
    '...g...g...',
    '..g.....g..',
  ],
  goldengate: [
    '.R.......R.',
    'RRR.....RRR',
    '.RR.....RR.',
    '.R.R...R.R.',
    '.R..R.R..R.',
    '.R...R...R.',
    'RRRRRRRRRRR',
    '.R.......R.',
  ],
  tower: [
    '..g..',
    '..g..',
    '..g..',
    '..g..',
    '.ggg.',
    'ggrgg',
    '.ggg.',
    '..g..',
    '..g..',
    '..g..',
    '..g..',
    '.ggg.',
    'ggggg',
  ],
  burj: [
    '...g...',
    '...g...',
    '...g...',
    '..gg...',
    '..ggn..',
    '..ggg..',
    '.gggn..',
    '.ggggg.',
    '.ggggn.',
    'gggggg.',
    'ggggggg',
  ],
  windmill: [
    'w.....w',
    '.w...w.',
    '..wow..',
    '...o...',
    '..wow..',
    '.wmmmw.',
    'w.mmm.w',
    '..mkm..',
    '..mkm..',
  ],
  gate: [
    '.....e.....',
    '.ggggggggg.',
    'ggggggggggg',
    '.g.g.g.g.g.',
    '.g.g.g.g.g.',
    '.g.g.g.g.g.',
    'ggggggggggg',
  ],
  hollywood: [
    'w.w.www.w...w...w.w',
    'www.w.w.w...w....w.',
    'w.w.www.www.www..w.',
  ],
  sunpyramid: [
    '....oooo....',
    '...mmmmmm...',
    '..oooooooo..',
    '.mmmmmmmmmm.',
    'oooooooooooo',
  ],
  canyon: [
    '...oooo.....',
    '..oooooo..oo',
    '.oommmmoooom',
    'oommmmmmmmmm',
  ],
  wheel: [
    '..ggg..',
    '.g.g.g.',
    'g..g..g',
    'gggwggg',
    'g..g..g',
    '.g.g.g.',
    '..ggg..',
    '..G.G..',
    '.G...G.',
  ],
};

// Which sprite each landmark name uses.
const LANDMARK_SPRITE = {
  'Sky Tower': 'tower', 'Opera House': 'opera', 'Mt. Fuji': 'snowpeak',
  'Great Wall': 'greatwall', 'Mt. Everest': 'snowpeak', 'Taj Mahal': 'taj',
  'Burj Khalifa': 'burj', "St. Basil's": 'basil', 'Kilimanjaro': 'flatpeak',
  'Pyramids': 'pyramids', 'Table Mountain': 'tablemtn', 'Brandenburg Gate': 'gate',
  'Windmills': 'windmill', 'Eiffel Tower': 'eiffel', 'Colosseum': 'colosseum',
  'Big Ben': 'bigben', 'Christ the Redeemer': 'christ', 'Statue of Liberty': 'liberty',
  'Capitol': 'capitol', 'CN Tower': 'tower', 'Machu Picchu': 'greenpeak',
  'Pyramid of the Sun': 'sunpyramid', 'Rocky Mountains': 'rockies',
  'Grand Canyon': 'canyon', 'Space Needle': 'needle', 'Golden Gate': 'goldengate',
  'Hollywood Sign': 'hollywood',
};

// Santa's sleigh and reindeer, facing left (west, the way he travels).
const SANTA_FRAMES = [
  [
    '........................................rrrrr.ww',
    '.......................................rrrrrrrww',
    '......................................wwwwwwwww..lnn',
    '......................................ssksssks..llnbb',
    '......................................ssssRsss...yybb',
    '.....................................wwwwwwwwww...mm',
    'y..y.y.........y..y.y.................wwwwwwww...mmmm',
    '.yy.yy..........yy.yy...............rrrwwwwwwrr.mmmmmm',
    '..yyy............yyy...............ssrrrrwwrrrrmmmmmmmm',
    '..mmm............mmm..........yyy...rrrkkkykkkrmmmmmmmm',
    '.mkmm...........mkmm..........yRy....rrrrrrrrrrmmmmmmmm',
    'Rmmmm..........Rmmmm..........y.yRRRRRRRRRRRRRRRRRRRRRRR',
    '...mmm............mmm..........yRRRRRRRRRRRRRRRRRRRRRRRRy',
    '...mmmmmmmmw......mmmmmmmmw....yRyyyyyyyyyyyyyyyyyyyRRRRy',
    '...ommmmmmm.yyyy..ommmmmmm.yyyy.yRRRRRRRRRRRRRRRRRRRRRRy',
    '...m.m..m.m......m...m.m..m......RRRRRRRRRRRRRRRRRRRRRy',
    '...m.m..m.m.....m.....m...m.....y..y...........y..y',
    '..............................yyyyyyyyyyyyyyyyyyyyyyyy',
  ],
  [
    '........................................rrrrr.ww',
    '.......................................rrrrrrrww',
    '......................................wwwwwwwww..lnn',
    '......................................ssksssks..llnbb',
    '......................................ssssRsss...yybb',
    '.....................................wwwwwwwwww...mm',
    'y..y.y.........y..y.y.................wwwwwwww...mmmm',
    '.yy.yy..........yy.yy...............rrrwwwwwwrr.mmmmmm',
    '..yyy............yyy...............ssrrrrwwrrrrmmmmmmmm',
    '..mmm............mmm..........yyy...rrrkkkykkkrmmmmmmmm',
    '.mkmm...........mkmm..........yRy....rrrrrrrrrrmmmmmmmm',
    'Rmmmm..........Rmmmm..........y.yRRRRRRRRRRRRRRRRRRRRRRR',
    '...mmm............mmm..........yRRRRRRRRRRRRRRRRRRRRRRRRy',
    '...mmmmmmmmw......mmmmmmmmw....yRyyyyyyyyyyyyyyyyyyyRRRRy',
    '...ommmmmmm.yyyy..ommmmmmm.yyyy.yRRRRRRRRRRRRRRRRRRRRRRy',
    '..m...m.m..m......m.m..m.m.......RRRRRRRRRRRRRRRRRRRRRy',
    '.m.....m...m......m.m..m.m......y..y...........y..y',
    '..............................yyyyyyyyyyyyyyyyyyyyyyyy',
  ],
];

const HOUSE = [
  '.......kk.',
  '....r..kk.',
  '...rrr.kk.',
  '..rrrrrkk.',
  '.rrrrrrrr.',
  'rrrrrrrrrr',
  '.wwwwwwww.',
  '.wbbwwbbw.',
  '.wbbwwbbw.',
  '.wwwmywww.',
  '.wwwmmwww.',
];

const PRESENT = [
  '.y.y.',
  '..y..',
  'RRyRR',
  'RRyRR',
  'RRyRR',
];

const CITY_DOT = [
  'ww',
  'ww',
];

const POLE = [
  '.yyy.',
  'yyyyy',
  '.yyy.',
  '..r..',
  '..w..',
  '..r..',
  '..w..',
  '..r..',
  '..w..',
  'wwwww',
];

// Turn a sprite into a small canvas with a 1-pixel dark outline.
function buildSprite(rows, flip) {
  const h = rows.length, w = Math.max(...rows.map(r => r.length));
  const cv = document.createElement('canvas');
  cv.width = w + 2; cv.height = h + 2;
  const c = cv.getContext('2d');
  const at = (x, y) => (y >= 0 && y < h && x >= 0 && x < w && rows[y][x] && rows[y][x] !== '.');
  const px = (x, y) => (flip ? w - 1 - x : x);
  c.fillStyle = PAL.k;
  for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
    if (at(x, y)) continue;
    if (at(x - 1, y) || at(x + 1, y) || at(x, y - 1) || at(x, y + 1)) c.fillRect(px(x) + 1, y + 1, 1, 1);
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!at(x, y)) continue;
    c.fillStyle = PAL[rows[y][x]] || '#ff00ff';
    c.fillRect(px(x) + 1, y + 1, 1, 1);
  }
  return cv;
}

// Santa's workshop at the North Pole
const WORKSHOP = [
  '..............G.G.......',
  '...............G........',
  '.............kk.........',
  '.....wwwwwwwwkkwww......',
  '...wwwwwwwwwwwwwwwww....',
  '.wwwwwwwwwwwwwwwwwwwww..',
  'wwrrrrrrrrrrrrrrrrrrrww.',
  '..rrrrrrrrrrrrrrrrrrr...',
  '..ryyyrrrrryyyrrrryyyr..',
  '..ryoyrrrrryoyrrrryoyr..',
  '..rrrrrrrrrrrrrrrrrrrr..',
  '..rrrrrrrmmmmrrrrrrrrr..',
  '..rrrrrrrmmmmrrrrrrrrr..',
  '..rrrrrrrmmymrrrrrrrrr..',
  'wwwwwwwwwwwwwwwwwwwwwwww',
];
const ELF = [
  [
    '..l..',
    '.ee..',
    'eeee.',
    '.ss..',
    'eeee.',
    '.ee..',
    '.r.r.',
  ],
  [
    '..l..',
    '.ee..',
    'eeee.',
    '.ss..',
    'eeee.',
    '.ee..',
    'r...r',
  ],
];
const SANTA_COL = 43; // where Santa sits in the sleigh sprite (outlined canvas column)
