import { get, hall, hz } from './inst.js';
// BGM の楽譜と演奏。楽器の音は inst.js。すべてこのゲームのためのオリジナル曲で、その場で合成する（音声ファイルなし）
// 旋律は「音の番号.長さ（8分音符の数）」。1＝ド 8＝高いド、# は半音上げ、r は休み。「|」で1小節
// 和音はハ長調で書き、key で移調する。1小節に2つ書くと半分ずつ
const S = (ch, mel, o) => ({ ch: ch.split('|').map(b => b.trim().split(' ')), mel, ...o });

const DEP_A = S('C|Am|F|G|C|Am|Dm G|C', '3.1 3.1 5.1 8.2 7.1 5.2|6.1 6.1 8.1 10.2 9.1 8.2|6.1 8.1 8.1 11.2 10.1 8.2|9.2 7.1 9.1 5.4|3.1 3.1 5.1 8.2 7.1 5.2|6.1 6.1 8.1 10.2 12.1 10.2|11.1 10.1 9.2 7.1 8.1 9.2|8.3 5.1 8.2 r.2');
const DEP_B = S('F|G|Em|Am|F|G|Dm|G', '8.3 9.1 8.2 6.2|7.3 8.1 7.2 5.2|7.1 8.1 9.2 7.2 5.2|6.6 r.2|8.3 9.1 10.2 8.2|9.3 10.1 11.2 9.2|11.2 11.1 10.1 9.2 8.2|9.2 9.1 9.1 9.1 10.1 11.1 12.1');
const DEP_C = S('C|G|Am|Em|F|C|Dm G|C', '12.3 10.1 8.2 10.2|11.3 9.1 7.2 9.2|10.1 10.1 8.1 6.2 8.1 10.2|9.3 7.1 5.4|6.1 8.1 11.2 10.1 9.1 8.2|10.2 8.1 10.1 12.4|11.1 11.1 9.2 7.1 9.1 11.2|8.2 8.1 8.1 8.2 r.2');
const SPR_A = S('C|C|F|G|Em|Am|Dm G|C', '5.1 8.2 5.1 10.2 8.2|9.1 8.1 7.1 8.1 5.4|6.1 8.2 6.1 11.2 10.2|9.1 10.1 9.1 8.1 7.4|7.1 8.1 9.2 7.2 5.2|8.1 9.1 10.2 8.2 6.2|6.1 8.1 9.2 9.1 8.1 7.2|8.6 r.2');
const SPR_B = S('F|C|G|C|F|C|D7|G', '11.3 10.1 9.2 8.2|10.3 9.1 8.2 5.2|7.1 8.1 9.1 7.1 9.2 11.2|10.4 8.2 r.2|11.1 11.1 r.1 11.1 10.2 8.2|10.1 10.1 r.1 10.1 9.2 8.2|6.1 8.1 9.2 10.2 9.2|9.4 7.1 8.1 9.2');
const SUM_A = S('C|C|F|G|C|F|G|C', '1.1 3.1 4.1 5.2 4.1 5.2|7.1 8.1 7.1 5.2 4.1 3.2|4.1 5.1 4.1 8.2 7.1 8.2|7.1 5.1 7.1 5.1 4.1 5.3|8.1 8.1 7.1 8.2 10.1 8.2|11.2 10.1 11.1 8.4|7.1 8.1 7.1 5.1 4.1 3.1 4.1 5.1|8.1 8.1 r.1 8.1 8.2 r.2');
const SUM_B = S('F|C|G|C|F|C|G|C', '8.1 11.1 r.1 11.1 10.1 11.1 8.2|8.1 10.1 r.1 10.1 8.1 10.1 12.2|11.1 12.1 11.1 9.1 7.2 5.2|8.3 7.1 8.2 r.2|11.1 11.1 12.1 11.2 10.1 8.2|10.1 10.1 11.1 12.2 10.1 8.2|11.1 10.1 11.1 7.2 8.1 9.2|8.1 8.1 r.1 8.1 8.2 r.2');
const AUT_A = S('Am|Dm|G|C|F|Dm|E7|Am', '10.2 10.1 9.1 8.1 9.1 10.2|11.2 11.1 10.1 9.4|9.2 9.1 8.1 7.1 8.1 9.2|10.2 10.1 9.1 8.4|8.2 8.1 7.1 6.1 7.1 8.2|9.1 8.1 9.1 10.1 11.4|10.2 9.1 8.1 7.2 5#.2|6.6 r.2');
const AUT_B = S('C|G|Am|Em|F|C|Dm|E7', '8.1 10.1 12.2 12.1 10.1 12.2|11.1 9.1 7.2 9.4|8.1 10.1 13.2 12.1 10.1 8.2|12.3 10.1 7.4|8.1 11.1 11.2 10.1 9.1 8.2|10.2 12.1 10.1 8.4|9.1 11.1 13.2 11.1 9.1 11.2|10.2 7.1 10.1 12#.4');
const WIN_A = S('C|G|Am|F|C|F|Dm G|C', '8.1 7.1 8.1 10.2 8.1 5.2|7.1 6.1 7.1 9.2 7.1 5.2|6.1 5.1 6.1 8.2 10.1 8.2|11.2 10.1 8.1 6.4|8.1 7.1 8.1 10.2 12.1 10.2|11.1 10.1 8.1 6.2 8.1 11.2|9.1 10.1 11.2 9.1 8.1 7.2|8.6 r.2');
const WIN_B = S('Am|Em|F|C|Dm|Am|F|G', '10.3 9.1 8.2 10.2|9.3 8.1 7.4|8.3 7.1 6.2 8.2|8.2 7.1 6.1 5.4|6.1 8.1 9.2 11.2 9.2|10.1 8.1 6.2 8.4|8.1 9.1 8.1 6.2 8.1 11.2|9.1 9.1 r.1 9.1 9.1 10.1 11.1 12.1');
const STO_A = S('Am|Am|F|G|Am|Am|F|E7', '6.1 6.1 10.1 6.1 9.1 8.1 7.1 8.1|6.1 6.1 10.1 6.1 12.2 10.2|8.1 8.1 11.1 8.1 10.1 9.1 8.1 9.1|7.1 7.1 11.1 9.1 12.2 11.2|6.1 6.1 10.1 6.1 9.1 8.1 7.1 8.1|6.1 6.1 10.1 6.1 12.2 10.2|8.1 8.1 11.1 8.1 13.2 11.2|11.1 10.1 9.1 8.1 7.2 5#.2');
const STO_B = S('Dm|Am|E7|Am|Dm|Am|F|E7', '13.3 12.1 11.2 9.2|10.3 9.1 8.2 10.2|7.1 8.1 9.1 10.1 12#.2 10.2|13.4 10.2 r.2|13.3 12.1 11.2 13.2|10.1 11.1 10.1 9.1 8.2 10.2|8.1 11.1 10.1 11.1 13.2 11.2|12#.2 10.2 7.1 10.1 12#.2');
const FES_A = S('C|C|G|C|F|C|G|C', '5.1 6.1 8.2 8.1 9.1 8.2|10.2 9.1 8.1 6.1 8.1 5.2|9.2 9.1 10.1 9.1 8.1 5.2|8.1 9.1 10.1 8.1 10.4|13.2 12.1 13.1 15.2 13.2|12.1 13.1 12.1 10.1 8.2 10.2|9.1 10.1 9.1 8.1 6.1 5.1 6.1 9.1|8.1 8.1 r.1 8.1 8.2 r.2');
const FES_B = S('C|C|Am|Am|F|C|G|C', '12.1 12.1 r.2 r.1 10.1 12.2|13.1 12.1 10.2 r.4|13.1 13.1 r.2 r.1 12.1 13.2|15.1 13.1 12.1 13.1 r.4|13.1 12.1 13.1 15.1 13.4|10.1 12.1 10.1 9.1 8.2 10.2|9.1 10.1 12.1 10.1 9.1 8.1 9.1 6.1|8.1 8.1 r.1 8.1 8.2 r.2');
const CUP_A = S('C|F|G|C|Am|F|Dm G|C', '8.1 8.1 8.1 10.2 8.1 10.2|11.1 11.1 11.1 13.2 11.1 10.2|9.1 9.1 9.1 12.2 11.1 9.2|10.3 8.1 5.4|8.1 8.1 8.1 10.2 8.1 13.2|11.3 10.1 8.4|9.1 10.1 11.2 12.1 11.1 9.2|8.2 8.1 8.1 8.2 r.2');

