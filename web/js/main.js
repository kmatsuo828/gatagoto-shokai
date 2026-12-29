// タイトル・メンバー決め・通信の部屋・ゲームの進行
import { CHARS, SEAT_COLORS, TOWNS, SHOPS } from './data.js';
import { NODES } from './geo.js';
import { Game, newState, SAVE_VERSION, yen, assetsOf, monthName } from './engine.js';
import { EV_NAME, evLevel } from './events.js';
import { MapView } from './view.js';
import { Stage, sheet, ask2, pop, closeSheets, $, esc, opt, sleep, HELP } from './ui.js';
import { face, token, DECO, sprite, FEST } from './art.js';
import { bgm, se, unlock, vol, setVol } from './audio.js';
import { Host, Guest, canNet, newCode, cleanCode } from './net.js';

const APP_URL = 'https://kmatsuo828.github.io/gatagoto-shokai/';
// アプリ版では、途中の記録を端末のファイルにも書く（ブラウザ部品の保存は遅れて書かれるので、すぐ閉じると消えることがある）
const app = window.GTG_APP?.saveGame ? window.GTG_APP : null;
const saved = () => { const a = store.get('save'); let b = null; try { b = JSON.parse(app?.loadGame() || 'null'); } catch { } return !a || (b?.at || 0) > (a.at || 0) ? b || a : a; };
const keepSave = v => { store.set('save', v); try { app?.saveGame(JSON.stringify(v)); } catch { } };
const store = { get(k, d = null) { try { return JSON.parse(localStorage.getItem('gatagoto.' + k)) ?? d; } catch { return d; } }, set(k, v) { try { v == null ? localStorage.removeItem('gatagoto.' + k) : localStorage.setItem('gatagoto.' + k, JSON.stringify(v)); } catch { } } };
// iPhoneのホーム画面版は、時計の高さのぶん画面が短く扱われる（iOS 26〜の不具合）。古い置き方のアイコンでは上に時計とぼかしが重なり、下が余る
// 新しい置き方のアイコン（start_url に app=2）は、時計のすぐ下から画面のいちばん下まで使える
const homeApp = navigator.standalone === true, newIcon = new URLSearchParams(location.search).get('app') === '2';
function fitHome() {
  if (!homeApp) return; const up = innerHeight > innerWidth, gap = (up ? Math.max(screen.width, screen.height) : Math.min(screen.width, screen.height)) - innerHeight, st = document.documentElement.style;
  if (gap < 20 || gap > 100) { st.removeProperty('--sat'); st.removeProperty('--sab'); return; }
  st.setProperty('--sat', newIcon ? '0px' : up ? 'calc(env(safe-area-inset-top,0px) + 32px)' : 'env(safe-area-inset-top,0px)'); if (newIcon) st.removeProperty('--sab'); else st.setProperty('--sab', '0px');
}
fitHome(); addEventListener('resize', fitHome);
const conf = { bgm: .6, se: .8, speed: 1, ...store.get('conf', {}) };
opt.seen = new Set(store.get('seen', [])); opt.onSeen = () => store.set('seen', [...opt.seen]);
opt.onStep = () => { conf.step = opt.step; store.set('conf', conf); };
const apply = () => { opt.hold = !!conf.hold; opt.step = !!conf.step; opt.fx = conf.fx !== false; opt.handoff = conf.handoff !== false; document.body.classList.toggle('big', !!conf.big); vol.bgm = conf.bgm; vol.se = conf.se; opt.speed = conf.speed; setVol(); store.set('conf', conf); };
if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) { this.moveTo(x + r, y); this.arcTo(x + w, y, x + w, y + h, r); this.arcTo(x + w, y + h, x, y + h, r); this.arcTo(x, y + h, x, y, r); this.arcTo(x, y, x + w, y, r); this.closePath(); };
let myToken = store.get('token'); if (!myToken) { myToken = newCode() + newCode() + newCode(); store.set('token', myToken); }

// 3Dが使えない端末や「かるい表示」を選んだときは2Dの地図にする
let map; { let ok = conf.view !== '2d'; if (ok) try { const { Map3D } = await import('./view3d.js'); map = new Map3D($('#map')); } catch (e) { console.warn('3Dを使えないので2Dで表示します', e); ok = false; document.querySelector('#ov')?.remove(); const c = document.createElement('canvas'); c.id = 'map'; $('#map').replaceWith(c); } if (!ok) map = new MapView($('#map')); }
const is3D = !!map.R; document.body.classList.toggle('d3', is3D);
const stage = new Stage(map);
let game = null, host = null, guest = null;
apply();
for (const e of ['pointerdown', 'keydown']) addEventListener(e, unlock, { passive: true });
let lock; const awake = async () => { try { lock = await navigator.wakeLock?.request('screen'); } catch { } };
document.addEventListener('visibilitychange', () => { if (!document.hidden && document.body.dataset.scene === 'game') awake(); });
const scene = n => { document.body.dataset.scene = n; map.on = n === 'game' || is3D; if (is3D && n === 'game') map.stopDemo(); if (n === 'game') awake(); else lock?.release?.().catch(() => { }); measure(); };
function measure() { // 上下の帯の高さを地図に伝える
  if (document.body.dataset.scene !== 'game') { const w = matchMedia('(orientation:landscape) and (max-height:560px)').matches; map.inset = w ? { t: 60, b: 0, l: 0, r: innerWidth * .36 } : { t: innerHeight * .2, b: innerHeight * .4, l: 0, r: 0 }; return; }
  const t = $('#top').getBoundingClientRect(), b = $('#bottom').getBoundingClientRect(), land = matchMedia('(orientation:landscape) and (max-height:560px)').matches;
  map.inset = land ? { t: 50, b: 14, l: 150, r: Math.max(0, innerWidth - b.left) } : { t: t.bottom + 6, b: Math.max(0, innerHeight - b.top) + 6, l: 0, r: 0 };
}
addEventListener('resize', () => setTimeout(measure, 60));

