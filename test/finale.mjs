// 最終年: 表彰式の各場面を撮り、延長→続き→閉じて「つづきから」までを確かめる: node test/finale.mjs [幅] [高さ] [出力名] [人数]
import{serve,browser,sleep}from'./cdp.mjs';import fs from'node:fs';
const[,,W=390,H=844,out='finale',N=4]=process.argv,s=await serve(),b=await browser(),p=await b.page(s.url+'/web/index.html#hq',{w:+W,h:+H,dpr:+(process.env.DPR||1)});
fs.mkdirSync('shots/'+out,{recursive:true});await p.c('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});await sleep(1500);let k=0;const shot=n=>p.shot(`shots/${out}/${String(k++).padStart(2,'0')}_${n}.png`);
await shot('title_none');
await p.ev(`(()=>{const{newState}=window.__gtg;const st=newState({years:3,world:true,typhoon:true,skill:true,combo:true,seed:9,players:[{name:'こむぎ',ch:0,kind:'human'},{name:'みける',ch:5,kind:'cpu',lv:2},{name:'あまね',ch:4,kind:'cpu',lv:3},{name:'ぽんぞう',ch:1,kind:'cpu',lv:1}].slice(0,${N})});
st.fest=30;st.ty.pos=60;st.year=3;st.month=11;st.pi=st.players.length-1;st.players.forEach((q,i)=>{q.pos=10+i;q.hist=[13000+i*4000,30000+i*9000];q.cash=21000+i*3500;q.arrive=[4,2,3,1][i];q.stamps=[[1,2,3,4,5],[1,2,3],[1,2],[1]][i];q.stop=1});for(let i=0;i<60;i++)st.own[i*3]=i%st.players.length;
localStorage.setItem('gatagoto.save',JSON.stringify({s:st,at:1,net:null}));localStorage.setItem('gatagoto.conf',JSON.stringify({bgm:0,se:0,speed:1}))})()`);
await p.c('Page.reload');await sleep(2500);await shot('title_save');await p.click('#cont');
await p.until(`!!document.querySelector('.mask [data-r="1"]')`,20000);await p.ev(`document.querySelector('.mask [data-r="1"]').click()`);
const t0=Date.now();let last='';for(;;){const q=await p.ev(`(()=>{const f=document.querySelector('.fin');if(!f)return document.querySelector('.ext')?'RESULT':'';const d=f.querySelector('.stagebox>div');return (d?.className||'')+'|'+(f.querySelector('h1,h2')?.textContent||'')+'|'+(f.classList.contains('open')?1:0)})()`);
  if(q==='RESULT')break;if(q&&q!==last){last=q;await sleep(q.includes('f-win')?3400:q.includes('賞')?2500:1300);await shot(q.split('|')[1].slice(0,8).replace(/[^ぁ-んァ-ヶ一-龥]/g,''))}if(Date.now()-t0>90000)throw Error('表彰式が終わらない '+q);await sleep(60)}
console.log('表彰式',((Date.now()-t0)/1000).toFixed(1)+'秒');await sleep(500);await shot('result');
const sv=`JSON.parse(localStorage.getItem('gatagoto.save'))`;console.log('終了時の記録',await p.ev(`JSON.stringify([${sv}.s.over,${sv}.s.cfg.years])`));
await p.ev(`document.querySelector('.mask [data-r="0"]').click()`);await sleep(1500);await shot('title_done');await p.c('Page.reload');await sleep(2500);await p.click('#cont');await p.until(`!!document.querySelector('.ext')`,15000);console.log('閉じたあと「つづきから」で延長の画面 OK');
await p.ev(`document.querySelector('.ext [data-r="5"]').click()`);await sleep(1200);await shot('extend');await p.until(`window.__gtg.game?.s.year===4`,15000);console.log('延長後',await p.ev(`JSON.stringify((s=>[s.over,s.cfg.years,s.year,s.month,s.players.map(q=>q.cash)])(window.__gtg.game.s))`));
await sleep(6000);await shot('year4');console.log('エラー',p.errs);await b.close();s.close();process.exit(0)