const LUCK = S('C|C|F|G|C|Am|Dm G|C', '5.1 8.1 10.1 12.3 10.1 12.1|13.1 12.1 10.1 8.3 5.2|6.1 8.1 11.1 13.3 11.1 13.1|14.1 13.1 11.1 9.3 r.2|12.1 12.1 r.1 12.1 10.1 12.1 15.2|13.1 13.1 r.1 13.1 12.1 10.1 8.2|9.1 11.1 13.2 14.1 13.1 11.1 9.1|8.1 8.1 r.1 8.1 8.2 r.2');
const OOPS = S('Am|E7|Am|E7|Dm|Am|E7|Am', '10.1 9#.1 10.1 8.1 6.2 r.2|5#.1 7.1 9.1 7.1 5#.2 r.2|6.1 8.1 10.1 9#.1 10.2 13.2|12#.1 r.1 11.1 r.1 10.1 r.1 9.1 r.1|11.1 10.1 9.1 11.1 13.2 11.2|10.1 9.1 8.1 10.1 6.2 r.2|7.1 5#.1 7.1 9.1 10.1 9.1 7.1 5#.1|6.1 r.1 6.1 r.1 6.2 r.2');
const BOOM_A = S('F|G|Em|Am|Dm|G|C|C', '8.2 10.1 11.3 10.1 11.1|12.2 11.1 9.3 7.2|7.1 9.1 10.2 12.2 10.2|13.3 12.1 10.2 8.2|9.1 11.1 13.2 11.1 9.1 11.2|9.1 11.1 14.2 13.1 11.1 9.2|12.3 10.1 8.2 10.2|8.1 8.1 r.1 8.1 8.2 5.2');
const BOOM_B = S('C|Am|F|G|C|Am|Dm G|C', '12.1 r.1 12.1 10.1 12.2 15.2|13.1 r.1 13.1 12.1 10.2 8.2|11.1 r.1 11.1 10.1 11.2 13.2|14.3 13.1 11.2 9.2|15.2 14.1 15.1 12.2 10.2|13.1 12.1 13.1 15.1 13.2 10.2|11.1 13.1 11.2 9.1 11.1 14.2|15.1 15.1 r.1 15.1 15.2 r.2');
const SLUMP_A = S('Am|Dm|G|C|F|Dm|E7|Am', '6.2 8.1 10.3 9.1 8.1|9.4 r.2 11.2|9.2 7.1 9.3 7.1 5.1|8.4 r.2 10.2|8.2 6.1 8.3 10.1 8.1|11.2 9.1 6.3 r.2|7.2 9.2 10.2 9.1 7.1|6.6 r.2');
const SLUMP_B = S('Dm|Am|E7|Am|Dm|Am|E7|Am', '13.3 11.1 9.2 11.2|10.3 8.1 6.2 10.2|12#.3 11.1 10.2 7.2|10.4 8.2 6.2|11.1 10.1 9.2 6.2 9.2|8.1 7.1 6.2 10.4|10.2 9.2 7.2 5#.2|6.6 r.2');
const GATE = S('Am|Am|Dm|E7|Am|Am|Dm E7|Am', '6.1 r.1 8.1 r.1 7.1 r.1 8.1 r.1|6.1 r.1 10.1 r.1 9#.1 10.1 r.2|9.1 r.1 11.1 r.1 10.1 r.1 11.1 r.1|7.1 r.1 12#.1 r.1 11.1 10.1 r.2|13.1 r.1 12.1 r.1 10.1 r.1 8.1 r.1|9.1 8.1 7.1 8.1 6.2 r.2|9.1 11.1 13.1 11.1 12#.1 11.1 10.1 7.1|6.1 r.1 6.1 r.1 6.2 r.2');
const KOR_A = S('Am|Am|Dm|Am|C|G|Em|Am', '10.2 10.1 12.1 13.2 12.2|10.1 12.1 10.1 9.1 8.2 6.2|9.2 9.1 10.1 13.2 10.2|8.1 9.1 8.1 6.1 10.4|12.2 12.1 13.1 15.2 13.2|12.1 13.1 12.1 10.1 9.4|10.2 12.1 10.1 9.1 8.1 9.2|6.1 6.1 r.1 6.1 6.2 r.2');
const KOR_B = S('F|C|G|Am|F|C|Em|Am', '13.3 15.1 13.2 12.2|12.3 13.1 12.2 10.2|9.1 10.1 12.2 13.1 12.1 9.2|10.3 9.1 10.4|13.1 13.1 15.2 16.1 15.1 13.2|12.1 12.1 13.2 15.1 13.1 12.2|10.1 12.1 10.1 9.1 7.2 9.2|6.1 6.1 r.1 6.1 6.2 r.2');
const NKO_A = S('Am|Dm|G|C|F|Dm|E7|Am', '6.3 6.1 10.2 10.2|11.3 10.1 9.4|9.3 9.1 12.2 11.2|10.6 r.2|13.3 12.1 11.2 10.2|11.3 10.1 9.2 6.2|7.2 10.2 12#.2 10.2|13.6 r.2');
const NKO_B = S('C|G|Am|Em|F|C|E7|Am', '12.3 12.1 15.2 12.2|14.3 13.1 12.2 9.2|13.3 13.1 15.2 13.2|12.6 r.2|13.2 11.1 13.1 15.2 13.2|12.2 10.1 12.1 15.4|14.2 12#.1 14.1 16.2 14.2|13.1 13.1 r.1 13.1 13.2 r.2');
const TAI_A = S('C|Am|F|C|C|Am|Dm G|C', '10.1 12.1 13.1 12.1 10.2 8.2|9.1 10.1 9.1 8.1 6.2 8.2|6.1 8.1 9.1 10.1 13.2 10.2|12.4 10.1 9.1 8.2|10.1 12.1 13.1 15.1 13.2 12.2|13.1 12.1 10.1 12.1 8.2 10.2|9.1 10.1 13.2 12.1 10.1 9.2|8.1 8.1 r.1 8.1 8.2 r.2');
const TAI_B = S('F|C|Dm|Am|F|C|G|C', '15.2 13.1 15.1 13.2 10.2|12.2 10.1 12.1 13.2 12.2|13.1 r.1 13.1 12.1 13.2 9.2|10.1 r.1 10.1 9.1 10.2 8.2|8.1 9.1 10.1 12.1 13.2 15.2|12.1 13.1 12.1 10.1 12.4|9.1 9.1 10.1 12.1 13.1 12.1 9.2|8.1 8.1 r.1 8.1 8.2 r.2');
const TOWN_A = S('C|F|C|G|C|F|G|C', '8.1 8.1 9.1 10.1 12.2 10.2|13.1 12.1 10.1 12.1 13.2 r.2|12.1 10.1 9.1 8.1 10.2 8.2|9.1 10.1 9.1 6.1 9.2 r.2|8.1 8.1 9.1 10.1 12.2 15.2|13.1 15.1 13.1 12.1 13.2 10.2|9.1 10.1 12.1 10.1 9.1 6.1 9.2|8.1 8.1 r.1 8.1 8.2 r.2');
const YU_A = S('C|Am|F|G|C|Am|Dm G|C', '5.1 8.1 10.3 9.1 8.2|10.4 8.2 6.2|6.1 8.1 11.3 10.1 8.2|9.6 r.2|10.1 12.1 12.3 10.1 8.2|10.3 9.1 8.2 6.2|6.1 8.1 9.2 7.2 9.2|8.6 r.2');
const RYU_A = S('C|C|F|C|G|C|G|C', '8.1 10.1 11.1 12.1 14.2 12.2|15.1 14.1 12.1 11.1 10.2 8.2|11.1 10.1 8.1 10.1 11.2 15.2|14.1 12.1 11.1 12.1 10.4|12.1 14.1 12.1 11.1 12.2 7.2|8.1 10.1 8.1 7.1 5.2 8.2|11.1 12.1 11.1 10.1 7.1 8.1 7.2|8.1 8.1 r.1 8.1 8.2 r.2');
const TIC_A = S('C|F|G|C', '5.1 8.1 10.1 12.1 15.2 12.2|13.1 15.1 13.1 11.1 13.4|14.1 12.1 9.1 11.1 14.2 12.2|15.1 15.1 r.1 15.1 15.2 r.2');
const FOE_A = S('Am|Dm|E7|Am', '6.1 6.1 8.1 6.1 9#.2 9.2|9.1 9.1 11.1 9.1 12#.2 11.2|10.1 12#.1 14.1 12#.1 10.2 7.2|6.1 r.1 6.1 r.1 6.2 r.2');

