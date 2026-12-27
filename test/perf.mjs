import {serve,browser,sleep} from './cdp.mjs';const s=await serve(),b=await browser();const p=await b.page(s.url+'/web/index.html#hq',{dpr:1});await sleep(2500);
console.log('title',await p.ev(`(()=>{const m=window.__gtg.map,i=m.R.info;return JSON.stringify({c:i.render.calls,t:i.render.triangles,g:i.memory.geometries})})()`));
await p.click('#new');await sleep(500);await p.click('.go');await p.until(`!document.querySelector('#acts').classList.contains('off')`,25000);await sleep(800);
console.log('main',await p.ev(`(()=>{const m=window.__gtg.map,i=m.R.info;return JSON.stringify({c:i.render.calls,t:i.render.triangles})})()`));
console.log('per-mesh',await p.ev(`(()=>{const m=window.__gtg.map,o={};m.scene.traverse(q=>{if(q.isInstancedMesh){const t=q.geometry.attributes.position.count/3*q.count;o[Math.round(t)]=(o[Math.round(t)]||0)+1}});return Object.keys(o).map(Number).sort((a,b)=>b-a).slice(0,12).join()})()`));
console.log(p.errs);await b.close();s.close();process.exit(0)
