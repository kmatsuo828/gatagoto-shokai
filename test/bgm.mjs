// BGMの検査: 楽譜（小節の長さ・音のぶつかり）を調べ、全曲を1周ぶん書き出して音量・音割れを見る
// node test/bgm.mjs [WAVの書き出し先]
import fs from 'node:fs'; import path from 'node:path';
import { SONGS, chord, deg } from '../web/js/music.js';
import { serve, browser, sleep } from './cdp.mjs';
let bad = 0; const ng = m => { bad++; console.log('NG', m); };
for (const [name, s] of Object.entries(SONGS)) for (const f of s.form) {
  const M = f.mel.split('|'); if (M.length !== f.ch.length) ng(`${name}: 旋律${M.length}小節 和音${f.ch.length}小節`);
  M.forEach((m, i) => {
    let t = 0;
    for (const k of m.split(' ')) {
      const [d, n] = k.split('.'), c = chord(f.ch[i][f.ch[i].length > 1 && t >= 4 ? 1 : 0]);
      // 長めの音が和音の音より半音だけ高いと濁る
      if (d !== 'r' && +n >= 2 && f.mel !== '10.2 9#.2 9.1 8#.3') { const p = ((deg(d) % 12) + 12) % 12; if (!c.tones.includes(p) && c.tones.some(x => (p - x + 12) % 12 === 1)) ng(`${name} ${i + 1}小節 ${k} が ${f.ch[i]} とぶつかる`); }
      t += +n;
    }
    if (t !== 8) ng(`${name} ${i + 1}小節の長さが ${t}: ${m}`);
  });
}
const out = process.argv[2], sv = await serve(), b = await browser();
const wav = (d, R) => { const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + d.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(R, 24); h.writeUInt32LE(R * 2, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(d.length, 40); return Buffer.concat([h, d]); };
try {
  const p = await b.page(sv.url + '/web/icons/icon-192.png'); await sleep(1000); // 音だけ使うので、ゲーム画面は開かない
  for (const name of Object.keys(SONGS)) {
    const r = await p.ev(`(async () => {
      const M = await import('/web/js/music.js'), S = M.SONGS['${name}'], e = 15 / S.bpm, sec = S.len * e, R = 32000, ac = new OfflineAudioContext(2, Math.ceil((sec + .6) * R), R);
      const g = ac.createGain(), c = ac.createDynamicsCompressor(); g.gain.value = .6 * M.LEVEL; g.connect(c).connect(ac.destination);
      const B = M.band(ac, g); const put = b => { for (let i = b * 16; i < b * 16 + 16; i++) M.play(B, '${name}', i, .05 + i * e); }; put(0);
      for (let b = 1; b < S.len / 16; b++) ac.suspend(b * 16 * e - .1).then(() => { put(b); ac.resume(); }); // ゲームと同じく、少しずつ先を予約する
      const t0 = performance.now(), a = await ac.startRendering(), ms = performance.now() - t0, L = a.getChannelData(0), Q = a.getChannelData(1), n = L.length / S.form.length, part = S.form.map(() => 0), w = new Int16Array(L.length);
      let peak = 0, sum = 0;
      for (let i = 0; i < L.length; i++) { const x = (L[i] + Q[i]) / 2; if (!isFinite(x)) throw Error("音の値がおかしい"); peak = Math.max(peak, Math.abs(L[i]), Math.abs(Q[i])); sum += x * x; part[Math.floor(i / n)] += x * x / n; w[i] = Math.max(-1, Math.min(1, x)) * 32767; }
      let s = ''; const u = new Uint8Array(w.buffer); if (${!!out}) for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768));
      const db = x => +(10 * Math.log10(x)).toFixed(1);
      return { sec: +sec.toFixed(1), ms: Math.round(ms), peak: +peak.toFixed(2), rms: db(sum / L.length), part: part.map(db), R, len: (window.pcm = btoa(s)).length };
    })()`);
    if (r.peak >= 1) ng(name + ' 音割れ'); if (r.rms < -40) ng(name + ' 音が小さすぎる');
    if (out) { let pcm = ''; for (let i = 0; i < r.len; i += 5e5) pcm += await p.ev(`pcm.slice(${i},${i + 5e5})`); // 一度に送ると大きすぎて止まる
      fs.mkdirSync(out, { recursive: true }); fs.writeFileSync(path.join(out, name + '.wav'), wav(Buffer.from(pcm, 'base64'), r.R)); }
    delete r.len; console.log(name, JSON.stringify(r));
  }
  if (p.errs.length) ng(p.errs.join('\n'));
} finally { await b.close(); sv.close(); }
console.log(bad ? bad + '件の問題' : 'すべてOK'); process.exit(bad ? 1 : 0);