// ---- 出だしのファンファーレ。最初に1回だけ、全員で旋律のリズムを打つ ----
const I_BIG = S('F|G', '11.1 11.1 11.1 13.3 11.2|12.1 12.1 12.1 14.3 r.2');
const I_LUCK = S('C|G', '5.1 5.1 5.1 8.2 10.1 12.2|11.1 11.1 r.1 11.1 14.4');
const I_BOOM = S('F|G', '8.1 r.1 8.1 11.2 10.1 11.2|12.1 r.1 12.1 14.3 r.2');
const I_FEST = S('C|G', '12.2 12.1 13.1 15.4|14.1 14.1 r.1 14.1 14.2 r.2');
const I_WIN = S('F|G|C', '11.1 11.1 11.1 13.3 15.2|14.1 14.1 14.1 16.3 14.2|15.6 r.2');
const I_WIND = S('Am|E7', '13.1 13.1 r.1 13.1 13.2 r.2|12#.1 12#.1 r.1 12#.1 12#.2 r.2');
const I_OOPS = S('Am', '10.2 9#.2 9.1 8#.3');
const I_GATE = S('Am', '6.1 r.1 6.1 r.1 5#.2 r.2');
const I_TIC = S('G', '9.1 11.1 12.1 14.5');
const I_FOE = S('E7', '10.1 10.1 r.1 10.1 12#.2 r.2');
const I_KOR = S('Em', '10.1 10.1 12.1 10.1 14.2 r.2');
const I_NKO = S('E7', '7.1 7.1 10.2 12#.2 14.2');
const I_TAI = S('G', '9.1 10.1 12.1 13.1 16.4');
const I_TOWN = S('G', '12.1 12.1 13.1 12.1 9.2 r.2');

