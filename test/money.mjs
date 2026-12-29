// 金額がどれだけ大きくなっても、文字が重ならない・切れない・はみ出さないか: node test/money.mjs
import { mkdirSync } from 'node:fs'; import { serve, browser, sleep } from './cdp.mjs';
mkdirSync('shots/money', { recursive: true }); const sv = await serve(), b = await browser(); let ng = 0, n = 0; const seen = new Set();
const CHECK = `window.__chk=root=>{const T=[],w=document.createTreeWalker(root,4);let t;while(t=w.nextNode()){if(!/[0-9]/.test(t.data)||/^[0-9]位/.test(t.data.trim()))continue;const e=t.parentElement,c=getComputedStyle(e);if(c.visibility==='hidden'||+c.opacity===0||e.closest('svg,.x,.tapn,.no-chk'))continue;const r=document.createRange();r.selectNodeContents(t);for(const q of r.getClientRects())if(q.width>1&&q.height>1)T.push([q,t.data.trim(),e])}const out=[];
for(let i=0;i<T.length;i++){const[a,x,e]=T[i];if(a.left<-1||a.right>innerWidth+1)out.push('画面の外 '+x);const p=e.closest('.ln,.facts div,.shop,.who button,.tot div,.card,.owned p,.chip,.col,.news,.arrive,.gold,.festcard,.btn,.sheet');if(p){const q=p.getBoundingClientRect();if(a.right>q.right+1||a.left<q.left-1)out.push('枠の外 '+x)}
for(let j=i+1;j<T.length;j++){const[c,y,f]=T[j];if(f===e||e.closest('.row,.tot')!==f.closest('.row,.tot'))continue;const W=Math.min(a.right,c.right)-Math.max(a.left,c.left),H=Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top);if(W>2&&H>Math.min(a.height,c.height)*.45)out.push('重なり '+x+' / '+y)}}
for(const e of root.querySelectorAll('.chip b'))if(e.scrollWidth>e.clientWidth+1)out.push('切れ '+e.textContent);return[...new Set(out)]};0`;
const V = { 億: [9597517, 7365066, 6535030, 6006965, 1112410], 千億: [98765432, 87654321, 76543210, 65432109, 12345678], 兆: [1234567890, 987654321, 876543210, 765432109, 98765432] };
for (const [w, h, big] of [[390, 844, 0], [360, 740, 1], [320, 568, 0], [320, 568, 1], [844, 390, 0], [844, 390, 1]]) {
  const p = await b.page(sv.url + '/web/index.html', { w, h, dpr: 1 }); await sleep(1500); await p.ev(`localStorage.setItem('gatagoto.seen','["main","move","shop"]');localStorage.setItem('gatagoto.conf',${JSON.stringify(JSON.stringify({ bgm: 0, se: 0, speed: 1, view: '2d', big: !!big }))})`); await p.c('Page.reload'); await sleep(2000); await p.ev(CHECK);
  for (const [k, v] of Object.entries(V)) {
    const T = `${w}x${h}${big ? '大' : ''} ${k}`;
    await p.ev(`(()=>{const g=__gtg;g.game?.stop();const s=window.S=g.newState({years:30,world:true,typhoon:true,events:3,players:[0,1,2,3].map(i=>({name:['あまね','ぽんぞう','こむぎ','ながいなまえ'][i],ch:[4,1,0,3][i],lv:2,kind:i<1?'human':'cpu'}))});s.fest=5;s.year=13;s.players.forEach((q,i)=>{q.cash=${JSON.stringify(v)}[i];q.hist=[1,2,3,4,5].map(x=>x*x*q.cash/25);q.arrive=128;q.stamps=[1,2,3,4,5,6,7,8,9,10,11,12];q.tickets=['dice2']});s.own.forEach((_,i)=>{s.own[i]=i%5-1;if(i%5)s.lv[i]=2});document.body.dataset.scene='game';g.stage.s=null;g.stage.map.sync(s);g.stage.hud(s);return 0})()`);
    const v4 = JSON.stringify(v.slice(0, 4)), inc = JSON.stringify(v.slice(0, 4).map((x, i) => Math.round(v[4] / (i + 1)))), tot = JSON.stringify(v.slice(0, 4).map(x => x + v[4])), st = '__gtg.stage';
    const R = `{rank:[0,1,2,3],base:${v4},total:${tot},awards:[{name:'お店王',why:'いちばんお店を集めた',who:[0],v:${v[4]}}]}`;
    for (const [name, call, sel] of [
      ['上の札', `0`, '#rank'], ['けっさん', `${st}.settle({year:13,rank:[0,1,2,3],assets:${v4},inc:${inc}},S)`, '.sheet'], ['さいしゅう結果', `${st}.results(${R},S)`, '.sheet'], ['会社', `${st}.company(0)`, '.sheet'],
      ['お買い物', `${st}.ask_shop(S.players[0],{town:3},S)`, '.sheet'], ['お店を手放す', `(S.players[0].cash=-${v[4]},${st}.ask_sell(S.players[0],{},S),S.players[0].cash=${v[0]})`, '.sheet'], ['町', `${st}.tapNode(3)`, '.sheet'], ['だれに使う', `(S.players[0].tickets=['ainori'],${st}.ticketMenu(S.players[0],{},S),setTimeout(()=>document.querySelector('.tlist [data-r="0"]').click(),250))`, '.sheet'],
      ['できごと選び', `${st}.ask_choose(S.players[0],{town:3,text:'どうする？',note:'申告すれば必ず入れる',opts:['12兆3,456億円はらう','やめておく']},S)`, '.sheet'],
      ['もうけ', `${st}.on({t:'money',p:0,v:${v[4]},text:'お店がにぎわった！'},S)`, '.pop'], ['そん', `${st}.on({t:'money',p:0,v:-${v[4]},text:'大雪で列車が止まってしまった。'},S)`, '.pop'], ['お祭り', `${st}.on({t:'arrive',p:0,town:5,v:${v[4]}},S)`, '.pop'], ['つぎのお祭り', `${st}.on({t:'fest',town:5,prize:${v[4]}},S)`, '.pop'], ['しんぶん', `${st}.on({t:'news',text:'景気がよくなった！',gains:${inc}},S)`, '.pop'], ['お祝い金', `${st}.on({t:'stampBonus',p:0,title:'10都道府県',v:${v[4]},ticket:'dice2'},S)`, '.pop'],
    ]) {
      await p.ev(`document.querySelector('#layer').innerHTML='';void(${call.replace('.on(', '.act(')});0`).catch(e => { ng++; console.log('NG', name, String(e).slice(0, 200)); }); await p.until(`!!document.querySelector('${sel}')`, 8000).catch(() => { ng++; console.log('NG', T, name, '画面が出ない'); }); await sleep(name === 'だれに使う' ? 800 : 500);
      const r = await p.ev(`__chk([...document.querySelectorAll('${sel}')].at(-1)||document.body)`); n++; if (r.length) { ng++; console.log('NG', T, name, r.slice(0, 4).join(' ｜ ')); }
      if (r.length || (k !== '億' ? name === 'けっさん' : /けっさん|結果|会社/.test(name))) await p.shot(`shots/money/${w}${big ? 'L' : ''}_${k}_${name}.png`);
    }
    // 大表彰式は、数字が動いている間もずっと見る
    if (k !== '億' || w === 390) { await p.ev(`document.querySelector('#layer').innerHTML='';import('./js/finale.js').then(m=>{const o=${R};window.__fin=m.finale(o,S,()=>true);}).catch(e=>window.__fe=String(e));0`); const bad = new Set(); let old = new Set(); for (let i = 0; i < 95; i++) { const now = new Set(await p.ev(`(()=>{const q=document.querySelector('.stagebox');return q?__chk(q):[]})()`)); for (const x of now) if (old.has(x)) bad.add(x); old = now; await sleep(250); } /* 飛び出す動きの一瞬は数えない */ n++; if (bad.size) { ng++; console.log('NG', T, '大表彰式', [...bad].slice(0, 5).join(' ｜ ')); } const fe = await p.ev('window.__fe||0'); if (fe) console.log(fe); await p.ev(`document.querySelectorAll('.stagebox').forEach(x=>x.parentElement.remove());0`); }
  }
  if (p.errs.length) { ng++; console.log('NG エラー', p.errs.slice(0, 3)); } await p.c('Page.navigate', { url: 'about:blank' });
}
await b.close(); sv.close(); console.log(`${n}画面を確認`, ng ? ng + '件NG' : 'すべてOK'); process.exit(ng ? 1 : 0);
