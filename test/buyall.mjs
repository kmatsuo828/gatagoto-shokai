// 「買えるだけ」で、買える店と増築がすべて選ばれるか（全84町×現金の多い少ない）: node test/buyall.mjs
import {serve,browser,sleep} from './cdp.mjs';
const s=await serve(),b=await browser(),p=await b.page(s.url+'/web/index.html#hq',{dpr:1});await sleep(2000);
const r=await p.ev(`(async()=>{const {stage,map,newState,towns,opt}=window.__gtg,{shopOrder,shopPrice,upPrice}=await import('./js/engine.js');opt.speed=9;const bad=[];let n=0;
for(const T of towns)for(const cash of [900,3000,12000,60000,3e6])for(const own of [0,1,2])for(const eco of [null,{k:'sale',left:2}]){const st=newState({years:3,world:true,typhoon:false,skill:true,seed:1,players:[0,1].map(ch=>({name:'P'+ch,ch,kind:'human'}))});st.fest=1;st.eco=eco;const q=st.players[0];q.pos=T.i;q.cash=cash;T.shops.forEach((x,k)=>{if(own===2||(own===1&&k%2===0))st.own[x]=0;});
 const a=stage.ask_shop(q,{town:T.i},st),w=[...document.querySelectorAll('.mask:not(.out)')].at(-1);w.querySelector('[data-a=all]').click();
 const left=[...w.querySelectorAll('.shop:not(.sel):not([disabled])')].map(e=>e.innerText.split('\\n')[0]);w.querySelector('.ok').click();const v=await a,o=shopOrder(st,0,T.i,v.buy,v.up);n++;
 if(left.length||o.cash<0||o.bought.length!==v.buy.length||o.upped.length!==v.up.length)bad.push(T.name+' 現金'+cash+' 所有'+own+' 残り'+left.join('/'));}
return {n,bad:bad.length,rei:bad.slice(0,6)}})()`);console.log(r);await b.close();s.close();process.exit(r.bad?1:0)