// ---- タイトルの絵（走る列車） ----
if (!is3D) {
  const c = $('#sky'), g = c.getContext('2d'), cars = [0, 5, 1, 4].map((ch, i) => sprite(token(ch, i), 252, 236)), tree = [DECO.tree[0], DECO.pine[0], DECO.tree[1]].map(s => sprite(s, 120)), st = sprite(FEST, 240, 224), seed = Array.from({ length: 26 }, (_, i) => [(i * 137.5) % 1, i % 3, (i * 71) % 17]);
  const draw = t => {
    requestAnimationFrame(draw); if (document.body.dataset.scene === 'game' || document.hidden) return; t /= 1000;
    const d = Math.min(2, devicePixelRatio), W = innerWidth, H = innerHeight; if (c.width !== Math.round(W * d) || c.height !== Math.round(H * d)) { c.width = Math.round(W * d); c.height = Math.round(H * d); }
    g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = '#26a9c0'; g.fillRect(0, 0, W, H); const land = W > H, base = land ? H * .8 : H * .565, u = Math.min(1.25, Math.max(.72, Math.min(W, H) / 430));
    g.fillStyle = '#ffd34a'; g.beginPath(); g.arc(W * .84, H * .1, 40 * u, 0, 7); g.fill();
    g.fillStyle = 'rgba(255,255,255,.85)'; for (let i = 0; i < 5; i++) { const x = ((i * 260 + t * (7 + i)) % (W + 240)) - 120, y = H * (.05 + i * .055); g.beginPath(); g.ellipse(x, y, 46 * u, 13 * u, 0, 0, 7); g.ellipse(x + 20 * u, y - 10 * u, 24 * u, 16 * u, 0, 0, 7); g.fill(); }
    const mx = W * .3, mh = 170 * u; g.fillStyle = '#4b7fc0'; g.beginPath(); g.moveTo(mx - 250 * u, base); g.quadraticCurveTo(mx - 60 * u, base - 40 * u, mx - 32 * u, base - mh); g.lineTo(mx + 32 * u, base - mh); g.quadraticCurveTo(mx + 60 * u, base - 40 * u, mx + 250 * u, base); g.fill();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(mx - 32 * u, base - mh); g.lineTo(mx + 32 * u, base - mh); g.lineTo(mx + 46 * u, base - mh + 52 * u); g.lineTo(mx + 20 * u, base - mh + 38 * u); g.lineTo(mx, base - mh + 58 * u); g.lineTo(mx - 20 * u, base - mh + 38 * u); g.lineTo(mx - 46 * u, base - mh + 52 * u); g.fill();
    for (const [k, col, sp, am] of [[70, '#5fb46a', 9, 26], [34, '#8bcf62', 22, 16]]) { g.fillStyle = col; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W + 20; x += 20) g.lineTo(x, base - k * u * .45 + Math.sin((x + t * sp) * .011) * am * u); g.lineTo(W, H); g.fill(); }
    const L = W + 300; for (const [a, k, o] of seed) { const x = L - ((a * L * 7 + t * 46 + o * 90) % L) - 110, s = (52 + o) * u; g.drawImage(tree[k], x, base - s * .86 + 6, s, s); } { const x = L * 1.6 - ((t * 46) % (L * 1.6)) - 160; g.drawImage(st, x, base - 88 * u, 104 * u, 97 * u); }
    const ry = base + 58 * u; g.fillStyle = '#c79a62'; g.fillRect(0, ry - 5 * u, W, 34 * u); g.fillStyle = '#7a4a34'; for (let x = -((t * 150) % (30 * u)); x < W; x += 30 * u) g.fillRect(x, ry + 3 * u, 15 * u, 13 * u); g.fillStyle = '#3a2740'; g.fillRect(0, ry, W, 5 * u);
    const cw = Math.min(118 * u, W / 4.15), sx = (W - cw * 4 * .985) / 2 + Math.sin(t * .7) * 8; cars.forEach((im, i) => g.drawImage(im, sx + (3 - i) * cw * .985, ry - cw * .9 + Math.sin(t * 9 + i) * 1.4, cw, cw * .937));
    g.fillStyle = '#e5352b'; g.fillRect(0, ry + 29 * u, W, H);
  };
  requestAnimationFrame(draw);
}

// ---- タイトル ----
function title() {
  closeSheets(); $('#layer').innerHTML = ''; stage.autoBtn(null); stage.stopAsk = null; stage.s = null; stage.net = false; map.s = null; map.hi = null; scene('title'); bgm('title');
  if (is3D) { const s = newState({ years: 1, world: true, typhoon: false, seed: 1, players: [0, 5, 4, 3].map(ch => ({ name: '', ch, kind: 'cpu' })) }); s.month = [9, 9, 0, 0, 0, 3, 3, 3, 6, 6, 6, 9][new Date().getMonth()]; s.own.forEach((_, i) => { s.own[i] = i * 7 % 4; s.lv[i] = i % 3; }); map.sync(s); map.fest = -1; map.startDemo(); }
  const sv = saved(), ok = sv?.s?.v === SAVE_VERSION; $('#cont').disabled = !ok;
  $('#cont small').textContent = !ok ? 'まだ記録がありません（番ごとに自動で保存）' : sv.s.over ? `${sv.s.year}年間を完走！ 年数をのばして続けられます` : `${sv.s.year}年目${monthName(sv.s.month)}月・${sv.s.players.map(p => p.name).join('、')}`;
}
const quit = () => { stage.end(game?.s, stage.s); game?.stop(); stage.stopAsk?.(); host?.close(); guest?.close(); game = host = guest = null; netBadge(); title(); };

