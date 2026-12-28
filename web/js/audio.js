// 音楽と効果音。すべてその場で合成するオリジナル曲（音声ファイルなし）
let ac = null, master, bgmG, seG, noise;
let song = null, step = 0, nextT = 0, timer = 0, want = null;
export const vol = { bgm: 0.6, se: 0.8 };

// 旋律は「音階の何番目.長さ（8分音符の数）」。r は休み
const YONA = [0, 2, 4, 7, 9], RYU = [0, 4, 5, 7, 11], KUMOI = [0, 2, 3, 7, 9], HIRA = [0, 2, 3, 7, 8];
const SONGS = {
  title: { bpm: 138, key: 62, sc: YONA, lead: 'square', ch: [0, 0, 5, 7, 9, 5, 7, 7, 0, 4, 5, 2, 7, 5, 7, 0], swing: 0,
    mel: '5.1 5.1 r.1 7.1 6.2 5.2 3.1 4.1 5.2 r.2 3.2 4.1 4.1 r.1 6.1 5.2 4.2 5.3 3.1 2.4 6.1 7.1 6.1 5.1 7.2 9.2 8.1 7.1 5.2 6.4 7.2 5.1 6.1 8.2 7.2 7.6 r.2 5.1 5.1 r.1 7.1 6.2 5.2 8.1 7.1 9.2 r.2 7.2 8.1 7.1 6.1 5.1 6.2 4.2 5.1 6.1 7.2 6.4 9.2 7.1 8.1 6.2 7.2 5.1 7.1 6.1 5.1 4.2 6.2 5.2 6.2 7.1 6.1 4.2 5.6 r.2' },
  s0: { bpm: 116, key: 65, sc: YONA, lead: 'tri', ch: [0, 5, 0, 7, 9, 5, 7, 0], swing: .12,
    mel: '7.3 5.1 6.2 5.2 4.2 5.1 6.1 4.4 5.3 3.1 5.2 7.2 6.6 r.2 9.3 8.1 7.2 5.2 6.1 7.1 6.2 4.4 6.2 7.1 6.1 4.2 6.2 5.6 r.2' },
  s1: { bpm: 126, key: 60, sc: RYU, lead: 'pluck', ch: [0, 0, 5, 7, 0, 5, 7, 0], swing: .18,
    mel: '5.1 6.1 7.2 8.1 7.1 6.2 5.2 8.2 7.4 6.1 7.1 8.2 9.1 8.1 7.2 8.6 r.2 10.2 9.1 8.1 9.2 7.2 7.1 8.1 7.1 6.1 7.4 8.2 7.1 6.1 5.2 4.2 5.6 r.2' },
  s2: { bpm: 104, key: 62, sc: KUMOI, lead: 'tri', ch: [0, 5, 0, 7, 3, 5, 7, 0], swing: .1,
    mel: '5.2 7.2 8.3 7.1 6.2 4.2 6.4 5.1 6.1 7.2 5.2 4.2 3.6 r.2 7.2 9.2 10.3 9.1 8.2 6.2 8.4 7.1 8.1 7.1 6.1 4.2 3.2 5.6 r.2' },
  s3: { bpm: 96, key: 67, sc: YONA, lead: 'bell', ch: [0, 9, 5, 7, 0, 9, 7, 0], swing: 0,
    mel: '5.4 7.2 6.2 5.2 4.2 5.4 6.2 5.1 4.1 3.2 4.2 6.6 r.2 7.4 9.2 8.2 7.2 5.2 7.4 6.2 7.1 6.1 4.2 6.2 5.6 r.2' },
  wind: { bpm: 150, key: 57, sc: HIRA, lead: 'square', ch: [0, 0, 8, 7, 0, 0, 8, 7], swing: 0,
    mel: '5.1 5.1 8.1 5.1 9.2 8.2 7.1 7.1 5.1 7.1 8.4 6.1 6.1 9.1 6.1 10.2 9.2 8.1 7.1 6.1 5.1 7.4 5.1 5.1 8.1 5.1 9.2 8.2 10.1 9.1 8.1 7.1 8.4 6.2 9.2 8.2 6.2 7.1 6.1 5.1 4.1 5.4' },
  fest: { bpm: 148, key: 64, sc: YONA, lead: 'flute', ch: [0, 0, 7, 0, 5, 0, 7, 0], swing: .3, taiko: 1,
    mel: '7.2 7.1 8.1 9.2 7.2 8.1 9.1 8.1 7.1 5.4 6.2 6.1 7.1 8.2 6.2 7.1 8.1 7.1 6.1 5.4 10.2 9.1 8.1 9.4 7.1 8.1 9.1 7.1 8.4 6.1 7.1 8.1 6.1 7.2 6.2 5.2 5.1 5.1 5.2 r.2' },
  win: { bpm: 156, key: 65, sc: YONA, lead: 'square', ch: [0, 5, 7, 0, 9, 5, 7, 0], swing: 0, taiko: 1,
    mel: '7.1 7.1 7.1 8.1 9.2 10.2 9.1 8.1 9.1 7.1 8.4 6.1 6.1 8.1 9.1 8.2 7.2 9.3 8.1 7.4 10.1 10.1 9.1 10.1 12.2 10.2 9.1 8.1 9.1 10.1 8.4 9.1 8.1 7.1 6.1 8.2 9.2 10.6 r.2' },
};
for (const s of Object.values(SONGS)) {
  s.notes = []; let t = 0;
  for (const k of s.mel.split(' ')) { const [d, n] = k.split('.'); if (d !== 'r') s.notes.push([t, s.key + s.sc[d % 5] + 12 * Math.floor(d / 5) - 12, +n]); t += +n; }
  s.len = Math.ceil(t / 8) * 8;
}

