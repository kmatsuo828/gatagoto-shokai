// 実際にボタンを押して最初から最終結果まで遊ぶ。初めて出た種類の画面を撮る
import {serve,browser,sleep} from './cdp.mjs';import fs from 'node:fs';
const [,,W=390,H=844,out='play',years=1,limit=420]=process.argv;
const s=await serve(),b=await browser();const p=await b.page(s.url+'/web/index.html#hq',{w:+W,h:+H,dpr:1});await sleep(1500);
await p.ev(`localStorage.setItem('gatagoto.conf',JSON.stringify({bgm:0,se:0,speed:3}))`);await p.c('Page.reload');await sleep(2000);
await p.ev(`(()=>{const {start,newState,opt}=window.__gtg;opt.speed=3;const st=newState({years:${years},world:true,typhoon:true,skill:true,combo:true,seed:77,players:[{name:'こむぎ',ch:0,kind:'human'},{name:'みける',ch:5,kind:'cpu',lv:2},{name:'あまね',ch:4,kind:'cpu',lv:3},{name:'ぽんぞう',ch:1,kind:'cpu',lv:1}]});st.players[0].tickets=['dice2','exact','ramune'];start(st);
 let n=0;window.__auto=setInterval(()=>{ if(window.__hold)return; const q=x=>[...document.querySelectorAll(x)].filter(e=>e.getClientRects().length); const m=q('.mask:not(.out)').at(-1);
  if(m){ if(m.age===undefined)m.age=0; if(++m.age<4)return; const all=m.querySelector('[data-a=all]'); if(all&&!m.did){m.did=1;all.click();return} const ok=m.querySelector('.ok')||m.querySelector('[data-r]:not([data-r=""]):not([disabled])')||m.querySelector('[data-r]'); ok&&ok.click(); return }
  const go=document.querySelector('#go'); if(!go.hidden){const g=go.querySelector('button');if(g){if(++n%4===0)g.click()}return}
  const a=document.querySelector('#acts'); if(!a.classList.contains('off')&&document.querySelector('#btnDice').onclick){ if(++n%3===0)(Math.random()<.35?document.querySelector('#btnTic'):document.querySelector('#btnDice')).onclick() } },90)})()`);
const seen=new Map(),t0=Date.now();fs.mkdirSync('shots/'+out,{recursive:true});let fin=false,slow=0;
while((Date.now()-t0)/1000<+limit){
  const k=await p.ev(`(()=>{const m=[...document.querySelectorAll('.mask:not(.out)')].at(-1);if(m){const h=m.querySelector('h2');return 'S_'+(m.querySelector('.ok')?'shop':(h?.textContent||'x').slice(0,9))}const q=document.querySelector('.pop:not(.out)');if(q){const c=q.firstElementChild;return 'P_'+(c.className||'x').split(' ').slice(0,2).join('-')+(c.querySelector('.pic svg')&&/ビュー太/.test(c.textContent)?'-ty':'')}return document.querySelector('#go').hidden?'':'move'})()`).catch(()=>'');
  if(k&&!seen.has(k)){await p.ev('window.__hold=1');await sleep(170);await p.shot(`shots/${out}/${String(seen.size).padStart(2,'0')}_${k.replace(/[^\w\-ぁ-んァ-ヶ一-龥]/g,'')}.png`);seen.set(k,1);await p.ev('window.__hold=0')}
  if(await p.ev(`!!(window.__gtg.game?.s?.over)`).catch(()=>0)&&!fin){fin=Date.now()} if(fin&&Date.now()-fin>9000)break; await sleep(60);
}
const r=await p.ev(`JSON.stringify((()=>{const s=window.__gtg.stage.s||window.__gtg.game?.s;if(!s)return document.body.dataset.scene;return{over:s.over,month:s.month,scene:document.body.dataset.scene,cash:s.players.map(q=>q.cash),shops:s.players.map(q=>s.own.filter(o=>o===q.i).length)}})())`);
console.log(Math.round((Date.now()-t0)/1000)+'秒',[...seen.keys()].join(' '),'\n',r,'\nエラー',p.errs);await p.shot(`shots/${out}/zz_last.png`);await b.close();s.close();process.exit(0)
