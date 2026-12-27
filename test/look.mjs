import {serve,browser,sleep} from './cdp.mjs';const s=await serve(),b=await browser();const p=await b.page(s.url+'/web/index.html#hq',{dpr:2});
await sleep(1500);await p.shot('shots/01_title.png');await p.click('#new');await sleep(500);await p.shot('shots/02_setup.png');
await p.click('.go');await sleep(900);await p.shot('shots/03_open.png');await sleep(3400);await p.shot('shots/04_fest.png');
await p.until(`!document.querySelector('#acts').classList.contains('off')`,20000).catch(e=>console.log(e.message));await sleep(600);await p.shot('shots/05_main.png');
await p.click('#btnMap');await sleep(1300);await p.shot('shots/06_overview.png');await p.click('#btnBack');await sleep(500);
await p.click('#btnDice');await sleep(700);await p.shot('shots/07_dice.png');await p.until(`!document.querySelector('#go').hidden`).catch(e=>console.log(e.message));await sleep(900);await p.shot('shots/08_move.png');
console.log('errs',p.errs);await b.close();s.close();process.exit(0)
