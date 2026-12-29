// BGMの検査（実際のゲーム画面）: 画面に触れて音が出るか、曲が替わったら前の曲が消えるか、重い画面でも遅れないか
import { serve, browser, sleep } from './cdp.mjs';
const s = await serve(), b = await browser(); let bad = 0; const ok = (c, m) => { console.log(c ? 'OK' : 'NG', m); if (!c) bad++; };
try {
  const p = await b.page(s.url + '/web/index.html'); await sleep(2500);
  // 出口の手前で音の大きさを測る
  await p.ev(`(() => { const C = AudioContext.prototype, f = C.createDynamicsCompressor; C.createDynamicsCompressor = function () { const c = f.call(this); if (window.A) return c; const a = this.createAnalyser(); a.fftSize = 32768; c.connect(a); window.A = this; window.loud = () => { const d = new Float32Array(a.fftSize); a.getFloatTimeDomainData(d); return Math.sqrt(d.reduce((s, x) => s + x * x, 0) / d.length); }; return c; }; })()`);
  await p.tap(5, 5); await sleep(2500);
  ok(await p.ev('A.state') === 'running', '画面に触れると音が動きだす'); ok(await p.ev('loud()') > .005, 'タイトル曲が鳴る ' + await p.ev('loud().toFixed(3)'));
  const names = await p.ev(`import('./js/music.js').then(m => Object.keys(m.SONGS))`);
  for (const n of names) { await p.ev(`import('./js/audio.js').then(m => m.bgm('${n}'))`); await sleep(1700); const v = await p.ev('loud()'); ok(v > .005 && v < .5, n + ' ' + v.toFixed(3)); }
  await p.ev(`(() => { const t = performance.now(); while (performance.now() - t < 1500); })()`); await sleep(1300); ok(await p.ev('loud()') > .005, '画面が1.5秒固まっても続きから鳴る');
  await p.ev(`import('./js/audio.js').then(m => m.bgm(null))`); await sleep(1500); ok(await p.ev('loud()') < .0005, '止めると残らず消える ' + await p.ev('loud()'));
  ok(!p.errs.length, 'エラーなし ' + p.errs.join(' '));
} finally { await b.close(); s.close(); } process.exit(bad ? 1 : 0);
