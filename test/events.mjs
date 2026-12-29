// 突発イベント・景気・町だけのできごと・新しいきっぷの画面を撮り、はみ出しを調べる: node test/events.mjs
import {serve,browser,sleep} from './cdp.mjs';import fs from 'node:fs';
const s=await serve(),b=await browser();fs.mkdirSync('shots/events',{recursive:true});let bad=0;
for(const [n,w,h] of [['tate',390,844],['yoko',844,390],['w320',320,568]]){
  const p=await b.page(s.url+'/web/index.html#hq',{w,h,dpr:2});await sleep(1500);
  await p.ev(`localStorage.setItem('gatagoto.conf',JSON.stringify({bgm:0,se:0,speed:1,view:'2d'}))`);await p.c('Page.reload');await sleep(2500);
  const shot=async k=>{const o=await p.ev(`(()=>{const W=innerWidth,H=innerHeight,r=[];for(const e of document.querySelectorAll('.mask:not(.out) .sheet,.pop:not(.out)>*,#eco:not([hidden]),.seg.ev4 button,.btn')){const c=e.getClientRects()[0];if(!c||!c.width)continue;if(c.left<-1||c.right>W+1)r.push(e.className||e.id);if(e.matches('.btn,.seg button')&&e.scrollWidth>e.clientWidth+1)r.push('文字:'+e.textContent)}return r.join()})()`);if(o){bad++;console.log(n,k,'はみ出し',o)}await p.shot(`shots/events/${n}_${k}.png`)};
  await p.click('#new');await sleep(500);await p.ev(`document.querySelector('.seg.ev4').scrollIntoView({block:'center'});0`);await sleep(200);await shot('1hajime');await p.ev(`document.querySelector('.mask .x').click()`);await sleep(400);
  await p.ev(`(()=>{const {start,newState,opt}=window.__gtg;opt.guide=false;const st=newState({years:5,world:true,typhoon:true,skill:true,combo:true,seed:7,players:[{name:'こむぎ',ch:0,kind:'human'},{name:'みける',ch:5,kind:'cpu',lv:2},{name:'あまね',ch:4,kind:'cpu',lv:3},{name:'ぽんぞう',ch:1,kind:'cpu',lv:1}]});st.fest=30;st.month=5;st.ty.pos=60;st.cfg.events=0;st.players.forEach(q=>q.pos=5);st.players[0].tickets=['exact2','stampgo','hoken','tsuhan','steal','lock','ainori','oil'];st.players[0].safe=2;st.players[0].boost={n:2,add:3};st.eco={k:'down',left:4};start(st);})();0`);
  await p.until(`!!document.querySelector('#btnDice').onclick`,20000);await sleep(500);await shot('2keiki');
  const ev=async(k,e,t=700)=>{await p.ev(`window.__gtg.stage.play(${JSON.stringify(e)},window.__gtg.game.s);0`);await sleep(t);await shot(k);await p.ev(`document.querySelectorAll('.pop').forEach(x=>x.done?.());0`);await sleep(350)};
  await ev('3machi',{t:'local',p:0,town:5,text:'雪像コンテストで会社の雪像が金賞！ お客さんがふえた！',v:0,note:'「スープカレー屋」が増築！',tone:'good'});
  await ev('4rinji',{t:'sudden',p:0,text:'社長の自伝が本屋で売り切れ！ 印税が入った！',v:2500,tone:'good'});
  await ev('5kyuna',{t:'eco',k:'down',left:4});
  await ev('6shinbun',{t:'news',text:'石炭が値上がり… 全員が燃料代を多めに払った。',gains:[-900,-1200,-300,-800]});
  await ev('7saikoro',{t:'dice',p:0,vals:[3,5],n:12,note:'絶好調＋3　臨時特急＋2'},1700);
  await p.ev(`window.__gtg.stage.ask_choose(window.__gtg.game.s.players[0],{town:19,text:'高層ビルのパーティーで、新しい会社に出資をさそわれた。',opts:['4,000万円を出す','やめておく'],note:'当たれば2.5倍になって返ってくる'},window.__gtg.game.s);0`);await sleep(500);await shot('8erabu');await p.ev(`document.querySelector('.mask [data-r="1"]').click()`);await sleep(400);
  await p.ev(`document.querySelector('#btnTic').onclick();0`);await sleep(500);await shot('9kippu');await p.ev(`document.querySelector('.mask [data-r="0"]').click()`);await sleep(500);await shot('10oomata');await p.ev(`document.querySelectorAll('.mask .x').forEach(x=>x.click())`);await sleep(500);await p.ev(`document.querySelectorAll('.mask .x').forEach(x=>x.click())`);await sleep(400);
  await p.click('#btnMenu');await sleep(400);await p.ev(`document.querySelector('.mask [data-r=set]').click()`);await sleep(500);await shot('11settei');await p.ev(`document.querySelector('.ev4 [data-v="3"]').click()`);await sleep(200);if(await p.ev(`window.__gtg.game.s.cfg.events`)!==3){bad++;console.log('設定が効かない')}await p.ev(`document.querySelector('.mask .x').click()`);await sleep(400);
  await p.ev(`window.__gtg.stage.company(0);0`);await sleep(500);await shot('12kouka');
  if(p.errs.length){bad++;console.log(n,p.errs)}
}
console.log('異常',bad);await b.close();s.close();process.exit(bad?1:0)
