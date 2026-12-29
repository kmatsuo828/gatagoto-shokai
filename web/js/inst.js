// 楽器の音。音声ファイルは使わず、起動したあとに計算で1音ずつ作ってためておく（3半音おきに作り、間は速さを変えて鳴らす）
const R = 32000, TAU = Math.PI * 2, SIN = new Float32Array(4097); for (let i = 0; i < 4097; i++) SIN[i] = Math.sin(i / 4096 * TAU);
export const hz = m => 440 * 2 ** ((m - 69) / 12);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 1073741823.5 - 1; // 毎回同じ音になる乱数 -1〜1
const bump = (f, c, w) => Math.exp(-(((f - c) / w) ** 2));
const level = (d, a, b, want) => { let s = 0; for (let i = a; i < b; i++) s += d[i] * d[i]; const g = want / Math.sqrt(s / (b - a) || 1); for (let i = 0; i < d.length; i++) d[i] *= g; return d; };
const top = (d, want) => { let p = 0; for (const x of d) p = Math.max(p, Math.abs(x)); for (let i = 0; i < d.length; i++) d[i] *= want / (p || 1); return d; };

// 吹く・こする楽器: 倍音ごとに立ち上がりを変え、後半は1周期の整数倍をくり返す
function sustain(m, { spec, atk = .02, late = 2, over = .3, scoop = 0, puff = 0, puffF = 2, soft = 0 }) {
  const P = Math.max(12, Math.round(R / hz(m))), f = R / P, a = Math.ceil(.32 * R / P) * P, n = a + P * Math.max(1, Math.round(.06 * R / P)), d = new Float32Array(n + 8), K = Math.min(26, Math.floor(13500 / f)), ph = new Float32Array(n + 8);
  let p = 0; for (let i = 0; i < ph.length; i++) { ph[i] = p; const t = i / R; p += (1 - scoop * Math.exp(-t / .022)) / P; }
  for (let k = 1; k <= K; k++) {
    const A = spec(k, k * f); if (A < .002) continue; const tau = atk * (1 + late * k / 12), off = soft ? (k * k * .37) % 1 : 0;
    for (let i = 0; i < d.length; i++) { const t = i / R, x = ph[i] * k + off; d[i] += A * (1 - Math.exp(-t / tau)) * (1 + over * Math.exp(-t / .06)) * SIN[((x - Math.floor(x)) * 4096) | 0]; }
  }
  level(d, a, n, .22);
  if (puff) { let l = 0, b = 0; const w = Math.min(.9, TAU * f * puffF / R); for (let i = 0; i < d.length; i++) { const t = i / R; l += w * (rnd() - l - b * .5); b += w * l; d[i] += puff * l * Math.min(1, t / .006) * Math.exp(-t / .045); } }
  return { d, f, loop: [a / R, n / R] };
}
// はじく弦
function string(m, { dec = 1.2, damp = .5, len = 1.6, pick = .13, soft = .4, buzz = 0 }) {
  const P = Math.max(8, Math.floor(R / hz(m) - damp)), f = R / (P + damp), n = Math.floor(len * R), d = new Float32Array(n), ex = new Float32Array(P), rho = .001 ** (1 / (f * dec)); let l = 0;
  for (let i = 0; i < P; i++) { l += (1 - soft) * (rnd() - l); ex[i] = l; } const q = Math.max(1, Math.round(P * pick)); let mean = 0; for (let i = 0; i < P; i++) { d[i] = ex[i] - ex[(i + P - q) % P]; mean += d[i] / P; } for (let i = 0; i < P; i++) d[i] -= mean;
  for (let i = P; i < n; i++) { let x = rho * ((1 - damp) * d[i - P] + damp * (i > P ? d[i - P - 1] : 0)); if (buzz && x > .32) x -= buzz * (x - .32); d[i] = x; }
  for (let i = 0; i < 900 && i < n; i++) d[n - 1 - i] *= i / 900; return { d: top(d, .8), f };
}
// たたく・ひびく音: 高さの違う成分 [倍率, 大きさ, 減る秒数] を重ねる
function modal(f, parts, len, { click = 0, bend = 0 } = {}) {
  const n = Math.floor(len * R), d = new Float32Array(n);
  for (const [r, a, dec] of parts) { if (r * f > 14500) continue; let x = 0; for (let i = 0; i < n; i++) { const t = i / R; x += r * f * (1 + bend * Math.exp(-t / .03)) / R; d[i] += a * Math.exp(-t * 6.9 / dec) * SIN[((x - Math.floor(x)) * 4096) | 0]; } }
  let l = 0; if (click) for (let i = 0; i < 900; i++) { l += .5 * (rnd() - l); d[i] += click * l * Math.exp(-i / 130); }
  for (let i = 0; i < 40; i++) d[i] *= i / 40; for (let i = 0; i < 600; i++) d[n - 1 - i] *= i / 600; return { d: top(d, .85), f };
}
// 雑音を高い側・低い側で切って減らす
function noise(len, dec, lo, hi, a = 0) { const n = Math.floor(len * R), d = new Float32Array(n); let l = 0, h = 0; const wl = Math.min(1, TAU * hi / R), wh = Math.min(1, TAU * lo / R); for (let i = 0; i < n; i++) { l += wl * (rnd() - l); h += wh * (l - h); const t = i / R; d[i] = (l - h) * Math.exp(-t * 6.9 / dec) * (a ? Math.min(1, t / a) : 1); } for (let i = 0; i < 300; i++) d[n - 1 - i] *= i / 300; return d; }
const mix = (...x) => { const d = new Float32Array(Math.max(...x.map(([a]) => a.length))); for (const [a, g, at = 0] of x) { const s = Math.floor(at * R); for (let i = 0; i < a.length && i + s < d.length; i++) d[i + s] += a[i] * g; } return { d: top(d, .9) }; };
const metal = (len, dec, base) => modal(base, [1, 1.34, 1.48, 1.79, 2.13, 2.57, 3.01, 3.42, 4.1, 5.3].map((r, i) => [r, .6 + (i % 3) * .2, dec * (1 - i * .05)]), len).d;

