// BGM の楽譜と演奏。すべてこのゲームのためのオリジナル曲で、その場で合成する（音声ファイルなし）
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

// 太鼓は16分音符で1小節。数字は強さ。v は 1＝軽め 2＝ふつう 3＝サビ
const BEAT = {
  // 線路の「がたんごとん」を小太鼓で
  train: { k: ['9.......9.......', '9.......9.....5.', '9.....6.9.....6.'], s: ['..2.7.2...2.7.2.', '2.3282322.328233', '2.3292332.329234'], h: ['', '..5...5...5...5.', '4.7.4.7.4.7.4.7.'], c: ['', '', '....8.......8...'] },
  bounce: { k: ['9.......9.......', '9.......9..5....', '9.....7.9..5....'], s: ['....6.......6...', '....8.......8..2', '....9..2....9.23'], h: ['5...5...5...5...', '6.4.6.4.6.4.6.4.', '6.5.7.5.6.5.7.5.'], c: ['', '', '....8.......8...'] },
  samba: { k: ['9.....6.9.....6.', '9..5..6.9..5..6.', '9..6..7.9..6..7.'], s: ['....5..3....5...', '3..5..5.3.5..5..', '3..7..6.3.7..6.3'], h: ['5.3.5.3.5.3.5.3.', '6364636463646364', '7465746574657465'], c: ['', '....6.......6.6.', '....8.......8.8.'] },
  sleigh: { k: ['9.......9.......', '9.......9.....4.', '9.....6.9.....6.'], s: ['....5.......5...', '....7.......7...', '....9..2....9..3'], h: ['', '..4...4...4...4.', '..6...6...6...6.'], c: ['', '', '....7.......7...'], b: ['6.4.6.4.6.4.6.4.', '7.5.7.5.7.5.7.5.', '8.5.8.5.8.5.8.5.'] },
  storm: { k: ['9.......9.......', '9..6..7.9..6..7.', '9.7.9.7.9.7.9.7.'], s: ['....7.......7...', '....8..3....8.3.', '....9..4....9.45'], h: ['5.5.5.5.5.5.5.5.', '7.5.7.5.7.5.7.5.', '7575757575757575'], t: ['', '9.........6.....', '9.....7...7.....'] },
  taiko: { k: ['', '9.......9.......', '9...6...9...6...'], s: ['', '....4.......4...', '....7.......7...'], h: ['', '..4...4...4...4.', '..6...6...6...6.'], c: ['....7.......7...', '....8.......8...', '....9.......9.7.'], t: ['9.....6.8...6...', '9.....7.8...7.5.', '9.5...7.9.5.7.75'], g: ['7...4.4.7...4.4.', '7...5.5.7...5.5.', '8...5.5.8...5.5.'] },
};
const BASS = { march: ['r...5...', 'r.5.r.5.', 'r.o5r.oa'], octave: ['r...r.5.', 'r.o.r.o.', 'rororora'], samba: ['r..5r...', 'r..5r.5.', 'r.o5r.5a'], drive: ['r.r.r.r.', 'rrrrrrrr', 'rrorrroa'] };
const COMP = { up: ['..x...x.', '.x.x.x.x', '.x.x.x.x'], push: ['x.......', 'x..x..x.', 'x..x..x.'], samba: ['x..x....', 'x..x.x..', 'x..x.xx.'], stab: ['x.......', 'x..x....', 'x..x..xx'] };