// ---- メンバー決め ----
const YEARS = [1, 3, 5, 10, 20, 30, 50, 99];
let form = store.get('form') || { years: 3, world: true, typhoon: true, seats: [{ k: 'human', ch: 0, name: 'こむぎ', lv: 2 }, { k: 'cpu', ch: 5, name: 'みける', lv: 2 }, { k: 'cpu', ch: 4, name: 'あまね', lv: 2 }, { k: 'cpu', ch: 1, name: 'ぽんぞう', lv: 1 }] };
const KN = { human: '人', cpu: 'CP', none: 'なし', net: '通信' }, LV = ['', 'のんびり', 'ふつう', 'やりて'], LVT = ['', 'はじめての人に', 'ほどよい相手', '長い年数で手ごわい'];
const pickChar = async used => { const r = await sheet(`<h2 class="hd">社長をえらぶ</h2><div class="chars">${CHARS.map((c, i) => `<button data-r="${i}" ${used.includes(i) ? 'disabled' : ''}>${face(i, i % 4, 'happy')}<b>${c.name}</b><small><em>${c.skill.name}</em>${c.skill.text}</small></button>`).join('')}</div>`); return r == null ? null : +r; };
const optsHtml = f => `<div class="opt"><label>あそぶ年数</label><div class="seg" data-g="years">${YEARS.map(y => `<button data-a="years" data-v="${y}" class="${f.years === y ? 'on' : ''}">${y}年</button>`).join('')}</div></div><div class="opt"><label>マップ</label><div class="seg two"><button data-a="world" data-v="1" class="${f.world ? 'on' : ''}">全国＋離島＋海外<small>韓国・北朝鮮・台湾</small></button><button data-a="world" data-v="" class="${f.world ? '' : 'on'}">全国＋離島<small>47都道府県</small></button></div></div><div class="opt"><label>台風小僧ビュー太</label><div class="seg two"><button data-a="typhoon" data-v="1" class="${f.typhoon ? 'on' : ''}">出る</button><button data-a="typhoon" data-v="" class="${f.typhoon ? '' : 'on'}">出ない</button></div></div>${exSeg(f.exact !== false)}${evSeg(evOf(f))}<div class="opt"><label>作戦ルール</label><div class="seg two"><button data-a="deep" data-v="1" class="${f.deep !== false ? 'on' : ''}">あり<small>得意わざ・のれん会</small></button><button data-a="deep" data-v="" class="${f.deep !== false ? '' : 'on'}">なし<small>基本だけで気軽に</small></button></div></div>`;
const seatHtml = (s, i, net) => `<div class="seat k-${s.k}" style="--c:${SEAT_COLORS[i]}"><button class="fc" data-a="ch" data-i="${i}" ${s.k === 'none' || s.k === 'net' ? 'disabled' : ''} aria-label="社長をえらぶ">${s.k === 'none' ? '' : face(s.ch, i, 'happy')}</button><div>${s.k === 'human' ? `<input data-i="${i}" id="nm${i}" maxlength="6" value="${esc(s.name)}" aria-label="名前" autocomplete="off">` : `<b>${s.k === 'none' ? '参加しない' : esc(s.name)}</b>`}${s.k === 'cpu' ? `<button class="lv" data-a="lv" data-i="${i}">強さ：${LV[s.lv]}<small>${LVT[s.lv]}</small></button>` : s.k === 'net' ? '<small>通信で参加中</small>' : ''}</div><button class="kind" data-a="kind" data-i="${i}" ${(net && i === 0) || s.k === 'net' ? 'disabled' : ''}>${KN[s.k]}</button></div>`;
const evSeg = v => `<div class="opt"><label>突発イベントの起きやすさ</label><div class="seg ev4">${EV_NAME.map((n, i) => `<button data-a="events" data-v="${i}" class="${v === i ? 'on' : ''}">${n}</button>`).join('')}</div></div>`;
const exSeg = v => `<div class="opt"><label>お祭りの町への到着</label><div class="seg two"><button data-a="exact" data-v="1" class="${v ? 'on' : ''}">ぴったりの目だけ</button><button data-a="exact" data-v="" class="${v ? '' : 'on'}">通りかかってもOK</button></div></div>`;
const evOf = f => evLevel({ cfg: f });
const optActs = (f, draw) => ({ events: (b, w) => { f.events = +b.dataset.v; draw(w); }, exact: (b, w) => { f.exact = !!b.dataset.v; draw(w); }, years: (b, w) => { f.years = +b.dataset.v; draw(w); }, world: (b, w) => { f.world = !!b.dataset.v; draw(w); }, typhoon: (b, w) => { f.typhoon = !!b.dataset.v; draw(w); }, deep: (b, w) => { f.deep = !!b.dataset.v; draw(w); } });
const seatActs = (f, draw, net) => ({
  kind: (b, w) => { const s = f.seats[b.dataset.i], o = ['human', 'cpu', 'none']; s.k = o[(o.indexOf(s.k) + 1) % 3]; if (s.k === 'cpu') s.name = CHARS[s.ch].name; draw(w); }, lv: (b, w) => { const s = f.seats[b.dataset.i]; s.lv = s.lv % 3 + 1; draw(w); },
  ch: async (b, w) => { const i = +b.dataset.i, s = f.seats[i], c = await pickChar(f.seats.filter((q, j) => j !== i && q.k !== 'none').map(q => q.ch)); if (c == null) return; if (s.k === 'cpu' || s.name === CHARS[s.ch].name) s.name = CHARS[c].name; s.ch = c; draw(w); },
});
const wire = (w, f) => w.querySelectorAll('input[data-i]').forEach(e => { e.oninput = () => f.seats[e.dataset.i].name = e.value; });
// 同じ社長が重ならないように
const dedupe = f => { const u = new Set(); f.seats.filter(s => s.k !== 'none').sort((a, b) => (a.k === 'cpu') - (b.k === 'cpu')).forEach(s => { if (u.has(s.ch)) { const n = CHARS.findIndex((c, i) => !u.has(i)); if (s.k === 'cpu' || CHARS.some(c => c.name === s.name)) s.name = CHARS[n].name; s.ch = n; } u.add(s.ch); }); };