const horn = (peak, wide, tilt) => (k, f) => (f < peak ? (f / peak) ** .55 : 1 / (1 + ((f - peak) / wide) ** 2)) * k ** -tilt;
const body = f => .55 + 1.1 * bump(f, 480, 240) + .9 * bump(f, 1250, 420) + .8 * bump(f, 2900, 800); // 胴のひびき
const PITCHED = {
  trumpet: m => sustain(m, { spec: horn(1350, 1500, .12), atk: .011, late: 3.2, over: .42, scoop: .035, puff: .1, puffF: 4 }),
  mute: m => sustain(m, { spec: (k, f) => .12 / k + bump(f, 1750, 620) + .5 * bump(f, 3300, 700), atk: .014, late: 1.5, over: .3, scoop: .03, puff: .06 }), // 弱音器つき
  bone: m => sustain(m, { spec: horn(620, 900, .2), atk: .017, late: 3, over: .35, scoop: .045, puff: .08 }),
  strings: m => sustain(m, { spec: (k, f) => body(f) / k ** 1.05, atk: .055, late: .5, over: 0, soft: 1 }),
  flute: m => sustain(m, { spec: k => [0, 1, .42, .2, .07, .035, .015][k] || 0, atk: .028, late: 1, over: .12, puff: .3, puffF: 2.4 }),
  pipe: m => sustain(m, { spec: k => [0, 1, .16, .24, .05, .06, .02][k] || 0, atk: .014, late: 1, over: .2, scoop: .05, puff: .22, puffF: 3 }), // 横笛・たて笛
  reed: m => sustain(m, { spec: (k, f) => (k % 2 ? 1 : .5) / k ** .75 * (.5 + bump(f, 1100, 700)), atk: .02, late: .6, over: .1, soft: 1 }), // アコーディオン
  sax: m => sustain(m, { spec: (k, f) => (1 / k ** .55) * (.35 + bump(f, 700, 350) + .9 * bump(f, 1500, 500) + .45 * bump(f, 2800, 700)), atk: .016, late: 1.4, over: .25, scoop: .05, puff: .16, puffF: 3 }),
  clari: m => sustain(m, { spec: (k, f) => (k % 2 ? 1 : .07 + f / 9000) / k ** 1.1, atk: .022, late: .8, over: .08, puff: .08 }),
  oboe: m => sustain(m, { spec: (k, f) => .25 / k + bump(f, 1150, 380) + .6 * bump(f, 2900, 600), atk: .018, late: .6, over: .1, puff: .04 }),
  frhorn: m => sustain(m, { spec: horn(420, 480, .3), atk: .03, late: 2.6, over: .2, scoop: .03 }),
  tuba: m => sustain(m, { spec: horn(230, 330, .3), atk: .018, late: 2, over: .35, scoop: .04, puff: .08 }),
  organ: m => sustain(m, { spec: k => [0, .8, 1, .5, .55, 0, .3, 0, .35][k] || 0, atk: .004, late: 0, over: .25 }),
  egtr: m => { const r = sustain(m, { spec: k => k ** -.7, atk: .003, late: .3, over: .5, soft: 1 }); for (let i = 0; i < r.d.length; i++) r.d[i] = Math.tanh(r.d[i] * 6) * .24; return r; }, // ひずませたエレキギター
  harp: m => string(m, { dec: 2, damp: .5, len: 1.4, pick: .3, soft: .5 }),
  pizz: m => string(m, { dec: .5, damp: .5, len: .5, pick: .22, soft: .45 }),
  banjo: m => string(m, { dec: .7, damp: .22, len: .7, pick: .06, soft: 0 }),
  steel: m => modal(hz(m), [[1, 1, .9], [2, .7, .6], [3.01, .35, .4], [4.05, .2, .25]], .9, { click: .12, bend: .015 }), // スチールドラム
  bass: m => string(m, { dec: 2.2, damp: .5, len: 1.1, pick: .2, soft: .62 }),
  guitar: m => string(m, { dec: 1.6, damp: .45, len: 1.2, pick: .12, soft: .35 }),
  koto: m => string(m, { dec: 2.4, damp: .28, len: 1.5, pick: .07, soft: .15 }),
  shami: m => string(m, { dec: .9, damp: .3, len: .9, pick: .05, soft: .05, buzz: .5 }), // 三味線・三線
  piano: m => { const f = hz(m), k = Math.min(14, Math.floor(12000 / f)), b = 1.4 * 2 ** ((60 - m) / 24); return modal(f, Array.from({ length: k }, (_, i) => { const n = i + 1; return [n * Math.sqrt(1 + .0001 * n * n), n ** -1.15 * (n === 7 ? .4 : 1), 3 * b / (1 + n * .22)]; }), 1.5, { click: .25 }); },
  bell: m => modal(hz(m), [[1, 1, 1.8], [2, .16, .9], [2.76, .5, .8], [5.4, .3, .35], [8.9, .14, .15]], 1.5, { click: .12 }),
  mallet: m => modal(hz(m), [[1, 1, .7], [3.98, .45, .2], [9.9, .2, .08]], .6, { click: .35 }), // 木琴
  timp: m => modal(hz(m), [[1, 1, 1.4], [1.5, .55, 1], [1.99, .35, .8], [2.44, .2, .5], [.5, .15, .3]], 1.4, { click: .5, bend: .04 }),
};
const DRUMS = {
  kick: () => mix([modal(52, [[1, 1, .38]], .4, { bend: 3.2, click: .5 }).d, 1], [noise(.03, .025, 1500, 6000), .3]),
  snare: () => mix([modal(188, [[1, 1, .16], [1.72, .7, .12], [2.6, .3, .07]], .3, { bend: .3 }).d, .5], [noise(.3, .24, 1400, 9000), 1.1], [noise(.03, .02, 3000, 12000), .8]),
  hat: () => mix([metal(.09, .07, 3100), .5], [noise(.09, .06, 7000, 15000), 1.4]),
  open: () => mix([metal(.4, .36, 3100), .5], [noise(.4, .34, 6500, 15000), 1.3]),
  crash: () => mix([metal(2, 1.9, 2300), .28], [noise(2, 1.7, 3500, 14000, .003), 1.5], [noise(.4, .3, 900, 5000), .6]),
  rise: () => { const c = noise(1.2, 2.2, 4000, 14000); c.reverse(); return { d: top(c, .7) }; }, // だんだん大きくなるシンバル
  clap: () => mix([noise(.02, .02, 900, 3500), 1], [noise(.02, .02, 900, 3500), .9, .011], [noise(.2, .14, 900, 3800), 1, .023]),
  taiko: () => mix([modal(78, [[1, 1, .7], [1.59, .5, .35], [2.14, .3, .2]], .8, { bend: .5, click: .9 }).d, 1], [noise(.05, .04, 300, 2500), .6]),
  rim: () => modal(820, [[1, 1, .07], [1.7, .7, .05], [3.1, .4, .03]], .12, { click: .5 }),
  tamb: () => mix([metal(.2, .15, 6100), .5], [noise(.16, .12, 6000, 15000), .8], [metal(.12, .09, 7300), .4, .018]),
  shaker: () => ({ d: top(noise(.09, .1, 5000, 13000, .025), .7) }),
  conga: () => modal(205, [[1, 1, .26], [1.55, .4, .12], [2.3, .2, .07]], .32, { click: .6, bend: .12 }),
  bongo: () => modal(390, [[1, 1, .13], [1.6, .4, .07]], .18, { click: .6, bend: .1 }),
  cowbell: () => modal(562, [[1, .8, .22], [1.504, 1, .2], [2.7, .3, .08]], .28, { click: .2 }),
  wood: () => modal(1150, [[1, 1, .08], [2.4, .4, .04]], .12, { click: .3 }),
  wood2: () => modal(860, [[1, 1, .09], [2.4, .4, .04]], .13, { click: .3 }),
  tri: () => modal(4300, [[1, .6, 1.2], [1.47, 1, 1], [2.1, .5, .7]], 1.1),
  gong: () => modal(148, [[1, 1, 2.6], [1.41, .8, 2.3], [2.09, .7, 2], [2.73, .6, 1.6], [3.9, .5, 1.2], [5.7, .35, .8], [8.3, .2, .5]], 2.4, { bend: -.03, click: .2 }),
  tom: () => modal(120, [[1, 1, .4], [1.6, .35, .2]], .5, { bend: .6, click: .5 }),
  sleigh: () => mix([metal(.16, .13, 5200), .8], [noise(.14, .1, 7000, 15000), .5]),
  kane: () => modal(1980, [[1, 1, .3], [1.52, .7, .22], [2.4, .5, .15], [3.7, .3, .1]], .35, { click: .3 }),
};
export const LIST = Object.keys(PITCHED);
const bank = new Map();
export function get(ac, name, m = 60) {
  const p = PITCHED[name], z = p ? Math.round(m / 3) * 3 : 0, k = name + z; let q = bank.get(k);
  if (!q) { const r = p ? p(z) : DRUMS[name](), b = ac.createBuffer(1, r.d.length, R); b.getChannelData(0).set(r.d); q = { b, f: r.f, loop: r.loop }; bank.set(k, q); }
  return q;
}
// ホールのひびき（左右で少し違う、消えていく雑音）
let room = null;
export function hall(ac) {
  if (room?.sampleRate === ac.sampleRate) return room; const S = ac.sampleRate, n = Math.floor(1.5 * S); room = ac.createBuffer(2, n, S);
  for (let c = 0; c < 2; c++) { const d = room.getChannelData(c); let l = 0; for (let i = 0; i < n; i++) { const t = i / S; l += (.75 * Math.exp(-t * 1.6) + .06) * (rnd() - l); d[i] = t < .012 ? 0 : l * Math.exp(-t * 5); } for (const [t, g] of [[.013, .5], [.021, .36], [.034, .3], [.047, .2]]) d[Math.floor((t + c * .004) * S)] += g; }
  return room;
}