const v = (sec, v, o) => ({ ...sec, v, ...o });
export const LEVEL = .24; // 効果音とのつり合い
export const SONGS = {
  title: { bpm: 152, key: 62, beat: 'train', bass: 'march', comp: 'up', lead: 'brass', form: [v(DEP_A, 2), v(DEP_A, 2, { harm: 1 }), v(DEP_B, 1, { lead: 'flute', build: 1 }), v(DEP_C, 3, { harm: 1, arp: 1 })] },
  s0: { bpm: 134, key: 65, beat: 'train', bass: 'march', comp: 'up', lead: 'whistle', swing: .14, form: [v(SPR_A, 1), v(SPR_A, 2, { harm: 1 }), v(SPR_B, 2, { lead: 'brass', build: 1 }), v(SPR_A, 3, { harm: 1, arp: 1 })] },
  s1: { bpm: 142, key: 64, beat: 'samba', bass: 'samba', comp: 'samba', lead: 'pluck', swing: .08, form: [v(SUM_A, 1), v(SUM_A, 2, { harm: 1 }), v(SUM_B, 3, { lead: 'brass', harm: 1 }), v(SUM_B, 3, { lead: 'brass', harm: 1, arp: 1 })] },
  s2: { bpm: 136, key: 62, beat: 'bounce', bass: 'march', comp: 'up', lead: 'reed', swing: .2, form: [v(AUT_A, 1), v(AUT_A, 2, { harm: 1 }), v(AUT_B, 3, { lead: 'brass', harm: 1, arp: 1 }), v(AUT_A, 3, { harm: 1 })] },
  s3: { bpm: 140, key: 63, beat: 'sleigh', bass: 'octave', comp: 'push', lead: 'bell', form: [v(WIN_A, 1), v(WIN_A, 2, { harm: 1 }), v(WIN_B, 2, { lead: 'flute', build: 1 }), v(WIN_A, 3, { harm: 1, arp: 1 })] },
  wind: { bpm: 168, key: 60, beat: 'storm', bass: 'drive', comp: 'stab', lead: 'brass', form: [v(STO_A, 2), v(STO_A, 3, { harm: 1 }), v(STO_B, 3, { harm: 1, arp: 1 })] },
  fest: { bpm: 154, key: 62, beat: 'taiko', bass: 'octave', comp: 'push', lead: 'flute', swing: .24, form: [v(FES_A, 2), v(FES_B, 2, { harm: 1 }), v(FES_A, 3, { harm: 1, arp: 1 })] },
  win: { bpm: 160, key: 63, beat: 'train', bass: 'octave', comp: 'push', lead: 'brass', form: [v(CUP_A, 3, { harm: 1 }), v(DEP_C, 3, { harm: 1, arp: 1 }), v(CUP_A, 3, { harm: 1, arp: 1 }), v(DEP_C, 3, { harm: 1, arp: 1 })] },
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
  s.len = at;
}

