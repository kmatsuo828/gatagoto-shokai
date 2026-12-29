// 曲の切り替えの検査（実際の画面）: できごとの間だけ曲が替わり、終わると季節の曲が途中からつづくか。重さも測る
import { serve, browser, sleep } from './cdp.mjs';
const s = await serve(), b = await browser(); let bad = 0; const ok = (c, m) => { console.log(c ? 'OK' : 'NG', m); if (!c) bad++; };
try {
  const p = await b.page(s.url + '/web/index.html', { w: 390, h: 844, dpr: 1 }); await sleep(2500); await p.tap(5, 5);
  await p.ev(`import('./js/audio.js').then(m => { window.AU = m; return 0; })`); const st = () => p.ev('AU.playing()');
  await p.ev(`AU.bgm('s0')`); await sleep(6500); const a = await st();
  await p.ev(`AU.cue('luck')`); await sleep(1500); const c = await st(); ok(c.song === 'luck' && c.step < 60, '臨時収入の曲が頭から ' + JSON.stringify(c));
  await p.ev(`AU.cue(null),AU.cue('oops')`); await sleep(700); ok((await st()).song === 'oops', '次のできごとへそのまま移る');
  await p.ev(`AU.bgm('slump')`); await sleep(200); ok((await st()).song === 'oops', '途中で景気が変わっても、できごとの曲は切れない');
  await p.ev(`AU.bgm('s0'),AU.cue(null)`); await sleep(1100); const d = await st(); ok(d.song === 's0' && Math.abs(d.step - a.step) < 40 && d.step > 30, '季節の曲が途中からつづく ' + a.step + '→' + d.step);
  await p.ev(`AU.cue('gate')`); await sleep(300); await p.ev(`AU.bgm('title')`); await sleep(300); ok((await st()).song === 'title', 'タイトルへ戻ると、できごとの曲も終わる');
  // 重さ: スマホなみに遅くして、曲を鳴らしながら画面のコマ落ちを測る
  await p.c('Emulation.setCPUThrottlingRate', { rate: 4 }); await p.ev(`AU.bgm('boom')`); await sleep(3000);
  const f = await p.ev(`new Promise(r => { const v = []; let l = performance.now(); const g = t => { v.push(t - l); l = t; if (v.length < 240) requestAnimationFrame(g); else { v.sort((a, b) => a - b); r({ mid: +v[120].toFixed(1), p95: +v[228].toFixed(1), max: +v[239].toFixed(1) }); } }; requestAnimationFrame(g); })`); console.log('コマの間隔(ms・4倍遅い設定)', JSON.stringify(f));
  ok(!p.errs.length, 'エラーなし ' + p.errs.join(' '));
} finally { await b.close(); s.close(); } process.exit(bad ? 1 : 0);