async function setup() {
  const f = structuredClone(form); f.seats.forEach(s => { if (s.k === 'net') s.k = 'cpu'; });
  const draw = w => { dedupe(f); const n = f.seats.filter(s => s.k !== 'none').length; $('.bd', w).innerHTML = `<div class="seats">${f.seats.map((s, i) => seatHtml(s, i)).join('')}</div>${optsHtml(f)}`; wire(w, f); $('.go', w).disabled = n < 2; $('.go', w).textContent = n < 2 ? '2人以上にしてね' : 'しゅっぱつ！'; };
  const r = await sheet(`<h2 class="hd">だれと行く？<small>右のボタンで 人→CP→なし</small></h2><div class="bd"></div><button class="btn red wide go" data-r="go"></button>`, { cls: 'full', on: { init: draw, ...optActs(f, draw), ...seatActs(f, draw) } });
  if (r !== 'go') return; form = f; store.set('form', f);
  const old = saved(); if (old && !await ask2(old.s?.over ? '完走したゲームの記録に上書きしてはじめる？' : 'とちゅうのゲームに上書きしてはじめる？', 'はじめる')) return;
  start(newState(cfgOf(f)));
}
const cfgOf = f => ({ years: f.years, world: f.world, typhoon: f.typhoon, events: evOf(f), exact: f.exact !== false, skill: f.deep !== false, combo: f.deep !== false, players: f.seats.filter(s => s.k !== 'none').map(s => ({ name: (s.name || '').trim() || CHARS[s.ch].name, ch: s.ch, lv: s.lv, kind: s.k === 'cpu' ? 'cpu' : 'human' })) });

// ---- ゲームを動かす（この端末が進行役） ----
async function start(s, remote = []) { // remote[プレイヤー番号] = 通信の席番号
  scene('game'); map.sync(s); stage.s = null; stage.last = null; stage.net = !!host;
  const local = i => s.players[i].kind === 'human' && remote[i] == null; stage.mine = i => local(i) && !s.players[i].auto; stage.local = local; netBadge();
  const seatOf = i => remote[i], g = game = new Game(s, {
    emit: async (e, st) => { host?.send({ t: 'ev', e, s: st }); await stage.play(e, st); },
    ask: async (i, req, st) => { const p = st.players[i]; if (remote[i] == null || !host) return remote[i] != null ? 'AUTO' : stage.ask(i, req, st); stage.bar(false, `${p.name}社長が考え中…`); const a = await host.ask(seatOf(i), req, st); stage.bar(false); return a; },
    extend: async (r, st) => { const n = await stage.results(r, st); if (n && host) remote.forEach((seat, i) => { if (seat != null && !host.seats[seat]?.c?.open) st.players[i].auto = true; }); return n; },
    save: st => keepSave({ s: st, at: Date.now(), net: host ? { code: host.code, remote, tokens: host.seats.map(x => x?.token || null) } : null }),
  });
  try { const r = await g.run(); if (r && game === g) { await sleep(300); quit(); } } catch (e) { console.error(e); if (game === g) { await sheet(`<h2>ゲームが止まってしまいました</h2><p class="mt">この番のはじめから再開できます。<br><small>${esc(e.message)}</small></p><button class="btn red wide" data-r="1">タイトルへ</button>`, { cls: 'mid', close: false }); quit(); } }
}
async function resume() {
  const sv = saved(); if (sv?.s?.v !== SAVE_VERSION) return; const s = sv.s; let remote = [];
  s.players.forEach(p => { p.auto = false; });
  if (sv.net) {
    remote = sv.net.remote || []; const r = canNet() && await sheet(`<h2>通信対戦のつづき</h2><p class="mt">部屋 <b>${esc(sv.net.code)}</b> をひらきなおして、相手を待ちますか？ 来るまではCPが代わりに打ちます。</p><button class="btn red wide" data-r="net">部屋をひらく</button><button class="btn wide" data-r="solo">この端末だけでつづける</button>`, { cls: 'mid' }); if (r == null) return;
    if (r === 'net') { try { const h = new Host(sv.net.code); h.seats = sv.net.tokens.map((t, i) => i && t ? { token: t, c: null } : null); await h.open(); host = h; hostPlay(s, remote); remote.forEach((seat, i) => { if (seat != null) s.players[i].auto = true; }); } catch (e) { await sheet(`<h2>${esc(e.message)}</h2>`, { cls: 'mid' }); return; } }
    else remote = [];
  }
  start(s, remote);
}

