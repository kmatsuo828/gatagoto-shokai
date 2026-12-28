// 遊びやすさの画面をひととおり撮る: node test/easy.mjs 幅 高さ 出力 [big]
import {serve,browser,sleep} from './cdp.mjs';import fs from 'node:fs';
const [,,W=390,H=844,out='easy',big='']=process.argv,s=await serve(),b=await browser(),p=await b.page(s.url+'/web/index.html#hq',{w:+W,h:+H,dpr:+process.env.DPR||1});fs.mkdirSync('shots/'+out,{recursive:true});let k=0;
const shot=async n=>{await sleep(450);await p.shot(`shots/${out}/${String(k++).padStart(2,'0')}_${n}.png`)},top=`[...document.querySelectorAll('.mask:not(.out)')].at(-1)`;
await sleep(1200);await p.ev(`localStorage.setItem('gatagoto.conf',JSON.stringify({bgm:0,se:0,speed:3,big:${!!big}}))`);await p.c('Page.reload');await sleep(2500);
await p.click('#new');await shot('setup');await p.click('[data-a=ch]');await shot('pick');await p.ev(top+`.querySelector('.x').click()`);await sleep(300);await p.ev(top+`.querySelector('.x').click()`);await sleep(300);
await p.click('#conf');await shot('settings');await p.ev(top+`.querySelector('.x').click()`);await sleep(300);
await p.ev(`(()=>{const {start,newState}=window.__gtg;const st=newState({years:1,world:true,typhoon:true,skill:true,combo:true,seed:77,players:[{name:'こむぎ',ch:0,kind:'human'},{name:'おばあちゃん',ch:5,kind:'human'},{name:'あまね',ch:4,kind:'cpu',lv:3},{name:'ぽんぞう',ch:1,kind:'cpu',lv:1}]});st.own.forEach((_,i)=>{if(i%9===0)st.own[i]=0;if(i%11===0)st.own[i]=2});st.players[0].cash=123456;start(st)})()`);
const ok=()=>p.ev(top+`?.querySelector('.ok')?.click()`);
await p.until(`/社長の番です/.test(${top}?.innerText||'')`,40000);await shot('handoff');await ok();
await p.until(`/サイコロ！/.test(${top}?.innerText||'')`);await shot('guide_main');await ok();await shot('main');
await p.click('#btnDice');await p.until(`/行き先をえらぼう/.test(${top}?.innerText||'')`,20000);await shot('guide_move');await ok();await shot('move');
await p.ev(`(()=>{const x=[...document.querySelectorAll('.tip')].at(-1);x&&x.click()})()`);await shot('move_other');
await p.ev(`(()=>{const G=window.__gtg.stage;window.__x=(()=>{const s=structuredClone(G.s),t=s.own.findIndex((o,i)=>o<0&&i>40),T=window.__gtg.towns[window.__gtg.shops[t].town];s.players[0].pos=window.__gtg.nodes.findIndex(n=>n.town===T.i);s.players[0].cash=600000;return G.ask_shop(s.players[0],{town:T.i},s)})()})()`);await p.ev(top+`.querySelector('[data-a=all]').click()`);await shot('shop');await p.ev(top+`.querySelector('.ok').click()`);await sleep(300);
await p.ev(`(()=>{window.__gtg.stage.company(0)})()`);await shot('company');await p.ev(top+`.querySelector('.x').click()`);await sleep(300);
await p.ev(`(()=>{const G=window.__gtg.stage,g=window.__gtg.game,r=g.result();r.base=[500000,900000,300000,200000];r.total=[1000000,900000,300000,220000];r.rank=[0,1,2,3];r.awards=[];G.final(r,G.s)})()`);await shot('final');
console.log('エラー',p.errs,'横はみ出し',await p.ev(`[...document.querySelectorAll('*')].filter(e=>e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).overflowX==='hidden'&&e.getClientRects().length).map(e=>e.id||e.className||e.tagName).slice(0,8).join()`));await b.close();s.close();process.exit(0)