export function unlock() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); master = ac.createDynamicsCompressor(); master.connect(ac.destination);
    bgmG = ac.createGain(); seG = ac.createGain(); bgmG.connect(master); seG.connect(master); setVol();
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state !== 'running') ac.resume?.().catch(() => { });
  if (want && song !== want) bgm(want);
}
export function setVol() { if (!ac) return; bgmG.gain.value = vol.bgm * 0.32; seG.gain.value = vol.se * 0.6; }
document.addEventListener('visibilitychange', () => { if (!ac) return; document.hidden ? ac.suspend() : ac.resume(); });

const hz = m => 440 * 2 ** ((m - 69) / 12);
function tone(out, t, f, dur, type, g, { a = .005, slide = 0, vib = 0 } = {}) {
  const o = ac.createOscillator(), v = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, f * slide), t + dur);
  if (vib) { const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 5.5; lg.gain.value = f * vib; l.connect(lg).connect(o.frequency); l.start(t); l.stop(t + dur + .1); }
  v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t + a); v.gain.exponentialRampToValueAtTime(.0008, t + dur); o.connect(v).connect(out); o.start(t); o.stop(t + dur + .05);
}
function hiss(out, t, dur, g, f = 6000, q = .7, type = 'bandpass', to = 0) {
  const s = ac.createBufferSource(), b = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = noise; s.loop = true; b.type = type; b.frequency.setValueAtTime(f, t); if (to) b.frequency.exponentialRampToValueAtTime(to, t + dur); b.Q.value = q;
  v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(.0008, t + dur); s.connect(b).connect(v).connect(out); s.start(t, Math.random() * .5); s.stop(t + dur + .05);
}
function lead(kind, t, m, d) {
  const f = hz(m);
  if (kind === 'square') { tone(bgmG, t, f, d * .95, 'square', .16); tone(bgmG, t, f * 1.004, d * .9, 'triangle', .2); }
  else if (kind === 'pluck') { tone(bgmG, t, f, Math.min(.5, d * 1.2), 'sawtooth', .16, { a: .002 }); tone(bgmG, t, f * 2, .12, 'triangle', .14, { a: .002 }); }
  else if (kind === 'bell') { tone(bgmG, t, f, d * 1.6, 'sine', .3); tone(bgmG, t, f * 3, d * .7, 'sine', .07); }
  else if (kind === 'flute') { tone(bgmG, t, f, d * .98, 'sine', .3, { a: .03, vib: .006 }); tone(bgmG, t, f * 2, d * .8, 'triangle', .08, { a: .03 }); hiss(bgmG, t, .06, .05, f * 2, 3); }
  else { tone(bgmG, t, f, d * 1.05, 'triangle', .34, { a: .012 }); tone(bgmG, t, f * 2, d * .5, 'sine', .06); }
}
function tick() {
  if (!song) return; const S = SONGS[song], e = 30 / S.bpm;
  while (nextT < ac.currentTime + .25) {
    const i = step % S.len, bar = Math.floor(i / 8) % S.ch.length, b = i % 8, root = S.key + S.ch[bar] - 24, t = nextT + (b % 2 ? e * S.swing : 0);
    for (const n of S.notes) if (n[0] === i) lead(S.lead, t, n[1], n[2] * e);
    if (b % 4 === 0) tone(bgmG, t, hz(root + (b ? 7 : 0)), e * 2.4, 'triangle', .36);
    if (b % 2 === 1) for (const x of [12, 16, 19]) { const sc = (S.ch[bar] + x) % 12; const m = [0, 2, 4, 5, 7, 9, 11].includes((sc + 12) % 12) || S.sc !== YONA ? x : x - 1; if (S.sc === YONA || S.sc === RYU || x !== 16) tone(bgmG, t, hz(root + m), e * .7, 'sine', .06); }
    if (S.taiko) { if ([0, 3, 4, 6].includes(b)) tone(bgmG, t, b ? 110 : 82, .22, 'sine', b ? .35 : .6, { slide: .6 }); if (b % 2 === 1) hiss(bgmG, t, .04, .1, 4200, 4); }
    else { if (b === 0) tone(bgmG, t, 95, .14, 'sine', .4, { slide: .5 }); if (b === 4) hiss(bgmG, t, .09, .13, 1900); if (b % 2 === 0) hiss(bgmG, t, .03, .06, 8000); }
    step++; nextT += e;
  }
}
export function bgm(name) {
  want = name; if (!ac || ac.state === 'closed') return; if (song === name) return;
  song = name; step = 0; nextT = ac.currentTime + .08; clearInterval(timer); if (name) timer = setInterval(tick, 60);
}

