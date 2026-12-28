// APK版の保存: ブラウザ部品の記録が消えても、端末のファイルから「つづきから」で戻れるか（端末側は代役）: node test/appsave.mjs
import{serve,browser,sleep}from'./cdp.mjs';const s=await serve(),b=await browser(),p=await b.page(s.url+'/web/index.html#hq',{dpr:1});
await p.c('Page.addScriptToEvaluateOnNewDocument',{source:`window.GTG_APP={saveGame:j=>sessionStorage.setItem('file',j),loadGame:()=>sessionStorage.getItem('file')||'',share(){}}`});
await p.c('Page.reload');await sleep(2500);await p.click('#new');await sleep(500);await p.click('.go');await p.until(`!!sessionStorage.getItem('file')`,30000);
await p.ev(`localStorage.removeItem('gatagoto.save')`);await p.c('Page.reload');await sleep(2500);console.log('記録が消えたあと',await p.ev(`document.querySelector('#cont').disabled+' '+document.querySelector('#cont small').textContent`));
await p.click('#cont');await p.until(`document.body.dataset.scene==='game'&&!!window.__gtg.stage.s`);console.log('再開OK エラー',p.errs);await b.close();s.close();process.exit(0)