// ---- 通信対戦 ----
function netBadge(t) { const b = $('#net'); b.hidden = !host && !guest; b.textContent = t || (host ? '部屋 ' + host.code : guest ? '部屋 ' + guest.code : ''); }
function hostPlay(s, remote) {
  host.playing = true; const pi = seat => remote.indexOf(seat);
  host.onLeave = seat => { const p = s.players[pi(seat)]; if (p && !s.over) { p.auto = true; toast(`${p.name}社長の通信が切れた。もどるまでCPが代打！`); } };
  host.onJoin = seat => { const i = pi(seat), p = s.players[i]; if (!p) return; p.auto = false; host.send({ t: 'go', you: i, s }, seat); toast(`${p.name}社長がもどってきた！`); };
}
const toast = t => { const d = document.createElement('div'); d.className = 'toast'; d.textContent = t; document.body.append(d); setTimeout(() => d.remove(), 3200); };
async function online() {
  if (!canNet()) return sheet('<h2>この画面では通信対戦が使えません</h2><p class="mt">アプリ版か、公式ページから開いてください。</p>', { cls: 'mid' });
  const r = await sheet(`<h2 class="hd">はなれてあそぶ</h2><p class="mt">それぞれのスマホ・タブレットで最大4人。AndroidとiPhoneがまざってもだいじょうぶ。</p><button class="btn red wide" data-r="host">部屋をつくる</button><button class="btn wide" data-r="join">部屋にはいる</button><p class="mt sm">つなぐときだけ、部屋コードの受付に公開サーバー（PeerJS）を使います。個人情報は送りません。</p>`, { cls: 'mid' });
  if (r === 'host') lobbyHost(); else if (r === 'join') joinForm();
}
const busy = t => { let end; sheet(`<h2>${t}</h2><div class="spin">${face(0, 0)}</div>`, { cls: 'mid', close: false, on: { init: (w, d) => end = d } }); return () => end(); };
async function lobbyHost() {
  let done = busy('部屋をつくっています…'); const h = new Host(newCode());
  try { await h.open(); } catch (e) { done(); return sheet(`<h2>${esc(e.message)}</h2>`, { cls: 'mid' }); } done(); host = h; netBadge();
  const f = structuredClone(form); f.seats[0].k = 'human'; for (let i = 1; i < 4; i++) f.seats[i].k = 'cpu'; let W;
  const push = () => h.send({ t: 'lobby', f: { years: f.years, world: f.world, typhoon: f.typhoon, events: evOf(f), exact: f.exact !== false, deep: f.deep !== false, seats: f.seats.map(({ k, ch, name, lv }) => ({ k, ch, name, lv })) } });
  const draw = w => { W = w; const a = document.activeElement?.id; dedupe(f); $('.bd', w).innerHTML = `<div class="code"><small>部屋コード</small><b>${h.code}</b><button class="btn sm" data-a="copy">さそい文を送る</button></div><div class="seats">${f.seats.map((s, i) => seatHtml(s, i, true)).join('')}</div>${optsHtml(f)}`; wire(w, f); if (a) document.getElementById(a)?.focus(); push(); };
  h.onJoin = i => { const s = h.seats[i]; Object.assign(f.seats[i], { k: 'net', ch: s.ch, name: s.name }); se('coin'); draw(W); }; h.onLeave = i => { h.seats[i] = null; Object.assign(f.seats[i], { k: 'cpu', name: CHARS[f.seats[i].ch].name }); draw(W); };
  const r = await sheet(`<h2 class="hd">部屋で待ち合わせ</h2><div class="bd"></div><button class="btn red wide go" data-r="go">このメンバーでしゅっぱつ！</button>`, { cls: 'full', on: { init: draw, ...optActs(f, draw), ...seatActs(f, draw, true), copy: async b => { const t = `「がたごと商会」であそぼう！\n部屋コード：${h.code}\n${APP_URL}?room=${h.code}`; if (window.GTG_APP) return window.GTG_APP.share(t); if (navigator.share) try { return await navigator.share({ text: t }); } catch (e) { if (e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(t); b.textContent = 'コピーした！'; } catch { b.textContent = 'コードを読みあげてね'; } } } });
  if (r !== 'go') { h.close(); host = null; netBadge(); return; }
  form = f; store.set('form', f); if (f.seats.filter(s => s.k !== 'none').length < 2) f.seats[1].k = 'cpu';
  const act = f.seats.map((s, i) => [s, i]).filter(([s]) => s.k !== 'none'), remote = act.map(([s, i]) => s.k === 'net' ? i : null), st = newState(cfgOf(f));
  hostPlay(st, remote); act.forEach(([s, i], pi) => { if (s.k === 'net') h.send({ t: 'go', you: pi, s: st }, i); }); start(st, remote);
}
async function joinForm(code = store.get('room', '')) {
  const me = store.get('me') || { name: form.seats[0].name, ch: form.seats[0].ch }; let err = '';
  for (;;) {
    const v = { code: cleanCode(code), ...me };
    const r = await sheet(`<h2 class="hd">部屋にはいる</h2>${err ? `<p class="err">${esc(err)}</p>` : ''}<div class="join"><button class="fc" data-a="ch" aria-label="社長をえらぶ">${face(me.ch, 1, 'happy')}</button><div><label>名前<input id="jn" maxlength="6" value="${esc(me.name)}" autocomplete="off"></label><label>部屋コード<input id="jc" maxlength="6" value="${esc(v.code)}" autocapitalize="characters" autocomplete="off" inputmode="latin"></label></div></div><button class="btn red wide" data-a="ok">はいる</button>`, { cls: 'mid', on: { ch: async (b, w) => { const c = await pickChar([]); if (c != null) { if (CHARS.some(q => q.name === $('#jn', w).value)) $('#jn', w).value = CHARS[c].name; me.ch = c; b.innerHTML = face(c, 1, 'happy'); } }, ok: (b, w, d) => { me.name = $('#jn', w).value.trim() || CHARS[me.ch].name; code = cleanCode($('#jc', w).value); d('ok'); } } });
    if (r !== 'ok') return; store.set('me', me); if (code.length !== 6) { err = '部屋コードは6文字です'; continue; }
    store.set('room', code); const done = busy('部屋をさがしています…'); const g = new Guest(code, { ...me, token: myToken });
    try { guest = g; guestRun(g); await g.open(); done(); netBadge(); return; } catch (e) { done(); g.close(); guest = null; err = e.message; }
  }
}
function guestRun(g) {
  let lobby = null, q = [], run = false, you = -1, over = false;
  const pump = async () => { if (run) return; run = true; try { while (q.length && guest === g) { const m = q.shift(), sp = opt.speed; if (q.length > 5) opt.speed = 6; try { if (m.t === 'ev') { await stage.play(m.e, m.s); if (m.e.t === 'final') { await stage.results(m.e.res, m.s, true); if (!stage.extended) { if (guest === g) quit(); return; } } } else { const a = await stage.ask(m.pi, m.req, m.s); if (guest === g) g.answer(m.id, a === 'AUTO' ? {} : a); } } finally { if (opt.speed === 6) opt.speed = sp; } } } catch (e) { console.error(e); } run = false; if (q.length && guest === g) pump(); };
  const show = f => { const html = `<div class="seats ro">${f.seats.map((s, i) => seatHtml({ ...s, k: s.k === 'human' ? 'net' : s.k }, i)).join('')}</div><p class="mt">${f.years | 0}年・${f.world ? '全国＋海外' : '全国47都道府県＋離島'}・ビュー太${f.typhoon ? 'あり' : 'なし'}・到着は${f.exact === false ? '通りかかってもOK' : 'ぴったりの目だけ'}・突発イベント${EV_NAME[evOf(f)]}・作戦ルール${f.deep ? 'あり' : 'なし'}</p><p class="mt"><b>部屋をつくった人が「しゅっぱつ」を押すと始まります</b></p>`; if (lobby) $('.bd', lobby).innerHTML = html; else sheet(`<h2 class="hd">部屋 ${esc(g.code)}</h2><div class="bd">${html}</div>`, { cls: 'full', on: { init: w => lobby = w } }).then(() => { lobby = null; if (you < 0 && guest === g) quit(); }); };
  g.onMsg = m => {
    if (m.t === 'lobby' && you < 0) show(m.f);
    else if (m.t === 'go') { you = m.you; q = []; stage.stopAsk?.(); lobby?.done?.(null); scene('game'); stage.s = null; stage.net = true; stage.local = stage.mine = i => i === you; map.sync(m.s); map.lookNode(m.s.players[m.s.pi].pos, undefined, true); stage.hud(m.s); bgm('s0'); netBadge(); }
    else if (m.t === 'ev' || m.t === 'ask') { if (you < 0 || (m.t === 'ask' && m.pi !== you)) return; if (m.t === 'ev' && m.e.t === 'final') over = true; if (m.t === 'ev' && m.e.t === 'extend') { over = false; stage.extended = true; stage.endResults?.(); } q.push(m); pump(); }
    else if (m.t === 'full') { quit(); sheet(`<h2>${m.playing ? 'その部屋は、もうゲーム中です' : 'その部屋は満員です'}</h2>`, { cls: 'mid' }); }
    else if (m.t === 'bye' && over) stage.hostLeft?.();
    else if (m.t === 'bye') { quit(); sheet('<h2>部屋がとじられました</h2>', { cls: 'mid' }); }
  };
  g.onLost = async () => {
    if (guest !== g || over) return; if (you < 0) { quit(); return sheet('<h2>部屋との通信が切れました</h2>', { cls: 'mid' }); }
    q = []; stage.stopAsk?.(); netBadge('つなぎなおし中…'); for (let i = 0; i < 12 && guest === g; i++) { await sleep(3000); if (guest !== g || over) return; try { await g.open(); netBadge(); return; } catch { } }
    if (guest === g) { quit(); sheet('<h2>部屋にもどれませんでした</h2><p class="mt">「はなれてあそぶ → 部屋にはいる」から、同じコードでもう一度はいれます。</p>', { cls: 'mid' }); }
  };
}

// ---- 設定とメニュー ----
const settings = () => { const live = !guest && game && document.body.dataset.scene === 'game' ? game.s : null; const draw = w => { $('.bd', w).innerHTML = (live ? evSeg(evLevel(live)) + exSeg(live.cfg.exact !== false) + '<p class="mt sm">この2つは、いまのゲームにつぎの番から効きます</p>' : '') + [['bgm', '音楽'], ['se', '効果音']].map(([k, n]) => `<div class="opt"><label for="v_${k}">${n}</label><input type="range" id="v_${k}" min="0" max="1" step=".1" value="${conf[k]}"></div>`).join('') + `<div class="opt"><label>ゲームの速さ</label><div class="seg">${[[1, 'ふつう'], [1.7, '急行'], [3, '特急']].map(([v, n]) => `<button data-a="sp" data-v="${v}" class="${conf.speed === v ? 'on' : ''}">${n}</button>`).join('')}</div></div>` + [['big', '文字の大きさ', 'ふつう', '大きい'], ['step', 'サイコロのあとの進み方', '一気に進む', '1マスずつ'], ['hold', 'できごとの説明', '自動で進む', 'タップで進む'], ['handoff', '1台で遊ぶときの交代画面', '出さない', '出す'], ['fx', '花火・できごとの演出', '出さない', '出す']].map(([k, n, a, b]) => { const v = k === 'handoff' || k === 'fx' ? conf[k] !== false : !!conf[k]; return `<div class="opt"><label>${n}</label><div class="seg two"><button data-a="tg" data-k="${k}" data-v="" class="${v ? '' : 'on'}">${a}</button><button data-a="tg" data-k="${k}" data-v="1" class="${v ? 'on' : ''}">${b}</button></div></div>`; }).join('') + `<button class="btn sm wide" data-a="gd">はじめての手引きをもう一度出す</button>` + (document.body.dataset.scene === 'title' ? `<div class="opt"><label>地図の見た目（変えると読みこみなおします）</label><div class="seg two"><button data-a="vw" data-v="3d" class="${conf.view !== '2d' ? 'on' : ''}">3D</button><button data-a="vw" data-v="2d" class="${conf.view === '2d' ? 'on' : ''}">2D（かるい）</button></div></div><button class="btn sm wide" data-a="mv">記録のひっこし（コピー・読み込み）</button>` : ''); for (const k of ['bgm', 'se']) $('#v_' + k, w).oninput = e => { conf[k] = +e.target.value; apply(); }; $('#v_se', w).onchange = () => se('coin'); }; return sheet('<h2 class="hd">せってい</h2><div class="bd"></div>', { cls: 'mid stay', on: { init: draw, events: (b, w) => { live.cfg.events = +b.dataset.v; draw(w); }, exact: (b, w) => { live.cfg.exact = !!b.dataset.v; draw(w); }, mv: moveSave, tg: (b, w) => { conf[b.dataset.k] = !!b.dataset.v; apply(); draw(w); }, gd: b => { opt.seen.clear(); opt.onSeen(); b.textContent = 'つぎの番から出ます'; }, vw: b => { conf.view = b.dataset.v; apply(); location.reload(); }, sp: (b, w) => { conf.speed = +b.dataset.v; apply(); draw(w); } } }); };
// 記録のひっこし: 途中の記録を文字にしてコピーし、別のアイコンや端末で読み込む
const okSave = v => { const s = v?.s, n = s?.players?.length; return s?.v === SAVE_VERSION && n >= 2 && n <= 4 && s.players.every(p => typeof p.name === 'string' && NODES[p.pos] && CHARS[p.ch]) && s.own?.length === SHOPS.length && s.lv?.length === SHOPS.length && s.cfg?.years > 0; };
const moveSave = async () => {
  const has = okSave(saved()), take = async (t, w) => { let v = null; try { v = JSON.parse(t.trim()); } catch { } const m = $('.mvmsg', w); if (!okSave(v)) { $('.mvbox', w).hidden = false; m.textContent = '記録を読み取れませんでした。コピーした文字を下の欄に貼り付けて、もう一度押してください'; return; } if (saved() && !await ask2('この端末にある記録に上書きして読み込む？', '読み込む')) return; keepSave({ ...v, at: Date.now() }); closeSheets(); title(); };
  await sheet(`<h2 class="hd">記録のひっこし</h2><p>途中の記録を、別のアイコンや別の端末へ移せます。</p><ol class="mv"><li>移す前のアプリで「コピーする」</li><li>移した先のアプリで、この画面から「読み込む」</li></ol><button class="btn wide" data-a="cp" ${has ? '' : 'disabled'}>${has ? 'この記録をコピーする' : 'コピーできる記録がありません'}</button><button class="btn wide" data-a="ld">コピーした記録を読み込む</button><p class="mvmsg" role="status"></p><textarea class="mvbox" rows="4" aria-label="記録の文字" hidden></textarea>`, { cls: 'mid', on: {
    cp: async (b, w) => { const t = JSON.stringify(saved()), x = $('.mvbox', w), m = $('.mvmsg', w); try { await navigator.clipboard.writeText(t); m.textContent = 'コピーしました。移した先のアプリで読み込んでください'; } catch { x.hidden = false; x.value = t; x.select(); m.textContent = '下の文字をすべて選んでコピーしてください'; } },
    ld: async (b, w) => { const x = $('.mvbox', w); if (!x.hidden && x.value.trim()) return take(x.value, w); let t = ''; try { t = await navigator.clipboard.readText(); } catch { } await take(t, w); } } });
};
function setAuto(i, on) {
  const s = game?.s, p = s?.players[i]; if (!p || p.auto === on) return; p.auto = on;
  if (on && s.pi === i) stage.stopAsk?.(); stage.hud(s); if (!on) toast(s.pi === i ? `${p.name}社長を自分で操作します` : `つぎの${p.name}社長の番から、自分で操作します`);
}
$('#autoOff').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) { se('tap'); b.dataset.p === 'pick' ? takeCpu() : setAuto(+b.dataset.p, false); } });
// 「だれと行く？」でCPにした席を、途中から人の操作に替える。もどす時は、メニューの「CPに代打してもらう」
async function takeCpu() {
  const g = game, s = g?.s; if (!s) return; const r = await sheet(`<h2 class="hd">どの社長を自分で操作する？</h2>${s.players.filter(p => p.kind === 'cpu').map(p => `<button class="btn wide" data-r="${p.i}">${esc(p.name)}社長</button>`).join('')}`, { cls: 'mid stay' });
  if (r == null || game !== g) return; const p = s.players[+r]; p.kind = 'human'; p.auto = true; setAuto(p.i, false);
}
async function menu() {
  const s = stage.s, mine = s && !guest ? s.players.filter(p => stage.local(p.i)) : [];
  const r = await sheet(`<h2 class="hd">メニュー</h2><button class="btn wide" data-r="help">あそびかた</button><button class="btn wide" data-r="set">せってい（音・速さ・ルール）</button>${mine.map(p => `<button class="btn wide" data-r="a${p.i}">${esc(p.name)}：${p.auto ? '自分で操作する' : 'CPに代打してもらう'}</button>`).join('')}${s && !guest && s.players.some(p => p.kind === 'cpu') ? '<button class="btn wide" data-r="cpu">CPの社長を自分で操作する</button>' : ''}<button class="btn wide" data-r="quit">タイトルへもどる</button><p class="mt sm">${guest ? '進みぐあいは、部屋をつくった人の端末に保存されます' : '進みぐあいは、番がかわるたびに自動で保存されます'}</p>`, { cls: 'mid stay' });
  if (r === 'help') sheet(HELP, { cls: 'full stay' }); else if (r === 'set') settings(); else if (r === 'cpu') takeCpu(); else if (r === 'quit') { if (await ask2(guest ? '部屋から出る？' : 'タイトルへもどる？<br><small>この番のはじめまで保存ずみ。「つづきから」で再開できます</small>', 'もどる')) quit(); }
  else if (r?.[0] === 'a') setAuto(+r[1], !s.players[+r[1]].auto);
}
let stmWho = null, stmSet = null; const meOf = s => stage.mine(s.pi) ? s.pi : (s.players.find(p => stage.local?.(p.i)) || s.players[s.pi]).i;
const click = (id, f) => $(id).addEventListener('click', () => { unlock(); se('tap'); f(); });
click('#new', setup); click('#cont', resume); click('#online', online); click('#how', () => sheet(HELP, { cls: 'full' })); click('#conf', settings); click('#btnMenu', menu);
  map.avoid = () => { if ($('#btnBack').hidden) return []; return ['#btnBack', '#btnStm'].map(q => { const r = $(q).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width + 6, h: r.height + 6 }; }); };
  click('#btnMap', () => { map.free ? back() : (stmWho = null, map.overview(stage.s.cfg.world), $('#btnBack').hidden = false); }); click('#btnCo', () => { const s = stage.s; stage.company(meOf(s)); });