export function se(n, len = 1) {
  if (!ac || ac.state !== 'running') return; const t = ac.currentTime, T = (m, at, d, ty = 'square', g = .22, o) => tone(seG, t + at, hz(m), d, ty, g, o);
  switch (n) {
    case 'tap': T(84, 0, .06, 'triangle', .3); break;
    case 'back': T(72, 0, .07, 'triangle', .3); break;
    case 'roll': for (let i = 0; i < 9; i++) hiss(seG, t + i * .07 + Math.random() * .02, .04, .5, 1400 + Math.random() * 1200, 5); break;
    case 'dice': T(79, 0, .08); T(86, .07, .22); break;
    case 'step': hiss(seG, t, .05, .35, 900, 2); hiss(seG, t + .09, .05, .28, 700, 2); break;
    case 'wave': hiss(seG, t, .28, .25, 500, 1, 'bandpass', 1400); break;
    case 'coin': T(88, 0, .07); T(93, .06, .3); break;
    case 'bigcoin': [81, 85, 88, 93, 97].forEach((m, i) => T(m, i * .06, .25)); break;
    case 'lose': T(64, 0, .16, 'sawtooth', .16); T(60, .15, .16, 'sawtooth', .16); T(55, .3, .4, 'sawtooth', .16, { slide: .85 }); break;
    case 'ticket': hiss(seG, t, .12, .3, 3000, 1, 'bandpass', 7000); T(91, .1, .16, 'triangle', .3); break;
    case 'stamp': tone(seG, t, 140, .16, 'sine', .9, { slide: .4 }); hiss(seG, t, .06, .4, 1200, 1); break;
    case 'warp': tone(seG, t, 300, .6, 'triangle', .3, { slide: 4 }); break;
    case 'wind': hiss(seG, t, 1.1, .6, 400, 1.2, 'bandpass', 1800); tone(seG, t, 220, .9, 'sine', .16, { slide: 2, vib: .05 }); break;
    case 'turn': T(76, 0, .1, 'triangle', .35); T(83, .1, .22, 'triangle', .35); break;
    case 'whistle': [0, .32].forEach((a, i) => [74, 78, 81].forEach(m => tone(seG, t + a, hz(m), i ? .7 : .22, 'square', .07, { a: .03 }))); break;
    case 'fanfare': [[69, 0], [69, .13], [69, .26], [74, .39], [73, .65], [74, .78], [78, .91]].forEach(([m, a], i) => { const d = i === 6 ? .9 : i === 3 ? .24 : .11; T(m, a, d); T(m - 5, a, d, 'triangle', .22); }); break;
    case 'boom': tone(seG, t, 160, .5, 'sine', .5, { slide: .3 }); hiss(seG, t, .7, .35, 2500, .5, 'lowpass', 300); break;
    case 'tick': T(96, 0, .03, 'triangle', .16); break;
    case 'drum': for (let a = 0; a < len; a += .055) { const g = .12 + .3 * a / len; hiss(seG, t + a, .06, g, 1700, .8); if (Math.round(a / .055) % 2 === 0) tone(seG, t + a, 170, .06, 'triangle', g * .7); } break;
    case 'cymbal': hiss(seG, t, 1.5, .55, 7000, .4, 'highpass'); tone(seG, t, 90, .35, 'sine', .8, { slide: .5 }); break;
    case 'cheer': for (let i = 0; i < 7; i++) { hiss(seG, t + i * .16, .9, .13, 900 + i % 3 * 500, 1.6); if (i % 2) tone(seG, t + i * .13, 700 + i * 60, .35, 'sine', .05, { a: .08, slide: 1.5 }); } break;
    case 'month': T(81, 0, .3, 'sine', .3); break;
  }
}
