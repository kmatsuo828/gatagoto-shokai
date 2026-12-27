import {serve,browser,sleep} from './cdp.mjs';import fs from 'node:fs';const s=await serve(),b=await browser();
const out=[['web/icons/icon-192.png',192,.95],['web/icons/icon-512.png',512,.95],['web/icons/maskable-512.png',512,.74],['web/icons/apple-180.png',180,.95]];
for(const [d,n] of [['mdpi',48],['hdpi',72],['xhdpi',96],['xxhdpi',144],['xxxhdpi',192]])out.push([`android/res/mipmap-${d}/icon.png`,n,.95]);out.push(['android/res/mipmap-xxxhdpi/icon_fg.png',432,.62]);
for(const [f,n,k] of out){const p=await b.page(s.url+'/test/icon.html',{w:n,h:n,mobile:false});await p.until('window.ready');await p.ev(`window.draw(${n},${k})`);await sleep(150);await p.shot(f)}
await b.close();s.close();process.exit(0)
