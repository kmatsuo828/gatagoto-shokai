// 2つの画面で通信対戦: 部屋づくり→参加→出発→両方が操作→切断→代打→復帰→続きから
import {serve,browser,sleep} from './cdp.mjs';const URL0=process.argv[2];const s=URL0?null:await serve(),b=await browser(),U=URL0||s.url+'/web/index.html';
const A=await b.page(U+'#hq',{dpr:1}),B=await b.page(U+'#hq',{dpr:1});await sleep(2500);
for(const p of[A,B]){await p.ev(`localStorage.setItem('gatagoto.conf',JSON.stringify({bgm:0,se:0,speed:3}))`);await p.c('Page.reload')}await sleep(2500);const log=(...a)=>console.log(...a);
await A.click('#online');await sleep(400);await A.click('[data-r=host]');const code=await A.until(`document.querySelector('.code b')?.textContent`,25000);log('部屋',code);
await B.click('#online');await sleep(400);await B.click('[data-r=join]');await sleep(400);await B.ev(`document.querySelector('#jc').value=${JSON.stringify(code)}`);await B.click('[data-a=ok]');
await A.until(`window.__gtg.host?.seats?.filter(Boolean).length>=1`,25000);await sleep(900);await A.shot('shots/net_lobbyA.png');await B.shot('shots/net_lobbyB.png');log('参加OK');
await A.click('.go');await B.until(`document.body.dataset.scene==='game'`,20000);log('両方で開始');
const auto=`(()=>{let n=0;window.__acted=0;clearInterval(window.__au);window.__au=setInterval(()=>{const m=[...document.querySelectorAll('.mask:not(.out)')].at(-1);if(m){if((m.age=(m.age||0)+1)<4)return;const x=m.querySelector('.ok')||m.querySelector('[data-r]:not([data-r=""]):not([disabled])')||m.querySelector('[data-r]');x&&x.click();return}const g=document.querySelector('#go');if(!g.hidden){if(++n%4===0){g.querySelector('button')?.click();window.__acted++}return}if(!document.querySelector('#acts').classList.contains('off')&&++n%3===0)document.querySelector('#btnDice').onclick?.()},90)})()`;
await A.ev(auto);await B.ev(auto);await A.until('window.__acted>=2',90000);await B.until('window.__acted>=2',90000);log('両方が2回以上操作');
await A.shot('shots/net_A.png');await B.shot('shots/net_B.png');
const st=p=>p.ev(`JSON.stringify((s=>({y:s.year,m:s.month,pi:s.pi,pos:s.players.map(q=>q.pos),cash:s.players.map(q=>q.cash)}))(window.__gtg.stage.s))`);log('A',await st(A),'\nB',await st(B));
await B.c('Page.navigate',{url:'about:blank'});await A.until(`window.__gtg.game.s.players.some(p=>p.auto)`,40000);log('切断を検知しCP代打');const m0=await A.ev('window.__gtg.game.s.month');await A.until(`window.__gtg.game.s.month!==${m0}`,90000);log('代打のまま月が進んだ');
await B.c('Page.navigate',{url:U+(U.includes('?')?'&':'?')+'room='+code+'#hq'});await sleep(2500);await B.click('[data-a=ok]');await B.until(`document.body.dataset.scene==='game'`,30000);await B.ev(auto);await A.until(`!window.__gtg.game.s.players.some(p=>p.auto)`,20000);log('同じ席に復帰');await B.until('window.__acted>=1',90000);log('復帰後も操作できた');
await A.c('Page.reload');await sleep(2500);log('続きから ボタン',await A.ev(`!document.querySelector('#cont').hidden`));await A.click('#cont');await sleep(600);await A.shot('shots/net_cont.png');await A.click('[data-r=net]');await A.until(`document.body.dataset.scene==='game'`,40000);log('親がやり直しても再開');await A.ev(auto);
await B.until(`!/つなぎなおし/.test(document.querySelector('#net').textContent)&&document.body.dataset.scene==='game'`,60000);const c0=await B.ev('window.__acted');await B.until(`window.__acted>${c0}`,120000);log('相手も自動でつなぎなおして操作できた');
log('エラー A',A.errs,'B',B.errs);await b.close();s?.close();process.exit(0)
