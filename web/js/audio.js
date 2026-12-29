// 音楽と効果音。すべてその場で合成する（音声ファイルなし）。曲の楽譜は music.js
import { SONGS, LEVEL, band, play, warm } from './music.js';
let ac = null, master, bgmG, seG, noise;
let song = null, step = 0, nextT = 0, timer = 0, now = null;
export const vol = { bgm: 0.6, se: 0.8 };

export function unlock() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC(); master = ac.createDynamicsCompressor(); master.connect(ac.destination);
    bgmG = ac.createGain(); seG = ac.createGain(); bgmG.connect(master); seG.connect(master); setVol();
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state !== 'running') ac.resume?.().catch(() => { });
  sync();
}
export function setVol() { if (!ac) return; bgmG.gain.value = vol.bgm * LEVEL; seG.gain.value = vol.se * 0.9; }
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
function tick() {
  if (!song || ac.state !== 'running') return; const e = 15 / SONGS[song].bpm;
  if (nextT < ac.currentTime) { const n = Math.ceil((ac.currentTime + .03 - nextT) / e); step += n; nextT += n * e; } // 画面が重くて遅れたら、拍を保ったまま先へ
  while (nextT < ac.currentTime + .5) {
    if ((made[song] || 0) <= Math.min(step + 16, SONGS[song].len - 1)) { nextT = Math.max(nextT, ac.currentTime + .06); return; } // 音がまだできていなければ、できるまで待つ
    play(now, song, step, nextT); step++; nextT += e;
  }
}
// 流す曲は2段。base＝ふだんの曲、over＝できごとの曲（終わると、ふだんの曲が途中からつづく）
let base = null, over = null, asOver = false, offT = 0; const mark = {};
function sync() {
  const w = over || base; if (!ac || ac.state === 'closed') return; if (song === w) { asOver = !!over && over !== base; return; }
  if (now) {
    const o = now.out, t = ac.currentTime; o.gain.cancelScheduledValues(t); o.gain.setValueAtTime(o.gain.value, t); o.gain.linearRampToValueAtTime(0, t + .12); setTimeout(() => o.disconnect(), 700); now = null;
    if (!asOver) mark[song] = Math.max(0, step - Math.round(Math.max(0, nextT - t) / (15 / SONGS[song].bpm))) & ~15; // いま聞こえている小節の頭
  }
  asOver = !!over; song = w; step = !asOver && mark[w] || 0; nextT = ac.currentTime + .1; clearInterval(timer);
  if (w) { now = band(ac, bgmG); if (step) { now.out.gain.setValueAtTime(.2, nextT); now.out.gain.linearRampToValueAtTime(1, nextT + .5); } timer = setInterval(tick, 60); warmUp(w); tick(); }
}
// fresh: 前の続きからでなく、頭から
export function bgm(name, fresh) {
  if (fresh && name !== base) delete mark[name];
  base = name; if (!name || name === 'title' || name === 'win') { clearTimeout(offT); over = null; delete mark[name]; } // 場面が大きく変わる時は、できごとの曲も終わり
  sync();
}
// 楽器の音は計算に少し時間がかかるので、手のすいた時に少しずつ作っておく。いま流す曲を先に
const made = {}; let warmT = 0, first = null;
function warmUp(name) {
  if (name) first = name; const left = Object.keys(SONGS).filter(x => (made[x] || 0) < SONGS[x].len), n = left.includes(first) ? first : left[0]; clearTimeout(warmT); if (!n) return;
  made[n] = warm(ac, n, made[n] || 0, 5); warmT = setTimeout(warmUp, n === song ? 4 : 40);
}
export const bgmName = () => base;
// できごとの曲。null で終わり。続けて次のできごとが来たら切れ目なくつなぐ
export function cue(name) {
  clearTimeout(offT); if (name) { over = name; sync(); } else if (over) offT = setTimeout(() => { over = null; sync(); }, 450);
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
export const playing = () => ({ song, step }); // 検査用