// 太鼓は16分音符で1小節。数字は強さ。v は 1＝軽め 2＝ふつう 3＝サビ
const BEAT = {
  // 線路の「がたんごとん」を小太鼓で
  train: { k: ['9.......9.......', '9.......9.....5.', '9.....6.9.....6.'], s: ['..2.7.2...2.7.2.', '2.3282322.328233', '2.3292332.329234'], h: ['', '..5...5...5...5.', '4.7.4.7.4.7.4.7.'], c: ['', '', '....8.......8...'] },
  bounce: { k: ['9.......9.......', '9.......9..5....', '9.....7.9..5....'], s: ['....6.......6...', '....8.......8..2', '....9..2....9.23'], h: ['5...5...5...5...', '6.4.6.4.6.4.6.4.', '6.5.7.5.6.5.7.5.'], c: ['', '', '....8.......8...'] },
  samba: { k: ['9.....6.9.....6.', '9..5..6.9..5..6.', '9..6..7.9..6..7.'], s: ['....5..3....5...', '3..5..5.3.5..5..', '3..7..6.3.7..6.3'], h: ['5.3.5.3.5.3.5.3.', '6364636463646364', '7465746574657465'], c: ['', '....6.......6.6.', '....8.......8.8.'] },
  sleigh: { k: ['9.......9.......', '9.......9.....4.', '9.....6.9.....6.'], s: ['....5.......5...', '....7.......7...', '....9..2....9..3'], h: ['', '..4...4...4...4.', '..6...6...6...6.'], c: ['', '', '....7.......7...'], b: ['6.4.6.4.6.4.6.4.', '7.5.7.5.7.5.7.5.', '8.5.8.5.8.5.8.5.'] },
  storm: { k: ['9.......9.......', '9..6..7.9..6..7.', '9.7.9.7.9.7.9.7.'], s: ['....7.......7...', '....8..3....8.3.', '....9..4....9.45'], h: ['5.5.5.5.5.5.5.5.', '7.5.7.5.7.5.7.5.', '7575757575757575'], t: ['', '9.........6.....', '9.....7...7.....'] },
  taiko: { k: ['', '9.......9.......', '9...6...9...6...'], s: ['', '....4.......4...', '....7.......7...'], h: ['', '..4...4...4...4.', '..6...6...6...6.'], c: ['....7.......7...', '....8.......8...', '....9.......9.7.'], t: ['9.....6.8...6...', '9.....7.8...7.5.', '9.5...7.9.5.7.75'], g: ['7...4.4.7...4.4.', '7...5.5.7...5.5.', '8...5.5.8...5.5.'] },
  slow: { k: ['8.......5.......', '9.......6.5.....', '9.......7.5.....'], s: ['', '....5.......5...', '....6.......6..3'], h: ['4...4...4...4...', '5...5...5...5.4.', '5.4.5.4.5.4.5.4.'] },
  sneak: { k: ['7.......7.......', '8.......8.....5.', '9.......9.....6.'], s: ['', '....5.......5...', '....7.......7..3'], h: ['..5...5...5...5.', '..6...6...6...6.', '5.6.5.6.5.6.5.6.'], t: ['', '............5.4.', '............6.5.'] },
  trot: { k: ['9.......9.......', '9.......9.......', '9.....5.9.....5.'], s: ['....5.......5...', '....7.7.....7...', '....8.8.....8.84'], h: ['..5...5...5...5.', '6.5.6.5.6.5.6.5.', '6.5.7.5.6.5.7.5.'], c: ['', '', '....6.......6...'] },
  // 小太鼓の行進
  parade: { k: ['9.......9.......', '9.......9.......', '9.....7.9.....7.'], s: ['6..36...6..36...', '7..37.337..37.33', '8..38.448..38444'], h: ['', '', '....6.......6...'], t: ['', '9...............', '9.......7.......'] },
};
const BASS = { march: ['r...5...', 'r.5.r.5.', 'r.o5r.oa'], octave: ['r...r.5.', 'r.o.r.o.', 'rororora'], samba: ['r..5r...', 'r..5r.5.', 'r.o5r.5a'], drive: ['r.r.r.r.', 'rrrrrrrr', 'rrorrroa'] };
const COMP = { up: ['..x...x.', '.x.x.x.x', '.x.x.x.x'], push: ['x.......', 'x..x..x.', 'x..x..x.'], samba: ['x..x....', 'x..x.x..', 'x..x.xx.'], stab: ['x.......', 'x..x....', 'x..x..xx'] };

