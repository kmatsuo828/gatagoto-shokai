// 公開版を新しくしたとき、開き直し何回で新しい版になるか: node test/update.mjs <前の版の web を入れたフォルダ>
import{browser,sleep}from'./cdp.mjs';import http from'node:http';import fs from'node:fs';import path from'node:path';
let root=path.resolve(process.argv[2],'web');const M={html:'text/html; charset=utf-8',js:'text/javascript',css:'text/css',png:'image/png',webmanifest:'application/manifest+json'};
const s=http.createServer((q,a)=>{let f=path.join(root,decodeURIComponent(new URL(q.url,'http://x').pathname));if(f.endsWith(path.sep))f+='index.html';fs.readFile(f,(e,d)=>{a.writeHead(e?404:200,{'content-type':M[f.split('.').pop()]||'text/plain','cache-control':'max-age=600'});a.end(d||'')})});await new Promise(r=>s.listen(0,'127.0.0.1',r));
const U=`http://127.0.0.1:${s.address().port}/`,b=await browser(),p=await b.page(U,{dpr:1}),ver=()=>p.ev(`document.querySelector('meta[name=apple-mobile-web-app-status-bar-style]').content==='default'?'新しい版':'前の版'`);
const reg=()=>p.ev(`navigator.serviceWorker.register('sw.js').then(()=>1)`),st=()=>p.ev(`navigator.serviceWorker.getRegistration().then(r=>'待機中:'+!!r?.waiting+' 読込中:'+!!r?.installing)`);
const open=async ms=>{await p.c('Page.navigate',{url:'about:blank'});await sleep(1500);await p.c('Page.navigate',{url:U});await sleep(2500);const v=await ver();await reg();await sleep(ms);return v+' '+await st()};
await sleep(2500);await reg();await sleep(4000);console.log('最初',await ver());root=path.resolve('web');
for(let i=1;i<=4;i++)console.log('開き直し'+i,await open(5000));console.log('ページの再読み込み（閉じない場合）');
await b.close();s.close();process.exit(0)
