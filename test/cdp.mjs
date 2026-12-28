// 検査用: 画面なしのEdgeを動かして、操作と撮影をする小さな道具（外部ライブラリなし）
import { spawn, spawnSync } from 'node:child_process';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
const ROOT = path.resolve(import.meta.dirname, '..');
const MIME = { html: 'text/html; charset=utf-8', js: 'text/javascript', css: 'text/css', png: 'image/png', json: 'application/json', webmanifest: 'application/manifest+json', svg: 'image/svg+xml' };
export function serve(root = ROOT) {
  return new Promise(r => {
    const s = http.createServer((q, a) => {
      let f = path.join(root, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (f.endsWith(path.sep)) f += 'index.html';
      if (!f.startsWith(root)) { a.writeHead(403); return a.end(); }
      fs.readFile(f, (e, d) => { if (e) { a.writeHead(404); a.end(); } else { a.writeHead(200, { 'content-type': MIME[f.split('.').pop()] || 'application/octet-stream', 'cache-control': 'no-store' }); a.end(d); } });
    }).listen(0, '127.0.0.1', () => r({ url: `http://127.0.0.1:${s.address().port}`, close: () => s.close() }));
  });
}
export async function browser() {
  // 検査は何度も起動して重いので、.tools-path（道具の置き場所）があればそのドライブを使う
  const tp = new URL('../.tools-path', import.meta.url), base = fs.existsSync(tp) ? path.join(fs.readFileSync(tp, 'utf8').trim(), 'tmp') : os.tmpdir();
  fs.mkdirSync(base, { recursive: true });
  const dir = fs.mkdtempSync(path.join(base, 'gtg-'));
  // この検査が作った一時データは、途中で落ちた場合も含めて終わるときに片付ける（1回70MBほど残るため）
  const nap = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
  const tidy = () => {
    if (!fs.existsSync(dir)) return;
    if (pr?.pid && pr.exitCode === null) spawnSync('taskkill', ['/PID', String(pr.pid), '/T', '/F'], { stdio: 'ignore' }); // 自分が起動したブラウザだけ
    for (let i = 0; i < 40; i++) { try { fs.rmSync(dir, { recursive: true, force: true }); return; } catch { nap(200); } }
    console.log('一時データが残りました', dir);
  };
  process.once('exit', tidy);
  const pr = spawn('C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + dir, '--no-first-run', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-features=WebRtcHideLocalIpsWithMdns', '--hide-scrollbars', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const ws = await new Promise((r, j) => { let b = ''; pr.stderr.on('data', d => { b += d; const m = b.match(/ws:\/\/\S+/); if (m) r(m[0]); }); setTimeout(() => j(Error('Edgeが起動しない ' + b)), 20000); });
  const sock = new WebSocket(ws); await new Promise(r => sock.onopen = r);
  let id = 0; const wait = new Map(), subs = [];
  sock.onmessage = e => { const m = JSON.parse(e.data); if (m.id) { const w = wait.get(m.id); wait.delete(m.id); m.error ? w[1](Error(JSON.stringify(m.error))) : w[0](m.result); } else subs.forEach(f => f(m)); };
  const send = (method, params = {}, sessionId) => new Promise((r, j) => { wait.set(++id, [r, j]); sock.send(JSON.stringify({ id, method, params, sessionId })); });
  async function page(url, { w = 390, h = 844, dpr = 1, mobile = true } = {}) {
    const { browserContextId } = await send('Target.createBrowserContext');
    const { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId });
    const { sessionId: S } = await send('Target.attachToTarget', { targetId, flatten: true });
    const errs = []; const c = (m, p) => send(m, p, S);
    subs.push(m => { if (m.sessionId !== S) return; if (m.method === 'Runtime.exceptionThrown') errs.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errs.push(m.params.args.map(a => a.value || a.description).join(' ')); });
    await c('Page.enable'); await c('Runtime.enable');
    await c('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile });
    await c('Page.navigate', { url });
    const P = {
      errs, c,
      size: (w, h, dpr = 1) => c('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile }),
      ev: async x => { const r = await c('Runtime.evaluate', { expression: x, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; },
      shot: async f => { const r = await c('Page.captureScreenshot', { format: 'png' }); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(r.data, 'base64')); },
      click: async sel => { const b = await P.ev(`(()=>{const e=[...document.querySelectorAll(${JSON.stringify(sel)})].find(e=>e.offsetParent!==null||e.getClientRects().length);if(!e)return null;e.scrollIntoView({block:'nearest'});const r=e.getBoundingClientRect();return [r.x+r.width/2,r.y+r.height/2]})()`); if (!b) throw Error('見つからない: ' + sel); await P.tap(...b); },
      tap: async (x, y) => { for (const type of ['mousePressed', 'mouseReleased']) await c('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 }); },
      until: async (x, ms = 15000) => { const t = Date.now(); for (;;) { const v = await P.ev(x).catch(() => 0); if (v) return v; if (Date.now() - t > ms) throw Error('待ち時間切れ: ' + x); await new Promise(r => setTimeout(r, 80)); } },
    };
    return P;
  }
  return { page, close: async () => { try { await send('Browser.close'); } catch { } sock.close(); for (let i = 0; i < 50 && pr.exitCode === null; i++) await sleep(100); tidy(); } };
}
export const sleep = ms => new Promise(r => setTimeout(r, ms));