const v = (sec, v, o) => ({ ...sec, v, ...o });
export const LEVEL = .52; // 効果音とのつり合い
export const SONGS = {
  title: { bpm: 152, key: 62, beat: 'train', bass: 'march', comp: 'up', lead: 'brass', form: [v(I_BIG, 3, { intro: 1, lead: 'brass', harm: 1 }), v(DEP_A, 2), v(DEP_A, 2, { harm: 1 }), v(DEP_B, 1, { lead: 'flute', build: 1 }), v(DEP_C, 3, { harm: 1, arp: 1 })] },
  s0: { bpm: 134, key: 65, beat: 'train', bass: 'march', comp: 'up', lead: 'whistle', swing: .14, form: [v(SPR_A, 1), v(SPR_A, 2, { harm: 1 }), v(SPR_B, 2, { lead: 'brass', build: 1 }), v(SPR_A, 3, { harm: 1, arp: 1 })] },
  s1: { bpm: 142, key: 64, beat: 'samba', bass: 'samba', comp: 'samba', lead: 'pluck', swing: .08, form: [v(SUM_A, 1), v(SUM_A, 2, { harm: 1 }), v(SUM_B, 3, { lead: 'brass', harm: 1 }), v(SUM_B, 3, { lead: 'brass', harm: 1, arp: 1 })] },
  s2: { bpm: 136, key: 62, beat: 'bounce', bass: 'march', comp: 'up', lead: 'reed', swing: .2, form: [v(AUT_A, 1), v(AUT_A, 2, { harm: 1 }), v(AUT_B, 3, { lead: 'brass', harm: 1, arp: 1 }), v(AUT_A, 3, { harm: 1 })] },
  s3: { bpm: 140, key: 63, beat: 'sleigh', bass: 'octave', comp: 'push', lead: 'bell', form: [v(WIN_A, 1), v(WIN_A, 2, { harm: 1 }), v(WIN_B, 2, { lead: 'flute', build: 1 }), v(WIN_A, 3, { harm: 1, arp: 1 })] },
  wind: { bpm: 168, key: 60, beat: 'storm', bass: 'drive', comp: 'stab', lead: 'brass', form: [v(I_WIND, 3, { intro: 1, lead: 'brass', harm: 1 }), v(STO_A, 2), v(STO_A, 3, { harm: 1 }), v(STO_B, 3, { harm: 1, arp: 1 })] },
  fest: { bpm: 154, key: 62, beat: 'taiko', bass: 'octave', comp: 'push', lead: 'flute', swing: .24, form: [v(I_FEST, 3, { intro: 1, lead: 'brass', harm: 1 }), v(FES_A, 2), v(FES_B, 2, { harm: 1 }), v(FES_A, 3, { harm: 1, arp: 1 })] },
  win: { bpm: 160, key: 63, beat: 'train', bass: 'octave', comp: 'push', lead: 'brass', form: [v(I_WIN, 3, { intro: 1, lead: 'brass', harm: 1 }), v(CUP_A, 3, { harm: 1 }), v(DEP_C, 3, { harm: 1, arp: 1 }), v(CUP_A, 3, { harm: 1, arp: 1 }), v(DEP_C, 3, { harm: 1, arp: 1 })] },
  // ---- できごとの曲。すぐ場面が変わるので、出だしから主旋律を鳴らす ----
  luck: { bpm: 168, key: 62, beat: 'bounce', bass: 'octave', comp: 'push', lead: 'brass', form: [v(I_LUCK, 3, { intro: 1, lead: 'brass', harm: 1 }), v(LUCK, 3, { harm: 1, arp: 1 }), v(LUCK, 3, { harm: 1, arp: 1, lead: 'bell' })] }, // 臨時収入・大当たり
  oops: { bpm: 126, key: 60, beat: 'sneak', bass: 'march', comp: 'stab', lead: 'reed', swing: .22, form: [v(I_OOPS, 2, { intro: 1, lead: 'mute' }), v(OOPS, 2), v(OOPS, 3, { harm: 1 })] }, // 思わぬ出費・トラブル
  boom: { bpm: 146, key: 60, beat: 'samba', bass: 'octave', comp: 'up', lead: 'brass', form: [v(I_BOOM, 3, { intro: 1, lead: 'brass', harm: 1 }), v(BOOM_A, 2), v(BOOM_B, 3, { harm: 1, arp: 1 }), v(BOOM_A, 2, { harm: 1, lead: 'pluck' }), v(BOOM_B, 3, { harm: 1, arp: 1 })] }, // 好景気の間
  slump: { bpm: 94, key: 62, beat: 'slow', bass: 'march', comp: 'push', lead: 'mute', swing: .3, form: [v(SLUMP_A, 1), v(SLUMP_A, 2, { harm: 1 }), v(SLUMP_B, 2, { lead: 'whistle' }), v(SLUMP_A, 3, { harm: 1 })] }, // 不景気の間
  gate: { bpm: 112, key: 62, beat: 'sneak', bass: 'march', comp: 'stab', lead: 'koto', form: [v(I_GATE, 2, { intro: 1, lead: 'bone' }), v(GATE, 1), v(GATE, 2, { harm: 1 })] }, // 入国審査・思案
  korea: { bpm: 138, key: 62, beat: 'trot', bass: 'march', comp: 'up', lead: 'reed', form: [v(I_KOR, 3, { intro: 1, lead: 'brass', harm: 1 }), v(KOR_A, 2), v(KOR_B, 2, { lead: 'flute', harm: 1 }), v(KOR_A, 3, { harm: 1, arp: 1 }), v(KOR_B, 3, { harm: 1, lead: 'brass' })] },
  nkorea: { bpm: 116, key: 60, beat: 'parade', bass: 'march', comp: 'push', lead: 'brass', form: [v(I_NKO, 3, { intro: 1, lead: 'brass', harm: 1 }), v(NKO_A, 2), v(NKO_A, 2, { harm: 1 }), v(NKO_B, 3, { harm: 1 })] },
  taiwan: { bpm: 132, key: 62, beat: 'bounce', bass: 'octave', comp: 'push', lead: 'koto', swing: .1, form: [v(I_TAI, 3, { intro: 1, lead: 'brass', harm: 1 }), v(TAI_A, 2), v(TAI_B, 2, { lead: 'flute', harm: 1 }), v(TAI_A, 3, { harm: 1, arp: 1, lead: 'bell' }), v(TAI_B, 3, { harm: 1, arp: 1 })] },
  town: { bpm: 142, key: 64, beat: 'taiko', bass: 'march', comp: 'up', lead: 'flute', swing: .2, form: [v(I_TOWN, 3, { intro: 1, lead: 'brass', harm: 1 }), v(TOWN_A, 2), v(TOWN_A, 3, { harm: 1 })] }, // 町だけのできごと・お祭り景気
  yu: { bpm: 100, key: 65, beat: 'slow', bass: 'march', comp: 'push', lead: 'whistle', swing: .2, form: [v(YU_A, 1), v(YU_A, 2, { harm: 1, lead: 'bell' })] }, // 温泉・小春日和
  ryukyu: { bpm: 126, key: 62, beat: 'taiko', bass: 'octave', comp: 'up', lead: 'shami', swing: .16, form: [v(RYU_A, 2), v(RYU_A, 3, { harm: 1, lead: 'flute' })] },
  tic: { bpm: 164, key: 60, beat: 'bounce', bass: 'octave', comp: 'push', lead: 'bell', form: [v(I_TIC, 3, { intro: 1, lead: 'brass', harm: 1 }), v(TIC_A, 2, { harm: 1 }), v(TIC_A, 3, { harm: 1, arp: 1, lead: 'brass' })] }, // きっぷ
  foe: { bpm: 150, key: 60, beat: 'storm', bass: 'drive', comp: 'stab', lead: 'reed', form: [v(I_FOE, 3, { intro: 1, lead: 'brass', harm: 1 }), v(FOE_A, 1), v(FOE_A, 2, { harm: 1, lead: 'brass' })] }, // 相手をこまらせるきっぷ
};

const MAJ = [0, 2, 4, 5, 7, 9, 11], ROOT = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const deg = d => { const n = parseInt(d) - 1; return MAJ[((n % 7) + 7) % 7] + 12 * Math.floor(n / 7) + (d.endsWith('#') ? 1 : 0); };
export const chord = c => { const r = ROOT[c[0]], m = c.includes('m'); return { r, tones: [0, m ? 3 : 4, 7, ...(c.endsWith('7') ? [10] : [])].map(x => (r + x) % 12) }; };
for (const s of Object.values(SONGS)) {
  s.bars = []; s.lines = new Map(); let at = 0; // at は16分音符の通し番号
  for (const f of s.form) f.mel.split('|').forEach((m, i, all) => {
    const ch = f.ch[i].map(chord); let t = 0;
    for (const k of m.split(' ')) {
      const [d, n] = k.split('.'), len = +n * 2;
      if (d !== 'r') {
        const c = ch[ch.length > 1 && t >= 8 ? 1 : 0], p = deg(d); let h = p - 3; while (!c.tones.includes(((h % 12) + 12) % 12)) h--; // ハモリは3度以上下の和音の音
        s.lines.set(at + t, { m: s.key + p, h: s.key + h, n: len });
      }
      t += len;
    }
    s.bars.push({ f, ch, i, last: i === all.length - 1 }); at += 16;
  });
  s.len = at; s.head = s.form[0].intro ? 16 * s.form[0].ch.length : 0;
}

