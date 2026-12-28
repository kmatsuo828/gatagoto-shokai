// 画面をでたらめに連打して、エラー・固まりを探す: node test/monkey.mjs 秒数 2d|3d
import {serve,browser,sleep} from './cdp.mjs';import fs from 'node:fs';const [,,SEC=150,mode='3d']=process.argv;fs.mkdirSync('shots/monkey',{recursive:true});
const s=await serve(),b=await browser(),p=await b.page(s.url+'/web/index.html#hq',{dpr:1});await sleep(1500);await p.ev(`localStorage.setItem('gatagoto.conf',JSON.stringify({bgm:.3,se:.3,speed:3,view:'${mode}'}))`);await p.c('Page.reload');await sleep(2000);console.log(mode,'3D=',await p.ev('!!window.__gtg.map.R'));
const ev0=p.ev;p.ev=async x=>{for(let i=0;;i++)try{return await ev0(x)}catch(e){if(i>25){console.log('起動せず',p.errs,await ev0('JSON.stringify([document.readyState,location.href,document.title,document.body?.innerHTML.length,document.body?.dataset.scene,Object.entries(localStorage).map(([k,v])=>k+":"+v.slice(0,90)),performance.getEntriesByType("resource").map(r=>r.name.split("/").pop()+":"+Math.round(r.duration)+":"+r.responseStatus)])').catch(x=>x.message))}if(i>25||!/undefined|context|navigat/i.test(e.message))throw e;await sleep(300)}};
const begin=()=>p.ev(`(()=>{const {start,newState}=window.__gtg;const st=newState({years:2,world:true,typhoon:true,seed:${Math.floor(Math.random()*1e6)},players:[{name:'<b>&"',ch:0,kind:'human'},{name:'みける',ch:5,kind:'human'},{name:'あまね',ch:4,kind:'cpu',lv:3}]});st.players.forEach((q,i)=>{q.cash=i?10000:200;q.tickets=['plane','swap','exact','noro']});start(st)})()`);
await begin();const cnt={};let lastKey='',lastT=Date.now(),stuck=0,shot=0;const t0=Date.now(),R=Math.random;
const step=()=>p.ev(`(()=>{const R=Math.random,v=e=>e.getClientRects().length&&!e.disabled,m=[...document.querySelectorAll('.mask:not(.out)')].at(-1);const sc=document.body.dataset.scene;
 if(R()<.03){window.gameBack();return 'もどるボタン'}
 let L;if(m){L=[...m.querySelectorAll('button,[data-r],[data-a]')].filter(v);L=L.filter(e=>e.dataset.a!=='vw');if(!L.length)return'';}
 else if(sc==='title'){L=[...document.querySelectorAll('#title button')].filter(v).filter(e=>e.id!=='online')}
 else{L=[...document.querySelectorAll('#hud button,#go button,#rank [data-p],#festbar')].filter(v);const d=L.find(e=>e.id==='btnDice'),g=document.querySelector('#go:not([hidden]) button');if(g&&R()<.6)L=[g];else if(d&&R()<.5)L=[d]}
 const e=L[Math.floor(R()*L.length)];if(!e)return'';const n=e.id||(e.textContent||'').trim().slice(0,8);e.click();return n})()`);
while((Date.now()-t0)/1000<+SEC){
  const n=await step();if(n)cnt[n]=(cnt[n]||0)+1;
  if(R()<.12)await p.tap(20+R()*350,150+R()*500);
  if(R()<.02){const [w,h]=[[844,390],[390,844],[820,1180]][Math.floor(R()*3)];await p.size(w,h)}
  if(R()<.004){await p.c('Page.reload');await sleep(1800);cnt['再読込']=(cnt['再読込']||0)+1}
  const k=await p.ev(`(()=>{const s=window.__gtg.stage.s,g=window.__gtg.game?.s;return document.body.dataset.scene==='title'?'title'+Math.random():(g||s)?[g?.year,g?.month,g?.pi,g?.rng].join():''})()`);
  if(k!==lastKey){lastKey=k;lastT=Date.now()}else if(Date.now()-lastT>25000){stuck++;await p.shot(`shots/monkey/stuck_${mode}_${stuck}.png`);console.log('固まり?',k,await p.ev(`document.querySelector('.mask:not(.out)')?.innerText?.slice(0,80)||[document.querySelector('#acts').className,document.querySelector('#go').hidden,document.querySelectorAll('.pop').length].join()`));await p.c('Page.reload');await sleep(1800);await begin();lastT=Date.now()}
  await sleep(45);
}
const left=await p.ev(`JSON.stringify({紙:document.querySelectorAll('.mask').length,札:document.querySelectorAll('.pop').length,部品:document.querySelectorAll('*').length,幾何:window.__gtg.map.R?.info.memory.geometries})`);
console.log('操作',Object.values(cnt).reduce((a,b)=>a+b,0),'回 固まり',stuck,left);console.log(Object.entries(cnt).sort((a,b)=>b[1]-a[1]).slice(0,45).map(x=>x.join(':')).join(' '));console.log('エラー',[...new Set(p.errs)].slice(0,8));await b.close();s.close();process.exit(0)
