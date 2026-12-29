// 楽器の検査: 音程のずれ、くり返しのつなぎ目の雑音、旋律の聞こえやすさ、作る時間  node test/inst.mjs
import { serve, browser, sleep } from './cdp.mjs';
const sv = await serve(), b = await browser(); let bad = 0; const ng = m => { bad++; console.log('NG', m); };
try {
  const p = await b.page(sv.url + '/web/icons/icon-192.png'); await sleep(800);
  const r = await p.ev(`(async () => {
    const I = await import('/web/js/inst.js'), M = await import('/web/js/music.js'), R = 32000, ac = new OfflineAudioContext(2, 100, R), out = { tune: {}, seam: {}, warm: {}, lead: {} };
    // 作る時間（まだ何も作っていない状態で、曲順に）
    for (const s in M.SONGS) { let mx = 0, sum = 0; for (let i = 0; i < M.SONGS[s].len;) { const t = performance.now(); i = M.warm(ac, s, i, 5); const d = performance.now() - t; mx = Math.max(mx, d); sum += d; } out.warm[s] = [Math.round(sum), Math.round(mx)]; }
    for (const n of I.LIST) for (const m of [48, 60, 72, 84]) {
      if (n === 'timp' && m > 60) continue; const q = I.get(ac, n, m), d = q.b.getChannelData(0), z = Math.round(m / 3) * 3, st = q.loop ? Math.round(q.loop[0] * R) : 2000, P0 = R / q.f, N = Math.min(d.length - st - 3 * P0 - 5, 3000);
      if (q.loop) { const a = Math.round(q.loop[0] * R), e = Math.round(q.loop[1] * R); let pk = 0; for (const x of d) pk = Math.max(pk, Math.abs(x)); out.seam[n] = Math.max(out.seam[n] || 0, +(Math.abs(d[a] - d[e]) / pk).toFixed(3)); }
      if (['timp', 'bell', 'mallet', 'steel'].includes(n)) continue; let best = -9, bl = 0; const c = l => { let s = 0, x = 0, y = 0; const f = Math.floor(l), g = l - f; for (let i = st; i < st + N; i++) { const v = d[i + f] * (1 - g) + d[i + f + 1] * g; s += d[i] * v; x += d[i] * d[i]; y += v * v; } return s / Math.sqrt(x * y); };
      for (let l = P0 * .94; l < P0 * 1.06; l += P0 * .001) { const v = c(l); if (v > best) { best = v; bl = l; } } const cent = Math.round(1200 * Math.log2(R / bl / q.f)); if (Math.abs(cent) > 8) (out.tune[n] ||= []).push([m, cent, +best.toFixed(2)]);
    }
    // 旋律だけ・ほかだけの大きさ（1拍ごとに比べた中央値 dB）
    for (const s in M.SONGS) {
      const S = M.SONGS[s], e = 15 / S.bpm, bars = Math.min(20, S.len / 16), lv = [];
      for (const solo of [1, 0]) { const oc = new OfflineAudioContext(2, Math.ceil((bars * 16 * e + .5) * R), R), B = M.band(oc, oc.destination); for (const k of ['lead', 'harm', 'low2', 'pad', 'pad2', 'comp', 'arp', 'low', 'drum', 'hat']) if ((k === 'lead') !== !!solo) B[k].gain.value = 0;
        const put = b => { for (let i = b * 16; i < b * 16 + 16; i++) M.play(B, s, i, .1 + i * e); }; put(0); for (let b = 1; b < bars; b++) oc.suspend(b * 16 * e).then(() => { put(b); oc.resume(); }); const a = (await oc.startRendering()).getChannelData(0), w = Math.round(4 * e * R), v = []; let h = 0;
        for (let i = 0; i + w < a.length; i += w) { let x = 0, l = 0; for (let j = i; j < i + w; j++) { const hp = a[j] - l; l += .06 * (a[j] - l); x += hp * hp; } v.push(10 * Math.log10(x / w + 1e-12)); } lv.push(v); }
      const df = lv[0].map((x, i) => x > -60 ? x - lv[1][i] : null).filter(x => x !== null).sort((a, b) => a - b); out.lead[s] = +df[df.length >> 1].toFixed(1);
    }
    out.n = I.LIST.length; return out; })()`);
  console.log(JSON.stringify(r)); if (Object.keys(r.tune).length) ng('音程'); for (const k in r.seam) if (r.seam[k] > .06) ng('つなぎ目 ' + k); for (const k in r.lead) if (r.lead[k] < -7) ng('旋律が小さい ' + k + r.lead[k]);
} finally { await b.close(); sv.close(); } process.exit(bad ? 1 : 0);
