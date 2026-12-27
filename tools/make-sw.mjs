// web/ の中身から sw.js（オフライン用の保存係）を作る。公開の前に毎回: node tools/make-sw.mjs
import fs from 'node:fs'; import path from 'node:path'; import { createHash } from 'node:crypto';
const root = path.resolve(import.meta.dirname, '../web'), files = fs.readdirSync(root, { recursive: true, withFileTypes: true }).filter(d => d.isFile()).map(d => path.relative(root, path.join(d.parentPath, d.name)).replaceAll('\\', '/')).filter(f => f !== 'sw.js' && !f.endsWith('.txt')).sort();
const h = createHash('sha256'); files.forEach(f => h.update(f).update(fs.readFileSync(path.join(root, f))));
fs.writeFileSync(path.join(root, 'sw.js'), `// 自動生成（tools/make-sw.mjs）。一度開けば、電波がなくても遊べるようにする
const NAME = 'gatagoto-${h.digest('hex').slice(0, 12)}', FILES = ${JSON.stringify(['./', ...files])};
self.addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('gatagoto-') && n !== NAME).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return; e.respondWith(caches.open(NAME).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request))); });
`); console.log(files.length + 'ファイル');