// 1曲ぶんの音の通り道。曲を替えるときは out を絞れば、先に予約した音もきれいに消える
export function band(ac, dest) {
  const G = (g, to) => { const n = ac.createGain(); n.gain.value = g; if (to) n.connect(to); return n; };
  const out = G(1, dest), glue = ac.createDynamicsCompressor(), wet = ac.createConvolver(); glue.threshold.value = -20; glue.ratio.value = 3; glue.attack.value = .012; glue.release.value = .16; glue.connect(out);
  wet.buffer = hall(ac); wet.connect(G(.5, glue));
  const ch = (p, g, w) => { const n = G(g); let e = n; if (ac.createStereoPanner) { e = ac.createStereoPanner(); e.pan.value = p; n.connect(e); } e.connect(glue); e.connect(G(w, wet)); return n; };
  return { ac, out, lead: ch(0, .62, .3), harm: ch(.38, .42, .35), low2: ch(-.32, .42, .35), pad: ch(-.12, .3, .5), pad2: ch(.4, .22, .5), comp: ch(-.4, .3, .22), arp: ch(.5, .2, .4), low: ch(0, .62, .04), drum: ch(0, .62, .14), hat: ch(.28, .3, .14) };
}
// 1音鳴らす。伸ばす音は d 秒で離し、はじく・たたく音は鳴りきらせる
function smp(B, out, name, m, t, d, g, { r = .09, vib = 0, det = 0, fall = 0 } = {}) {
  const ac = B.ac; if (B.dry) { if (performance.now() < B.until) get(ac, name, m); else B.more = 1; return; } const q = get(ac, name, m);
  const s = ac.createBufferSource(), v = ac.createGain(), k = q.f ? hz(m) / q.f * 2 ** (det / 1200) : 2 ** (det / 1200), end = t + d; s.buffer = q.b; s.connect(v).connect(out); s.start(t); s.playbackRate.value = k; v.gain.setValueAtTime(g, t);
  if (q.loop) {
    s.loop = true; s.loopStart = q.loop[0]; s.loopEnd = q.loop[1]; if (d > .3) v.gain.setTargetAtTime(g * .8, t + .12, .25); v.gain.setTargetAtTime(0, end, r / 3);
    if (vib && d > .28) { const l = ac.createOscillator(), a = ac.createGain(); l.frequency.value = 5.6; a.gain.setValueAtTime(0, t); a.gain.setValueAtTime(0, t + .16); a.gain.linearRampToValueAtTime(k * vib, t + .4); l.connect(a).connect(s.playbackRate); l.start(t); l.stop(end + r * 2); }
    if (fall) { s.playbackRate.setValueAtTime(k, end - .04); s.playbackRate.exponentialRampToValueAtTime(k * .72, end + .2); r = .3; }
    s.stop(end + r * 2);
  } else if (q.f && d < 9) { v.gain.setTargetAtTime(0, end, .05); s.stop(Math.min(end + .3, t + q.b.duration / k)); }
}
// 旋律の楽器。同じ音を少しずらして重ね、何人かで吹いているように聞かせる
const VOICE = {
  brass: (B, o, m, t, d, g, x) => { smp(B, o, 'trumpet', m, t, d * .9, .62 * g, { vib: .006, det: -4, ...x }); smp(B, o, 'trumpet', m, t + .007, d * .9, .5 * g, { vib: .005, det: 6, ...x }); },
  bone: (B, o, m, t, d, g) => { smp(B, o, 'bone', m - 12, t, d * .9, .9 * g, { vib: .003 }); smp(B, o, 'bone', m, t + .006, d * .9, .4 * g, { det: 5 }); },
  mute: (B, o, m, t, d, g, x) => smp(B, o, 'mute', m, t, d * .92, .85 * g, { vib: .011, ...x }),
  whistle: (B, o, m, t, d, g) => { smp(B, o, 'pipe', m, t, d * .92, .75 * g, { vib: .007 }); smp(B, o, 'mallet', m, t, 9, .3 * g); },
  flute: (B, o, m, t, d, g) => { smp(B, o, 'flute', m, t, d * .93, .85 * g, { vib: .009 }); smp(B, o, 'pipe', m, t + .004, d * .9, .2 * g, { det: 5 }); },
  reed: (B, o, m, t, d, g) => { smp(B, o, 'reed', m, t, d * .93, .5 * g, { det: -8 }); smp(B, o, 'reed', m, t, d * .93, .5 * g, { det: 9 }); },
  sax: (B, o, m, t, d, g) => { smp(B, o, 'sax', m, t, d * .92, .8 * g, { vib: .009, det: -3 }); smp(B, o, 'sax', m - 12, t + .005, d * .9, .3 * g, { vib: .006, det: 5 }); },
  clari: (B, o, m, t, d, g) => { smp(B, o, 'clari', m, t, d * .93, .85 * g, { vib: .004 }); smp(B, o, 'pizz', m, t, 9, .35 * g); },
  oboe: (B, o, m, t, d, g) => smp(B, o, 'oboe', m, t, d * .94, .85 * g, { vib: .01 }),
  frhorn: (B, o, m, t, d, g) => { smp(B, o, 'frhorn', m, t, d * .95, .7 * g, { det: -4 }); smp(B, o, 'frhorn', m - 12, t, d * .95, .6 * g, { det: 4 }); },
  violin: (B, o, m, t, d, g) => { for (const x of [-9, 0, 8]) smp(B, o, 'strings', m, t + (x + 9) * .0006, d * .97, .45 * g, { vib: .009, det: x, r: .14 }); },
  egtr: (B, o, m, t, d, g) => { smp(B, o, 'egtr', m, t, d * .92, .6 * g, { vib: .009 }); smp(B, o, 'egtr', m - 12, t, d * .9, .3 * g, { det: 6 }); },
  organ: (B, o, m, t, d, g) => smp(B, o, 'organ', m - 12, t, d * .92, .75 * g, { vib: .006 }),
  steel: (B, o, m, t, d, g) => { smp(B, o, 'steel', m, t, 9, .75 * g); smp(B, o, 'steel', m, t + .004, 9, .4 * g, { det: 12 }); },
  piano: (B, o, m, t, d, g) => { smp(B, o, 'piano', m, t, Math.max(.35, d), .85 * g); smp(B, o, 'piano', m + 12, t, Math.max(.3, d), .4 * g); },
  mallet: (B, o, m, t, d, g) => { smp(B, o, 'mallet', m, t, 9, g); smp(B, o, 'mallet', m + 12, t, 9, .35 * g); },
  pluck: (B, o, m, t, d, g) => { smp(B, o, 'mallet', m, t, 9, .75 * g); smp(B, o, 'guitar', m, t, Math.max(.3, d), .6 * g); },
  koto: (B, o, m, t, d, g) => { smp(B, o, 'koto', m, t, Math.max(.4, d * 1.4), 1.25 * g); smp(B, o, 'koto', m - 12, t + .004, Math.max(.4, d), .4 * g); },
  shami: (B, o, m, t, d, g) => { smp(B, o, 'shami', m, t, Math.max(.3, d), 1.4 * g); smp(B, o, 'koto', m, t, Math.max(.3, d), .35 * g); },
  bell: (B, o, m, t, d, g) => { smp(B, o, 'bell', m, t, 9, .6 * g); smp(B, o, 'piano', m, t, Math.max(.4, d), .55 * g); },
};
const DRUM = { k: ['drum', 'kick', 1], s: ['drum', 'snare', .62], h: ['hat', 'hat', .7], c: ['drum', 'clap', .45], t: ['drum', 'taiko', .85], b: ['hat', 'sleigh', .7], g: ['hat', 'kane', .3], a: ['hat', 'tamb', .6], y: ['hat', 'shaker', .55], j: ['drum', 'conga', .5], o: ['hat', 'bongo', .55], l: ['hat', 'cowbell', .3], w: ['hat', 'wood', .5], u: ['drum', 'wood2', .3], i: ['hat', 'tri', .35], m: ['drum', 'tom', .6] };
// 曲ごとの編成。with＝v が2以上で重なるもう1つの旋律楽器 [楽器, 何半音ずらすか] riff＝合間をぬう分散和音の楽器 ans＝旋律が伸びる間の合いの手 low＝低音の楽器 keys＝和音をきざむ楽器 perc＝足す打楽器（16分音符）
const BAND = {
  title: { with: ['violin', 0], riff: 'harp', ans: 'trumpet', low: 'tuba', keys: 'banjo', perc: { a: '....7.......7...', w: '6...4.6.6...4.6.' } },
  s0: { with: ['clari', -12], riff: 'pizz', ans: 'frhorn', low: 'bass', keys: 'guitar', perc: { i: '7...............', w: '..5...5...5...5.', y: '5.3.5.3.5.3.5.3.' } },
  s1: { with: ['steel', 0], riff: 'mallet', ans: 'trumpet', low: 'bass', keys: 'guitar', perc: { j: '7..5..7...5.7.5.', o: '..6.6...6..6..6.', l: '7...5...7...5.5.', y: '6464646464646464' } },
  s2: { with: ['oboe', 0], riff: 'harp', ans: 'frhorn', low: 'bass', keys: 'piano', perc: { a: '....6.......6...', w: '....5..5....5...' } },
  s3: { with: ['violin', -12], riff: 'harp', ans: 'frhorn', low: 'tuba', keys: 'piano', perc: { i: '7.......7.......', w: '..4...4...4...4.' } },
  wind: { with: ['egtr', -12], riff: 'strings', ans: 'bone', low: 'bass', keys: 'egtr', perc: { m: '........6.5.6.5.', a: '..5...5...5...5.' } },
  fest: { with: ['shami', 0], riff: 'koto', ans: 'trumpet', low: 'bass', keys: 'shami', perc: { w: '7..7..7.7..7..7.', u: '..5..5....5..5..' } },
  win: { with: ['violin', 0], riff: 'bell', ans: 'frhorn', low: 'tuba', keys: 'piano', perc: { a: '6.4.6.4.6.4.6.4.', i: '7...............' } },
  luck: { with: ['violin', 0], riff: 'mallet', ans: 'trumpet', low: 'tuba', keys: 'piano', perc: { a: '7.5.7.5.7.5.7.5.', l: '....6.......6...', i: '7.......7.......' } },
  oops: { with: ['clari', 0], riff: 'pizz', ans: 'bone', low: 'tuba', keys: 'pizz', perc: { w: '6.......6.......', u: '....6.......6...' } },
  boom: { with: ['sax', -12], riff: 'piano', ans: 'trumpet', low: 'bass', keys: 'organ', perc: { j: '7..5..7...5.7.5.', l: '..5...5...5...5.', a: '....8.......8...' } },
  slump: { with: ['sax', -12], riff: 'harp', ans: 'clari', low: 'bass', keys: 'piano', perc: { u: '....4.......4...' } },
  gate: { with: ['clari', -12], riff: 'pizz', ans: 'bone', low: 'tuba', keys: 'pizz', perc: { w: '5...5...5...5...', u: '..5...5...5...5.' } },
  korea: { with: ['sax', -12], riff: 'koto', ans: 'trumpet', low: 'bass', keys: 'organ', perc: { m: '7..5..7.7..5..7.', g: '6...3...6...3.3.', a: '....6.......6...' } },
  nkorea: { with: ['frhorn', -12], riff: 'strings', ans: 'trumpet', low: 'tuba', keys: 'bone', perc: { a: '....5.......5...', i: '6...............' } },
  taiwan: { with: ['violin', 0], riff: 'harp', ans: 'flute', low: 'bass', keys: 'guitar', perc: { w: '7..5..7.7..5..7.', g: '5.......5...5...', o: '..5.5.....5.5...' } },
  town: { with: ['shami', 0], riff: 'koto', ans: 'trumpet', low: 'bass', keys: 'shami', perc: { w: '6..6..6.6..6..6.', a: '....5.......5...' } },
  yu: { with: ['koto', 0], riff: 'harp', ans: 'flute', low: 'bass', keys: 'guitar', perc: { u: '5.......5.......', i: '6...............' } },
  ryukyu: { with: ['pipe', 12], riff: 'koto', ans: 'steel', low: 'bass', keys: 'guitar', perc: { w: '..6...6...6...6.', o: '6..5..6.6..5..6.' } },
  tic: { with: ['piano', 0], riff: 'mallet', ans: 'trumpet', low: 'bass', keys: 'piano', perc: { a: '6.4.6.4.6.4.6.4.' } },
  foe: { with: ['egtr', -12], riff: 'pizz', ans: 'bone', low: 'tuba', keys: 'egtr', perc: { m: '8.....6.8.....6.' } },
};
const near = (pc, lo) => lo + ((((pc - lo) % 12) + 12) % 12);
// 16分音符1つぶんを、時刻 t に鳴らす
export const BANDS = BAND;
export function play(B, song, step, t) {
  const S = SONGS[song], X = BAND[song], i = step < S.len ? step : S.head + (step - S.head) % (S.len - S.head), b16 = i % 16, bar = S.bars[i >> 4], { f, ch } = bar, e = 30 / S.bpm, k = f.v - 1;
  if (b16 % 4 >= 2) t += e * (S.swing || 0) * (b16 % 4 === 2 ? 1 : .5);
  const half = ch.length > 1 && b16 >= 8 ? 1 : 0, c = ch[half], b8 = b16 >> 1, on8 = b16 % 2 === 0, hit = (n, g) => smp(B, B[DRUM[n][0]], DRUM[n][1], 60, t, 9, DRUM[n][2] * g * (b16 % 8 ? .92 : 1), { det: (i * 7 % 5 - 2) * 9 });
  const chordUp = (lo, n = 3) => Array.from({ length: n }, (_, j) => near(c.tones[j % c.tones.length] + S.key, lo) + (j >= c.tones.length ? 12 : 0));
  // 主旋律。harm なら下に2声つけて合奏にする
  const n = S.lines.get(i), lead = f.lead || S.lead, acc = b16 % 8 ? .92 : 1.06;
  if (n) {
    const d = n.n * e / 2, end = f.intro && n.n >= 6; VOICE[lead](B, B.lead, n.m, t, d, acc, { fall: end && lead === 'brass' ? 1 : 0 });
    if (f.harm) { const v = lead === 'brass' ? 'brass' : lead; VOICE[v](B, B.harm, n.h, t, d, .8); if (lead === 'brass') { let q = n.h - 3; while (!c.tones.includes((((q - S.key) % 12) + 12) % 12)) q--; VOICE.bone(B, B.low2, q, t, d, .75); } }
    // 旋律が伸びている間に、金管が「パッパッ」と合いの手
    if (k > 0 && !f.intro) { const [w, up] = X.with; if (w === 'pipe') smp(B, B.arp, 'pipe', n.m + up, t, d * .9, .7, { vib: .006 }); else if (w !== lead) VOICE[w](B, B.low2, n.m + up, t, d, .62); }
    if (k > 0 && !f.intro && n.n >= 6 && b16 <= 8 && S.bpm > 90) for (const [a, g] of [[1.5, .7], [2, 1]]) for (const p of chordUp(62)) smp(B, B.harm, X.ans, p, t + a * e, e * .4, .36 * g);
  }
  // 出だし: 旋律と同じリズムで太鼓とシンバルを打ち、ティンパニが支える
  if (f.intro) {
    if (n) { hit('k', .9); hit('s', n.n > 4 ? 1 : .7); smp(B, B.drum, 'timp', near(c.r + S.key, 38), t, 9, .6); for (const p of chordUp(48)) smp(B, B.pad, 'strings', p, t, n.n * e / 2 * .9, .7); if (n.n >= 6) { smp(B, B.hat, 'crash', 60, t, 9, .9); for (let j = 1; j < n.n; j++) smp(B, B.drum, 'snare', 60, t + j * e / 2, 9, .1 + .3 * j / n.n); } }
    if (!i) smp(B, B.hat, 'crash', 60, t, 9, .8); return;
  }
  // 弦の和音: 和音が変わるごとに長く伸ばす
  if (!b16 || (ch.length > 1 && b16 === 8)) { const d = e * (ch.length > 1 ? 4 : 8), g = [.55, .75, 1][k]; for (const [j, p] of chordUp(55).entries()) { smp(B, B.pad, 'strings', p, t, d, g, { det: -6, r: .22 }); if (k) smp(B, B.pad2, 'strings', p + (j === 0 ? 12 : 0), t + .01, d, g, { det: 7, r: .22 }); } }
  // ベース
  const bs = on8 && BASS[S.bass][k][b8];
  if (bs && bs !== '.') {
    const nx = half || ch.length < 2 ? S.bars[(i >> 4) + 1 < S.bars.length ? (i >> 4) + 1 : S.head >> 4].ch[0] : ch[1], low = near(c.r + S.key, 36), m = bs === '5' ? low + 7 : bs === 'o' ? low + 12 : bs === 'a' && nx.r !== c.r ? near(nx.r + S.key, 36) - 1 : low;
    const g = bs === 'r' ? 1 : .85; smp(B, B.low, 'bass', m, t, e * .85, X.low === 'bass' ? g : g * .55); if (X.low === 'tuba') smp(B, B.low, 'tuba', m, t, e * .7, g * .9);
  }
  // 和音のきざみ
  if (on8 && COMP[S.comp][k][b8] === 'x') for (const [j, p] of chordUp(57).entries()) { smp(B, B.comp, X.keys, p, t + j * .006, e * (S.comp === 'up' ? .45 : .8), 'organ egtr bone'.includes(X.keys) ? .3 : .62); if (k > 1 && S.comp === 'stab') smp(B, B.harm, 'bone', p, t, e * .4, .45); }
  // 合間をぬう分散和音（ハープ・琴・木琴など）
  if (k > 0 && on8) { const p = chordUp(60, 4)[[0, 2, 1, 3, 2, 1, 3, 2][b8]]; smp(B, B.arp, X.riff, p, t, X.riff === 'strings' ? e * .6 : e * 2, k > 1 ? .8 : .6); }
  // サビのきらきらした分散和音
  if (f.arp) { const q = c.tones[[0, 1, 2, 1][b16 % 4]]; smp(B, B.arp, 'bell', near(q + S.key, 72) + (b16 % 8 >= 4 ? 12 : 0), t, 9, b16 % 4 ? .4 : .6); }
  // 太鼓。区切りの終わりは「だだだだ」とあおって次へつなぐ
  const D = BEAT[S.beat], fill = bar.last && b16 >= (f.build ? 0 : 8);
  for (const d in D) { const x = D[d][k][b16]; if (x > 0 && !(fill && (d === 's' || d === 'c' || d === 't'))) hit(d, (x / 9) ** 1.2); }
  if (k > 0) for (const d in X.perc) { const x = X.perc[d][b16]; if (x > 0) hit(d, x / 9); }
  if (fill) { const p = f.build ? b16 / 15 : (b16 - 8) / 7; if (f.build ? b16 >= 8 || on8 : '10110111'[b16 - 8] > 0) { hit('s', .35 + .6 * p); if (!f.build || b16 > 7) smp(B, B.drum, 'taiko', 60, t, 9, .5, { det: [900, 600, 300, 0][(b16 >> 1) % 4] }); } if (b16 === 8 && S.bpm > 110) smp(B, B.hat, 'rise', 60, t + e * 4 - 1.2 > B.ac.currentTime ? t + e * 4 - 1.2 : t, 9, .5); }
  if (!b16 && !bar.i) { smp(B, B.hat, 'crash', 60, t, 9, f.v > 2 ? .85 : .4); if (f.v > 2) smp(B, B.drum, 'timp', near(c.r + S.key, 38), t, 9, .6); }
}
// 使う音を先に作っておく。from 番目の16分音符から始め、ms ミリ秒たったら止めて、つぎの番号を返す（全部できたら長さを返す）
export function warm(ac, song, from, ms) { const S = SONGS[song], B = { ac, dry: 1, until: performance.now() + ms }; let i = from; while (i < S.len) { play(B, song, i, 0); if (B.more) break; i++; } return i; }
