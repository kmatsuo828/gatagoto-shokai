// CPの代打から自分の操作に戻せるか（1人プレイ・途中の記録・通信対戦の部屋主）: node test/auto.mjs
import { serve, browser, sleep } from './cdp.mjs';
const sv = await serve(), b = await browser(); let bad = 0; const ok = (c, m) => { console.log(c ? 'OK' : 'NG', m); if (!c) bad++; };
const T = (p, t) => p.ev(`(()=>{const e=[...document.querySelectorAll('.mask:not(.out) button')].find(x=>x.textContent.includes(${JSON.stringify(t)}));if(!e)return null;const r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return{x,y,top:e.contains(document.elementFromPoint(x,y))}})()`);
const begin = async (p, n = 1) => { await p.ev(`(()=>{const g=__gtg;g.start(g.newState({years:3,world:true,typhoon:true,events:3,players:[0,1,2,3].map(i=>({name:'社長'+i,ch:i,lv:2,kind:i<${n}?'human':'cpu'}))}));return 0})()`); await p.until('__gtg.stage.s && __gtg.stage.stopAsk', 40000); await sleep(500); for (let k = 0; k < 5; k++) { await p.ev(`(()=>{[...document.querySelectorAll('.mask:not(.out) .ok')].forEach(x=>x.click());return 0})()`); await sleep(250); } };
const auto = i => `__gtg.game.s.players[${i}].auto`;
try {
  for (const [w, h] of [[390, 844], [844, 390], [320, 568]]) {
    const p = await b.page(sv.url + '/web/index.html', { w, h, dpr: 1 }); await sleep(1500); await p.ev(`localStorage.setItem('gatagoto.seen','["main","move","shop"]')`); await p.c('Page.reload'); await sleep(2000); await begin(p);
    await p.click('#btnMenu'); await sleep(500); const c = await T(p, 'CPに代打'); await p.tap(c.x, c.y); await sleep(600); ok(await p.ev(auto(0)), `${w}x${h} 代打にできる`);
    // 代打中にメニューを開き、番が進んでも開いたままか
    let left = -1; for (let k = 0; k < 40 && left < 0; k++) { await p.click('#btnMenu'); await sleep(300); if (await T(p, '自分で操作する')) { const t = Date.now(), n = await p.ev('__gtg.game.s.pi'); left = 8000; while (Date.now() - t < 8000) { if (!await T(p, '自分で操作する')) { left = Date.now() - t; break; } await sleep(100); } } else await sleep(200); }
    ok(left === 8000, `メニューが開いていた時間 ${left}ms`);
    const hid = await p.ev(`(()=>{const e=document.querySelector('#autoOff button');if(!e||!e.offsetParent&&!e.getClientRects().length)return null;const r=e.getBoundingClientRect();return{x:r.x+r.width/2,y:r.y+r.height/2,r:[r.x,r.y,r.right,r.bottom].map(Math.round)}})()`); ok(!!hid, '代打中のボタンが見える ' + JSON.stringify(hid)); await p.shot(`shots/auto/${w}.png`);
    await p.ev(`(()=>{document.querySelectorAll('.mask .x').forEach(x=>x.click());return 0})()`); await sleep(700);
    if (hid) { let hit = 0, n = 0; for (let k = 0; k < 40; k++) { n++; hit += await p.ev(`!!document.querySelector('.mask')||!!document.elementFromPoint(${hid.x},${hid.y})?.closest('#autoOff')`) ? 1 : 0; await sleep(150); } ok(hit === n, `演出の間もボタンが一番上 ${hit}/${n}`); await p.shot(`shots/auto/${w}b.png`); await p.tap(hid.x, hid.y); await sleep(200); ok(!await p.ev(auto(0)), '1回押すと自分の操作に戻る'); await p.until('__gtg.stage.stopAsk && __gtg.game.s.pi === 0', 90000).then(() => ok(true, '次の自分の番で操作できる'), e => ok(false, e.message)); ok(await p.ev(`!document.querySelector('#autoOff button')`), 'ボタンが消える'); }
    ok(!p.errs.length, 'エラーなし ' + p.errs.join(' ')); if (!hid) break;
  }
  // 2人で1台: 2人とも代打にして、1人だけ戻す。代打のまま保存した記録は「つづきから」で自分の操作に戻る
  { const p = await b.page(sv.url + '/web/index.html', { w: 320, h: 568, dpr: 1 }); await sleep(1500); await begin(p, 2); await p.ev(`(()=>{__gtg.game.s.players[0].auto=__gtg.game.s.players[1].auto=true;__gtg.stage.stopAsk?.();return 0})()`); await p.until(`document.querySelectorAll('#autoOff button').length===2`, 20000); await sleep(400); await p.shot('shots/auto/2.png');
    await p.click('#autoOff [data-p="1"]'); await sleep(300); ok(await p.ev(auto(0)) && !await p.ev(auto(1)), '2人のうち1人だけ戻る'); await p.until('__gtg.game.s.pi === 1 && __gtg.stage.stopAsk', 90000); ok(true, '戻した人の番で止まって待つ');
    const sv1 = await p.ev(`JSON.parse(localStorage.getItem('gatagoto.save')).s.players.map(x=>x.auto)`); ok(sv1[0] === true, '代打のまま保存されている ' + sv1);
    await p.c('Page.reload'); await sleep(2500); await p.click('#cont'); await p.until('__gtg.stage.stopAsk', 40000); ok(!await p.ev('__gtg.game.s.players.some(x=>x.auto)') && await p.ev('__gtg.stage.mine(__gtg.game.s.pi)'), 'つづきから開くと自分で操作できる'); ok(!p.errs.length, 'エラーなし ' + p.errs.join(' ')); }
  // 通信対戦の部屋主
  { const A = await b.page(sv.url + '/web/index.html', { dpr: 1 }), B = await b.page(sv.url + '/web/index.html', { dpr: 1 }); await sleep(1500); for (const p of [A, B]) { await p.ev(`localStorage.setItem('gatagoto.seen','["main","move","shop"]')`); await p.c('Page.reload'); } await sleep(2500);
    await A.click('#online'); await sleep(400); await A.click('[data-r=host]'); const code = await A.until(`document.querySelector('.code b')?.textContent`, 25000); await B.click('#online'); await sleep(400); await B.click('[data-r=join]'); await sleep(400); await B.ev(`document.querySelector('#jc').value='${code}'`); await B.click('[data-a=ok]'); await A.until('!!__gtg.host.seats[1]', 25000); await sleep(500); await A.click('.go'); await A.until('__gtg.stage.stopAsk', 40000); await sleep(500);
    await A.click('#btnMenu'); await sleep(400); const c = await T(A, 'CPに代打'); await A.tap(c.x, c.y); await A.until(`!!document.querySelector('#autoOff button')`, 5000); await B.until('__gtg.stage.stopAsk', 90000); ok(!await B.ev(`!!document.querySelector('#autoOff button')`), '相手の画面にはボタンが出ない');
    await A.click('#autoOff button'); await sleep(300); ok(!await A.ev(auto(0)), '通信対戦でも部屋主が戻せる');
    await B.c('Page.navigate', { url: 'about:blank' }); await A.until(auto(1), 60000); ok(!await A.ev(`!!document.querySelector('#autoOff button')`), '切れた相手の代打は、部屋主の画面にボタンを出さない'); await A.until('__gtg.stage.stopAsk && __gtg.game.s.pi === 0', 120000); ok(true, '部屋主の番で止まって待つ');
    await B.c('Page.navigate', { url: sv.url + '/web/index.html?room=' + code }); await sleep(2500); await B.click('[data-a=ok]'); await B.until(`document.body.dataset.scene==='game'`, 40000); ok(!await A.ev(auto(1)), '相手がもどると、相手の操作に戻る'); ok(!A.errs.length, 'エラーなし ' + A.errs.join(' ')); }
} finally { await b.close(); sv.close(); } process.exit(bad ? 1 : 0);