const hz = m => 440 * 2 ** ((m - 69) / 12);
// 1曲ぶんの音の通り道。曲を替えるときは out を絞れば、先に予約した音もきれいに消える
export function band(ac, dest) {
  const out = ac.createGain(), pan = (p, g = 1) => { const n = ac.createGain(); n.gain.value = g; if (ac.createStereoPanner) { const s = ac.createStereoPanner(); s.pan.value = p; n.connect(s).connect(out); } else n.connect(out); return n; };
  out.connect(dest);
  const B = { ac, out, lead: pan(0, 1.35), harm: pan(.35, 1.5), comp: pan(-.35, 2.6), arp: pan(.5, 2.5), low: pan(0, .68), drum: pan(0, 1.15), hat: pan(.2, 2.8) };
  const dl = ac.createDelay(1), fb = ac.createGain(), wet = ac.createGain(); B.delay = dl; fb.gain.value = .25; wet.gain.value = .2; B.lead.connect(dl); dl.connect(fb).connect(dl); dl.connect(wet).connect(out);
  B.noise = band.noise?.sampleRate === ac.sampleRate ? band.noise : (band.noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate)); if (!band.done || band.done !== B.noise) { const d = B.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; band.done = B.noise; }
  return B;
}
// 伸ばす音: 立ち上がり a → 少し下がって dur まで保つ → r で消える
function note(B, out, t, f, dur, type, g, { a = .008, r = .06, sus = .65, cut = 0, open = 0, vib = 0, det = 0 } = {}) {
  const ac = B.ac, o = ac.createOscillator(), v = ac.createGain(), end = t + Math.max(dur, a + .03); o.type = type; o.frequency.value = f; if (det) o.detune.value = det;
  v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.setTargetAtTime(g * sus, t + a, .07); v.gain.setTargetAtTime(0, end, r / 3);
  if (vib && dur > .3) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 5.8; lg.gain.setValueAtTime(0, t); lg.gain.setValueAtTime(0, t + .16); lg.gain.linearRampToValueAtTime(f * vib, t + .34); l.connect(lg).connect(o.frequency); l.start(t); l.stop(end + r * 2); }
  let n = o; if (cut) { const q = ac.createBiquadFilter(); q.type = 'lowpass'; q.Q.value = 1; q.frequency.setValueAtTime(cut, t); if (open) { q.frequency.linearRampToValueAtTime(open, t + a + .02); q.frequency.setTargetAtTime(cut * 1.4, t + a + .03, .12); } n = o.connect(q); }
  n.connect(v).connect(out); o.start(t); o.stop(end + r * 2);
}
// はじく音・たたく音: すぐ減る
function hit(B, out, t, f, dur, type, g, to = 0) {
  const o = B.ac.createOscillator(), v = B.ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + dur * .6);
  v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + .003); v.gain.exponentialRampToValueAtTime(.0006, t + dur); o.connect(v).connect(out); o.start(t); o.stop(t + dur + .02);
}
function hiss(B, out, t, dur, g, f, type = 'highpass', q = .7) {
  const s = B.ac.createBufferSource(), b = B.ac.createBiquadFilter(), v = B.ac.createGain(); s.buffer = B.noise; b.type = type; b.frequency.value = f; b.Q.value = q;
  v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0006, t + dur); s.connect(b).connect(v).connect(out); s.start(t, Math.random() * .4, dur + .05);
}
const VOICE = {
  brass: (B, o, t, f, d, g) => { note(B, o, t, f, d * .9, 'sawtooth', .2 * g, { a: .014, cut: f * 2.2, open: f * 5, vib: .006, det: -6 }); note(B, o, t, f, d * .9, 'square', .11 * g, { a: .01, cut: f * 4, det: 6 }); },
  whistle: (B, o, t, f, d, g) => { note(B, o, t, f, d * .92, 'triangle', .3 * g, { a: .018, vib: .007, sus: .8 }); note(B, o, t, f * 2, d * .8, 'sine', .09 * g, { a: .02 }); hit(B, o, t, f * 4, .05, 'sine', .05 * g); },
  flute: (B, o, t, f, d, g) => { note(B, o, t, f, d * .92, 'triangle', .27 * g, { a: .025, vib: .009, sus: .85 }); note(B, o, t, f * 2, d * .9, 'triangle', .1 * g, { a: .03 }); hiss(B, o, t, .07, .05 * g, f * 2, 'bandpass', 3); },
  reed: (B, o, t, f, d, g) => { note(B, o, t, f, d * .92, 'square', .13 * g, { a: .02, cut: f * 5, vib: .006, det: -5 }); note(B, o, t, f, d * .92, 'square', .1 * g, { a: .02, cut: f * 5, det: 8 }); note(B, o, t, f * 2, d * .85, 'sine', .07 * g, { a: .02 }); },
  pluck: (B, o, t, f, d, g) => { hit(B, o, t, f, Math.max(.28, d * 1.1), 'sawtooth', .22 * g); hit(B, o, t, f * 2, .16, 'triangle', .2 * g); note(B, o, t, f, d * .8, 'triangle', .12 * g); },
  bell: (B, o, t, f, d, g) => { hit(B, o, t, f, Math.max(.5, d * 1.5), 'triangle', .34 * g); hit(B, o, t, f * 4, .22, 'sine', .09 * g); note(B, o, t, f, d * .85, 'square', .05 * g, { cut: f * 4 }); },
};
const DRUM = {
  k: (B, t, g) => { hit(B, B.drum, t, 150, .2, 'sine', .75 * g, 48); hit(B, B.drum, t, 420, .03, 'triangle', .2 * g); },
  s: (B, t, g) => { hiss(B, B.drum, t, .05 + .1 * g, .34 * g, 1700, 'highpass'); hit(B, B.drum, t, 210, .09, 'triangle', .3 * g, 150); },
  h: (B, t, g) => hiss(B, B.hat, t, .035, .13 * g, 8000),
  c: (B, t, g) => { for (const a of [0, .011, .023]) hiss(B, B.drum, t + a, a ? .1 : .015, .3 * g, 1300, 'bandpass', 1.2); },
  t: (B, t, g) => { hit(B, B.drum, t, 105, .34, 'sine', .7 * g, 62); hiss(B, B.drum, t, .04, .16 * g, 700, 'lowpass'); },
  b: (B, t, g) => { hiss(B, B.hat, t, .07, .13 * g, 7200, 'bandpass', 5); hit(B, B.hat, t, 5200, .06, 'sine', .025 * g); },
  g: (B, t, g) => { hit(B, B.hat, t, 1960, .12, 'square', .045 * g); hit(B, B.hat, t, 2930, .1, 'square', .03 * g); }, // 鉦
};
const near = (pc, lo) => lo + ((((pc - lo) % 12) + 12) % 12);
// 16分音符1つぶんを、時刻 t に鳴らす
export function play(B, song, step, t) {
  const S = SONGS[song], i = step % S.len, b16 = i % 16, bar = S.bars[i >> 4], { f, ch } = bar, e = 30 / S.bpm, k = f.v - 1;
  if (!step) B.delay.delayTime.value = e * 1.5;
  if (b16 % 4 >= 2) t += e * (S.swing || 0) * (b16 % 4 === 2 ? 1 : .5);
  const half = ch.length > 1 && b16 >= 8 ? 1 : 0, c = ch[half], b8 = b16 >> 1, on8 = b16 % 2 === 0;
  // 主旋律とハモリ
  const n = S.lines.get(i), lead = f.lead || S.lead;
  if (n) { VOICE[lead](B, B.lead, t, hz(n.m), n.n * e / 2, 1); if (f.harm) VOICE[lead === 'brass' ? 'reed' : lead](B, B.harm, t, hz(n.h), n.n * e / 2, .5); }
  // ベース
  const bs = on8 && BASS[S.bass][k][b8];
  if (bs && bs !== '.') {
    const nx = half || ch.length < 2 ? S.bars[((i >> 4) + 1) % S.bars.length].ch[0] : ch[1], low = near(c.r + S.key, 36), m = bs === '5' ? low + 7 : bs === 'o' ? low + 12 : bs === 'a' && nx.r !== c.r ? near(nx.r + S.key, 36) - 1 : low;
    note(B, B.low, t, hz(m), e * .75, 'triangle', .5, { a: .004, r: .04, sus: .6 }); note(B, B.low, t, hz(m), e * .6, 'sawtooth', .13, { a: .004, r: .04, cut: 700 });
  }
  // 和音のきざみ
  if (on8 && COMP[S.comp][k][b8] === 'x') for (const p of c.tones) note(B, B.comp, t, hz(near(p + S.key, 57)), e * (S.comp === 'up' ? .45 : .7), 'sawtooth', .075, { a: .006, r: .05, sus: .5, cut: 1500, open: 2600 });
  // サビのきらきらした分散和音
  if (f.arp) { const q = c.tones[[0, 1, 2, 1][b16 % 4]]; hit(B, B.arp, t, hz(near(q + S.key, 72) + (b16 % 8 >= 4 ? 12 : 0)), .13, 'square', .035); }
  // 太鼓。区切りの終わりは「だだだだ」とあおって次へつなぐ
  const D = BEAT[S.beat], fill = bar.last && b16 >= (f.build ? 0 : 8);
  for (const d in D) { const x = D[d][k][b16]; if (x > 0 && !(fill && (d === 's' || d === 'c' || d === 't'))) DRUM[d](B, t, x / 9); }
  if (fill) { const p = f.build ? b16 / 15 : (b16 - 8) / 7; if (f.build ? b16 >= 8 || on8 : '10110111'[b16 - 8] > 0) { DRUM.s(B, t, .35 + .6 * p); if (!f.build || b16 > 7) hit(B, B.drum, t, [230, 190, 150, 115][(b16 >> 1) % 4], .16, 'sine', .35, 80); } }
  if (!b16 && !bar.i) hiss(B, B.hat, t, f.v > 2 ? 1.3 : .8, f.v > 2 ? .22 : .12, 5200); // シンバル
}
