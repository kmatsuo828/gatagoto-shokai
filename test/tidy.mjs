// 検査用ブラウザの一時データが残らないか: node test/tidy.mjs
import fs from 'node:fs';import os from 'node:os';import {browser,sleep} from './cdp.mjs';const n=()=>fs.readdirSync(os.tmpdir()).filter(f=>f.startsWith('gtg-')).length;
const a=n(),b=await browser();await b.page('about:blank');await sleep(500);console.log('前',a,'動作中',n());await b.close();process.on('exit',()=>console.log('後',n()));process.exit(0)