// まだスタンプのない町の印。全体図や、地図を動かして見ている間だけ出す
stage.onStampMap = pi => { stmWho = pi; conf.stm = true; store.set('conf', conf); map.overview(stage.s.cfg.world); $('#btnBack').hidden = false; };
click('#btnStm', () => { conf.stm = conf.stm === false; store.set('conf', conf); });
map.marksOf = () => {
  const s = stage.s, b = $('#btnStm'); if (!s || $('#btnBack').hidden) return null;
  const p = s.players[stmWho ?? meOf(s)], on = conf.stm !== false, k = [p.i, p.stamps.length, on, s.cfg.world].join();
  if (k !== b.dataset.k) { b.dataset.k = k; stmSet = new Set(TOWNS.filter(t => (s.cfg.world || !t.abroad) && !p.stamps.includes(t.i)).map(t => t.i)); b.setAttribute('aria-pressed', on); b.innerHTML = `<i></i>${stmWho == null || stage.local?.(p.i) && s.players.filter(q => stage.local(q.i)).length < 2 ? '' : esc(p.name) + ' '}スタンプまだ<b>${stmSet.size}</b>か所${on ? '' : 'を出す'}`; }
  return on ? stmSet : null;
};
const back = () => { const s = stage.s; stmWho = null; map.hi ? map.frame([s.players[s.pi].pos, ...map.hi.keys()]) : map.lookNode(s.players[s.pi].pos); $('#btnBack').hidden = true; }; click('#btnBack', back); click('#festbar', () => { if (stage.s) { map.lookNode(stage.s.fest); map.free = false; $('#btnBack').hidden = false; } });
$('#rank').addEventListener('click', e => { const b = e.target.closest('[data-p]'); if (b) { se('tap'); stage.company(+b.dataset.p); } });
addEventListener('keydown', e => { if (e.target.matches('input')) return; if (e.key === 'Escape') window.gameBack(); if ((e.key === ' ' || e.key === 'Enter') && !document.querySelector('.mask') && e.target === document.body) { const p = document.querySelector('.pop'); p ? p.done?.() : $('#btnDice').onclick?.(); } });
// Androidの「もどる」ボタンから呼ばれる。false ならアプリを閉じてよい
window.gameBack = () => { const m = [...document.querySelectorAll('.mask:not(.out)')].at(-1); if (m) { if ($('.x', m)) m.done(null); return true; } if (document.body.dataset.scene === 'game') { menu(); return true; } return false; };
if ('serviceWorker' in navigator && location.protocol === 'https:' && !location.host.includes('androidplatform')) navigator.serviceWorker.register('sw.js').catch(() => { });
window.__gtg = { stage, map, get game() { return game; }, get host() { return host; }, get guest() { return guest; }, opt, start, newState, towns: TOWNS, shops: SHOPS, nodes: NODES }; // 自動検査用
title();
{ const c = cleanCode(new URLSearchParams(location.search).get('room')); if (c.length === 6) joinForm(c); }
