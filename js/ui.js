// 画面の部品と、できごとの見せ方
import { TOWNS, SHOPS, REGIONS, OVERSEAS, CHARS, KINDS, TICKETS, SEAT_COLORS, SPACE, SEASONS, PREFS } from './data.js';
import { NODES, distFrom, stepsFrom } from './geo.js';
import { face, typhoon, mark, nodeIcon, FEST, COIN } from './art.js';
import { festStop, yen, assetsOf, incomeOf, shopIncome, shopValue, shopsOf, ranking, comboOf, shopPrice, upPrice, townOwner, seasonOf, monthName, prefsOf, LV_NAME, inPlay, MAX_YEARS } from './engine.js';
import { moveAdvice, buyPreview, goals, skillOf } from './advice.js';
import { se, bgm, bgmName, cue } from './audio.js';
import { base, cueOf } from './mood.js';
import { finale } from './finale.js';
import { ECO, ecoOf } from './events.js';
import { scene } from './scene.js';

export const $ = (s, r = document) => r.querySelector(s);
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const sleep = ms => new Promise(r => setTimeout(r, ms));
export const opt = { speed: 1, fx: true, hold: false, handoff: true, guide: true, step: false, onStep() { }, seen: new Set(), onSeen() { } };
const ms = n => n / opt.speed;

const TIC = id => { const t = TICKETS[id]; return `<div class="tic ${t.kind}"><i>${t.icon}</i><b>${t.name}</b></div>`; };
const TAG = { fest: 'お祭り', earn: 'お店', onsen: '湯けむり', stamp: 'スタンプ', ticket: 'きっぷ' };
const yenS = v => Math.abs(v) < 10000 ? yen(v) : Math.abs(v) >= 1e8 ? (v / 1e8).toFixed(Math.abs(v) < 1e10 ? 1 : 0).replace(/\.0$/, '') + '兆円' : (v / 10000).toFixed(Math.abs(v) < 1e6 ? 1 : 0).replace(/\.0$/, '') + '億円';
const pct = v => Math.round(v * 100) + '%';
const kd = (s, i) => s.cfg.combo ? `<i class="kd k-${SHOPS[i].kind}">${KINDS[SHOPS[i].kind].icon}</i>` : '';
// 長い金額は「億」のうしろで折り返せるようにする
export const yenW = v => '\u2060' + yen(v).replace(/[兆億](?!円)/, '$&<wbr>');
const KIND = { move: '進む', help: '自分に使う', foe: '相手に使う' };

// ---- 重ねて出す紙（シート）。閉じるまで待つ ----
export function sheet(html, { cls = '', close = true, on = {} } = {}) {
  return new Promise(res => {
    const w = document.createElement('div'); w.className = 'mask ' + cls;
    w.innerHTML = `<div class="sheet" role="dialog" aria-modal="true">${close ? '<button class="x" data-r="" aria-label="とじる">×</button>' : ''}${html}</div>`;
    const done = v => { if (w.gone) return; w.gone = true; w.classList.add('out'); setTimeout(() => w.remove(), 160); res(v); };
    w.done = done;
    w.addEventListener('click', e => {
      if (e.target === w && close) { se('back'); return done(null); }
      const b = e.target.closest('[data-r],[data-a]'); if (!b || b.disabled) return;
      if (b.dataset.a) { se('tap'); on[b.dataset.a]?.(b, w, done); } else { se(b.dataset.r ? 'tap' : 'back'); done(b.dataset.r || null); }
    });
    $('#layer').append(w); on.init?.(w, done);
  });
}
// 番が変わった時は、開いているメニューや設定（stay）を残す
export const closeSheets = turn => document.querySelectorAll(turn ? '.mask:not(.stay)' : '.mask').forEach(w => w.done?.(null));
export const ask2 = (t, yes = 'はい', no = 'やめる') => sheet(`<h2>${t}</h2><div class="row"><button class="btn" data-r="">${no}</button><button class="btn red" data-r="y">${yes}</button></div>`, { cls: 'mid stay', close: false });

// ---- 自動で消える札（タップで早送り） ----
export const pop = (...a) => showPop(...a);
function showPop(html, { cls = '', time = 1500, hold = false } = {}) {
  return new Promise(res => {
    const w = document.createElement('div'); w.className = 'pop ' + cls + (hold ? ' hold' : ''); w.innerHTML = html; let to;
    const done = () => { if (w.gone) return; w.gone = true; clearTimeout(to); w.classList.add('out'); setTimeout(() => w.remove(), 180); res(); };
    w.done = done; w.addEventListener('pointerdown', done); if (!hold) to = setTimeout(done, ms(time)); $('#layer').append(w);
  });
}
const readTime = t => 900 + t.length * 42;
function showCard(s, { p, text, v, icon, art, tone = '', mood, time, head, note, cls }) {
  const pl = s.players[p], m = mood || (tone === 'bad' ? 'sad' : 'happy');
  const pic = art || (pl ? face(pl.ch, p, m) : '');
  return pop(`<div class="card ${tone}"><div class="pic">${pic}${icon ? `<em>${icon}</em>` : ''}</div><div class="tx">${head ? `<small class="evh">${esc(head)}</small>` : ''}<p>${esc(text)}</p>${note ? `<small class="evn">${esc(note)}</small>` : ''}${v ? `<strong class="${v < 0 ? 'neg' : 'pos'}">${v > 0 ? '＋' : ''}${yenW(v)}</strong>` : ''}</div></div>`, { cls, time: time || readTime(text + (note || '')) + (v ? 350 : 0) + (head ? 400 : 0), hold: opt.hold });
}

// ---- サイコロ ----
const PIP = [[], [5], [1, 9], [1, 5, 9], [1, 3, 7, 9], [1, 3, 5, 7, 9], [1, 3, 4, 6, 7, 9]];
const ROT = ['', 'rotateX(0) rotateY(0)', 'rotateY(-90deg)', 'rotateX(-90deg)', 'rotateX(90deg)', 'rotateY(90deg)', 'rotateY(180deg)'];
const cube = () => `<div class="die"><div class="cube">${[1, 2, 3, 4, 5, 6].map(n => `<div class="f f${n}">${Array.from({ length: 9 }, (_, i) => `<i${PIP[n].includes(i + 1) ? ' class="on"' : ''}></i>`).join('')}</div>`).join('')}</div></div>`;
async function dice(e) {
  if (e.fixed) { se('dice'); return pop(`<div class="big2">ぴたり！<b>${e.n}</b>マス進む</div>`, { time: 900 }); }
  se('roll'); navigator.vibrate?.(30);
  const w = document.createElement('div'); w.className = 'pop dicebox'; w.innerHTML = `<div class="dies">${e.vals.map(cube).join('')}</div><div class="sum"></div>`; $('#layer').append(w);
  let skip; const fast = new Promise(r => skip = r); w.addEventListener('pointerdown', () => skip()); w.getBoundingClientRect();
  [...w.querySelectorAll('.cube')].forEach((c, i) => { c.style.transition = `transform ${ms(850 + i * 120)}ms cubic-bezier(.2,.8,.3,1)`; const k = i % 2 ? -1 : 1; c.style.transform = `rotateX(${720 * k}deg) rotateY(${-1080 * k}deg) ${ROT[e.vals[i]]}`; });
  await Promise.race([sleep(ms(880 + e.vals.length * 120)), fast]); se('dice');
  w.querySelector('.sum').innerHTML = (e.halved ? '<small>のろのろ運転…</small>' : '') + `<b>${e.n}</b>マス` + (e.note ? `<small class="dn">${esc(e.note)}</small>` : ''); w.classList.add('show');
  await Promise.race([sleep(ms(e.note ? 1000 : 650)), fast]); w.classList.add('out'); setTimeout(() => w.remove(), 180);
}

// ---- 花火・紙ふぶき ----
let fxRun = false; const bits = [];
export function burst(n = 5, kind = 'fire') {
  const c = $('#fx'), g = c.getContext('2d'), W = c.width = innerWidth, H = c.height = innerHeight, col = ['#ffe14a', '#ff5a3c', '#6fe0ea', '#ff9fc4', '#9ae66e', '#fff'];
  if (!opt.fx) return;
  for (let k = 0; k < n; k++) setTimeout(() => {
    const x = W * (.12 + Math.random() * .76), y = H * (.12 + Math.random() * .36), q = col[Math.floor(Math.random() * 6)];
    if (kind === 'big') { se('boom'); for (let i = 0; i < 90; i++) { const a = i / 30 * 6.283, v = [110, 200, 290][i / 30 | 0] * (.92 + Math.random() * .16); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1.7, c: i < 30 ? '#fff' : i < 60 ? q : '#ffe14a', r: 4.5 }); } }
    else if (kind === 'fire') { se('boom'); for (let i = 0; i < 44; i++) { const a = i / 44 * 6.283, v = 90 + Math.random() * 130; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1.3, c: i % 3 ? q : '#fff', r: 3 }); } }
    else for (let i = 0; i < 26; i++) bits.push({ x: Math.random() * W, y: -20 - Math.random() * 120, vx: (Math.random() - .5) * 60, vy: 120 + Math.random() * 160, l: 3.4, c: col[i % 6], r: 5, conf: 1 });
  }, k * 260 / opt.speed);
  if (fxRun) return; fxRun = true; let last = performance.now(), idle = 0;
  const f = t => { const d = Math.min(.05, (t - last) / 1000); last = t; g.clearRect(0, 0, W, H); for (let i = bits.length - 1; i >= 0; i--) { const b = bits[i]; b.l -= d; if (b.l <= 0) { bits.splice(i, 1); continue; } b.x += b.vx * d; b.y += b.vy * d; if (!b.conf) { b.vy += 90 * d; b.vx *= .985; } g.globalAlpha = Math.min(1, b.l); g.fillStyle = b.c; if (b.conf) g.fillRect(b.x, b.y, b.r * 1.6, b.r * (.4 + Math.abs(Math.sin(b.l * 7)))); else { g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill(); } } g.globalAlpha = 1; idle = bits.length ? 0 : idle + d; if (idle < 2.5) requestAnimationFrame(f); else fxRun = false; };
  requestAnimationFrame(f);
}

// ================= ゲーム画面 =================
export class Stage {
  constructor(map) { this.map = map; this.s = null; this.ended = new WeakSet(); this.mine = () => false; map.onTap = i => this.tapNode(i); map.onFree = () => $('#btnBack').hidden = false; }
  // 終えたゲームの演出の残りが、次のゲームの画面を上書きしないようにする
  end(...states) { states.forEach(s => s && this.ended.add(s)); }
  hud(s = this.s) {
    if (!s || this.ended.has(s)) return; this.s = s; const cur = s.players[s.pi], d = s.fest >= 0 ? distFrom(s.fest, s.cfg.world) : [], rk = ranking(s), m = seasonOf(s.month);
    document.body.dataset.season = m;
    $('#date').innerHTML = `<b>${s.year}</b>年目<b>${monthName(s.month)}</b>月<small>${SEASONS[m]}</small>`;
    $('#festbar').innerHTML = s.fest >= 0 ? `<span>${FEST}</span><div><small>お祭りの町</small><b>${TOWNS[s.fest].name}</b></div><em>あと<b>${d[cur.pos]}</b></em>` : '';
    const ec = ecoOf(s); document.body.dataset.eco = ec && opt.fx ? s.eco.k : ''; const eb = $('#eco'); eb.hidden = !ec; if (ec) { eb.className = ec.tone; eb.innerHTML = `<b>${ec.name}</b><span>あと${s.eco.left}か月</span><small>${ec.effect}</small>`; }
    $('#rank').innerHTML = s.players.map(p => `<button data-p="${p.i}" class="chip ${p.i === s.pi ? 'on' : ''}" style="--c:${SEAT_COLORS[p.i]}" aria-label="${esc(p.name)}社長の会社を見る"><span>${face(p.ch, p.i, p.stop ? 'sad' : 'n')}</span><div><small>${rk.indexOf(p.i) + 1}位 ${esc(p.name)}</small><b>${yenS(p.cash).length > 5 ? '' : '<i>現金</i>'}${yenS(p.cash)}</b></div>${s.ty.on === p.i ? `<i class="ty">${typhoon(s.ty.lv)}</i>` : ''}${p.guard ? '<i class="gd">守</i>' : ''}${p.auto ? '<i class="gd au">代打</i>' : ''}</button>`).join('');
    $('#btnTic span').textContent = cur.tickets.length; this.autoBtn(s);
  }
  // 代打中は、演出の間でも1回押せば自分の操作に戻せるボタンを出しておく
  autoBtn(s) {
    const box = $('#autoOff'), me = s && !s.over ? s.players.filter(p => p.auto && this.local?.(p.i)) : [], none = s && !s.over && this.local && !s.players.some(p => this.local(p.i)), k = none ? 'pick' : me.map(p => p.i).join();
    box.hidden = !k; if (box.dataset.k === k) return; box.dataset.k = k;
    box.innerHTML = none ? '<button class="btn red" data-p="pick"><small>CPだけで進んでいます</small>自分で操作する</button>' : me.map(p => `<button class="btn red" data-p="${p.i}"><small>${esc(p.name)}社長はCPが代打中</small>自分で操作する</button>`).join('');
  }
  // 演出 → 札。演出はタップで飛ばせる。ゲームが終わっていたら何も出さない
  async show(kind, d, lead, on, card) {
    const x = scene(kind, d, { on: opt.fx && on(), speed: opt.speed, lead });
    try { await x.lead; if (on()) await card(); } finally { x.end(); }
  }
  bar(on, msg) { $('#acts').classList.toggle('off', !on); $('#hint').textContent = msg || ''; $('#hint').hidden = !msg; }

  // ---- できごと ----
  async play(e, s) {
    if (this.ended.has(s)) return; const c = cueOf(e, e.t === 'ticket' && TICKETS[e.id].arg === 'foe'); if (!c) return this.act(e, s);
    cue(c); try { await this.act(e, s); } finally { if (!this.ended.has(s)) cue(null); }
  }
  // ふだんの曲を、いまの場面に合わせる。大嵐の曲は、月が変わるか台風が去るまでつづく
  song(s, fresh) { bgm(base(s, this.mine(s.pi)), fresh); }
  async act(e, s) {
    if (this.ended.has(s)) return; const on = () => !this.ended.has(s), pop = (...a) => on() ? showPop(...a) : Promise.resolve(), card = (...a) => on() ? showCard(...a) : Promise.resolve();
    const M = this.map, pl = e.p != null ? s.players[e.p] : null; const T = i => TOWNS[i];
    const fresh = !this.s || e.t === 'resume' || e.t === 'start'; this.s = s;
    if (!fresh) M.s = s; // 通信では毎回別の状態が届く。移動中の座標は保つ
    if (fresh) { M.sync(s); M.lookNode(s.players[s.pi].pos, undefined, true); }
    switch (e.t) {
      case 'start': this.hud(s); bgm('s0'); se('whistle'); await pop(`<div class="open"><h1>しゅっぱつ進行！</h1><p>${T(e.town).name}駅から、${s.cfg.years}年間の旅がはじまる</p><div class="faces">${s.players.map(p => `<span>${face(p.ch, p.i, 'happy')}<small>${esc(p.name)}</small></span>`).join('')}</div></div>`, { time: 3200 }); break;
      case 'resume': this.hud(s); s.ty.on >= 0 && s.ty.lv === 3 ? bgm('wind') : this.song(s); break;
      case 'fest': {
        M.fest = e.town; const t = T(e.town); M.lookNode(e.town); await sleep(ms(450)); se('whistle');
        await pop(`<div class="festcard"><div class="lan">${FEST}</div><small>つぎのお祭りは</small><h1>${t.name}</h1><p>${t.pref === t.name ? REGIONS[t.region].name : t.pref}</p><p class="pz">一番乗りのごほうび<b>${yenW(e.prize)}</b></p></div>`, { time: 2600 }); this.hud(s); M.lookNode(s.players[s.pi].pos); break;
      }
      case 'month': {
        const m = seasonOf(s.month); M.season = m; this.hud(s); this.song(s, s.month % 3 === 0); se('month');
        if (e.yearTop || e.first || s.month % 3 === 0) await pop(`<div class="season s${m}"><small>${s.year}年目</small><h1>${SEASONS[m]}が来た</h1></div>`, { time: 1100 }); break;
      }
      case 'turn': {
        this.hud(s); closeSheets(true); if (bgmName() !== 'wind') this.song(s); M.lookNode(pl.pos); se('turn'); const h = this.mine(e.p);
        await pop(`<div class="turn" style="--c:${SEAT_COLORS[e.p]}">${face(pl.ch, e.p, s.ty.on === e.p ? 'sad' : 'n')}<div><small>${pl.kind === 'cpu' ? 'CP' : ''} ${CHARS[pl.ch].title}</small><b>${esc(pl.name)}の番</b></div></div>`, { time: h ? 1000 : 620 }); break;
      }
      case 'ticket': this.hud(s); se('ticket'); await this.show('ticket', { id: e.id, ch: pl.ch, seat: e.p, foe: TICKETS[e.id].arg === 'foe' && s.players[e.arg] ? { ch: s.players[e.arg].ch, seat: e.arg } : null }, 900, on, () => pop(`<div class="use"><small>${esc(pl.name)}社長が使った！</small>${TIC(e.id)}<p>${TICKETS[e.id].desc}</p>${TICKETS[e.id].arg === 'foe' ? `<p>→ <b>${esc(s.players[e.arg]?.name)}社長</b>へ</p>` : ''}</div>`, { time: 1300, cls: 'low' })); break;
      case 'dice': await dice(e); break;
      case 'move': if (this.walkedBy(e, s)) break; $('#btnBack').hidden = true; M.free = false; M.goal.z = M.base; await M.moveAlong(e.p, e.path, ms(250), sea => se(sea ? 'wave' : 'step'), s.ty.on === e.p); break;
      case 'warp': se('warp'); if (e.swap != null) { M.jump(e.swap, s.players[e.swap].pos, ms(900)); } await M.jump(e.p, e.to, ms(900)); M.syncTy(s); await sleep(ms(200)); break;
      case 'money': this.hud(s); se(e.v < 0 ? 'lose' : e.v > 5000 ? 'bigcoin' : 'coin'); await card(s, { ...e, icon: '', tone: e.v < 0 ? 'bad' : 'good' }); break;
      case 'msg': this.hud(s); se(e.tone === 'bad' ? 'lose' : 'ticket'); await card(s, e); break;
      case 'happen': this.hud(s); se(e.tone === 'bad' ? 'lose' : 'turn'); await card(s, { ...e, icon: '？', time: readTime(e.text) + 300 }); break;
      case 'local': this.hud(s); se(e.tone === 'bad' ? 'lose' : e.v > 5000 ? 'bigcoin' : 'turn'); await this.show(e.gate ? 'gate' : e.land ? 'land' : 'town', { town: e.town, land: e.land, fx: e.fx, ok: e.gate === 1, ch: pl.ch, seat: e.p }, e.gate ? 1300 : 1100, on, () => card(s, { ...e, cls: 'low', art: `<i class="evm">${mark(T(e.town).mark)}</i>${face(pl.ch, e.p, e.tone === 'bad' ? 'sad' : 'happy')}`, head: e.gate ? REGIONS[e.land].name + 'の入国審査' : e.land ? REGIONS[e.land].name + 'ならではのできごと' : `${T(e.town).name}だけのできごと` })); break;
      case 'sudden': this.hud(s); se(e.tone === 'bad' ? 'lose' : e.v > 5000 ? 'bigcoin' : 'turn'); await this.show('fx', { fx: e.fx, ch: pl.ch, seat: e.p }, '当外'.includes(e.fx || '-') ? 1500 : 900, on, () => card(s, { ...e, cls: 'low', icon: '突', head: 'とつぜんのできごと' })); break;
      case 'eco': { this.hud(s); if (bgmName() !== 'wind') this.song(s, true); const x = ECO[e.k]; se(x?.tone === 'bad' ? 'lose' : 'month'); await this.show('eco', { k: e.k, ch: s.players[s.pi].ch, seat: s.pi }, 1100, on, () => pop(x ? `<div class="news ecn ${x.tone}"><h2>${x.name}</h2><p>${x.text}</p><p class="ef">${x.effect}<b>${e.left}か月つづく見こみ</b></p></div>` : `<div class="news ecn"><h2>${esc(e.end)}がおわった</h2><p>いつもの景気にもどった。</p></div>`, { time: x ? 3000 : 1500, hold: opt.hold, cls: x ? 'low' : '' })); break; }
      case 'stamp': this.hud(s); se('stamp'); await pop(`<div class="stamp"><div>${mark(T(e.town).mark)}<b>${T(e.town).name}</b><small>${T(e.town).pref}</small></div><p>駅スタンプ！ ＋${yen(e.v)}</p></div>`, { time: 950 }); break;
      case 'stampBonus': this.hud(s); se('fanfare'); burst(3, 'conf'); await pop(`<div class="gold"><small>${esc(pl.name)}社長</small><h1>${e.title}</h1><p class="pz">お祝い金<b>${yenW(e.v)}</b></p><p>${e.gift ?? TICKETS[e.ticket].name}！</p></div>`, { time: 2800 }); break;
      case 'gotTicket': this.hud(s); se('ticket'); if (!this.mine(e.p)) await pop(`<div class="use"><small>${esc(pl.name)}社長が手に入れた</small>${TIC(e.id)}</div>`, { time: 900 }); break;
      case 'arrive': {
        this.hud(s); se('fanfare'); burst(7);
        await pop(`<div class="arrive"><div class="lan">${FEST}</div>${face(pl.ch, e.p, 'happy')}<h1>${T(e.town).name}に一番乗り！</h1><p>${esc(pl.name)}社長、お祭りにとうちゃく！</p><p class="pz">ごほうび<b>${yenW(e.v)}</b></p></div>`, { time: 4600 }); break;
      }
      case 'visit': break;
      case 'bought': this.hud(s); se('bigcoin'); await pop(`<div class="buy" style="--c:${SEAT_COLORS[e.p]}"><small>${esc(pl.name)}社長・${T(e.town).name}</small>${[...e.bought.map(i => [i, 'お買い上げ']), ...e.upped.map(i => [i, LV_NAME[s.lv[i]]])].map(([i, w]) => `<p><b>${SHOPS[i].name}</b><i>${w}</i></p>`).join('')}</div>`, { time: 1100 + 200 * (e.bought.length + e.upped.length) }); break;
      case 'mono': se('fanfare'); burst(2, 'conf'); await pop(`<div class="gold"><div class="mk">${mark(T(e.town).mark)}</div><h1>${T(e.town).name}を町おこし！</h1><p>${esc(pl.name)}社長がこの町のお店をぜんぶ集めた！<br>この町の収益が2倍に！</p></div>`, { time: 2400 }); break;
      case 'typhoonOn': M.syncTy(s); this.hud(s); se('wind'); M.shake = .6; s.ty.lv === 3 ? bgm('wind') : this.song(s); await card(s, { text: `${e.lead} ${pl.name}社長に、台風小僧ビュー太がくっついた！`, art: typhoon(s.ty.lv), tone: 'bad' }); break;
      case 'typhoon': this.hud(s); if (!e.calm) { se('wind'); M.shake = .3 + s.ty.lv * .15; } await card(s, { text: e.text, v: e.v, art: typhoon(s.ty.lv, e.calm ? 'sleep' : ''), tone: e.calm ? '' : 'bad' }); break;
      case 'typhoonGrow': this.hud(s); se('wind'); M.shake = 1; if (e.lv === 3) bgm('wind'); await pop(`<div class="grow">${typhoon(e.lv)}<h1>${e.lv === 3 ? '大嵐ビュー太になった！' : '突風ビュー太に育った！'}</h1><p>${e.lv === 3 ? '早く温泉（湯けむり駅）へ！ それとも、だれかとすれちがう？' : 'いたずらが、ちょっと強くなった…'}</p></div>`, { time: 2300 }); break;
      case 'typhoonOff': M.syncTy(s); this.hud(s); se('warp'); this.song(s); await card(s, { text: e.text, art: typhoon(1), tone: 'good' }); break;
      case 'typhoonMove': { M.ty.show = true; const n = NODES[e.path[0]]; M.ty.x = n.x; M.ty.y = n.y; M.lookNode(e.path.at(-1)); se('wind'); await sleep(ms(250)); await M.tyMove(e.path, ms(330)); await pop(`<div class="small">${typhoon(s.ty.lv)}<p>ビュー太が <b>${esc(s.players[e.target].name)}社長</b> の現金のにおいに寄ってきた…</p></div>`, { time: 1000 }); break; }
      case 'news': this.hud(s); se('month'); await pop(`<div class="news"><h2>列島しんぶん</h2><p>${esc(e.text)}</p>${e.gains?.some(v => v) ? `<ul>${s.players.map(p => e.gains[p.i] ? `<li>${face(p.ch, p.i, e.gains[p.i] < 0 ? 'sad' : 'happy')}<b class="${e.gains[p.i] < 0 ? 'neg' : ''}">${e.gains[p.i] > 0 ? '＋' : ''}${yenW(e.gains[p.i])}</b></li>` : '').join('')}</ul>` : ''}${e.ids ? `<ul>${s.players.map(p => `<li>${face(p.ch, p.i, 'happy')}<b>${e.gifts?.[p.i] ?? TICKETS[e.ids[p.i]].name}</b></li>`).join('')}</ul>` : ''}</div>`, { time: 2500, hold: opt.hold }); break;
      case 'settle': this.hud(s); bgm('title'); await this.settle(e, s); break;
      case 'skill': this.hud(s); await pop(`<div class="small sk">${face(pl.ch, e.p, 'happy')}<p><b>得意わざ</b>${esc(e.text)}</p></div>`, { time: 1100 }); break;
      case 'final': this.extended = false; this.hud(s); await finale(e.res, s, () => on() && !this.extended); break;
      case 'extend': this.hud(s); se('whistle'); burst(3, 'conf'); await pop(`<div class="open"><h1>旅はつづく！</h1><p>あと${e.n}年、${s.cfg.years}年目まで走ります</p><div class="faces">${s.players.map(p => `<span>${face(p.ch, p.i, 'happy')}<small>${esc(p.name)}</small></span>`).join('')}</div></div>`, { time: 2600 }); break;
    }
    if (on() && !['move', 'warp', 'typhoonMove'].includes(e.t)) M.syncTy(s);
  }

  chart(s) {
    const n = Math.max(...s.players.map(p => p.hist.length)), mx = Math.max(1, ...s.players.flatMap(p => p.hist)), X = i => 14 + i * (292 / Math.max(1, n)), Y = v => 112 - v / mx * 98;
    return `<svg class="chart" viewBox="0 0 320 126" role="img" aria-label="総資産のうつりかわり"><path d="M14 112H306M14 63H306M14 14H306" stroke="#d9cfe0" stroke-width="1"/>${s.players.map(p => { const h = [10000, ...p.hist]; return `<polyline points="${h.map((v, i) => X(i) + ',' + Y(v)).join(' ')}" fill="none" stroke="${SEAT_COLORS[p.i]}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${X(h.length - 1)}" cy="${Y(h.at(-1))}" r="5" fill="${SEAT_COLORS[p.i]}" stroke="#fff" stroke-width="2"/>`; }).join('')}</svg>`;
  }
  async settle(e, s) {
    se('fanfare');
    await sheet(`<h2 class="hd">${e.year}年目のけっさん</h2>${this.chart(s)}<div class="tbl">${e.rank.map((i, k) => { const p = s.players[i]; return `<div class="ln" style="--c:${SEAT_COLORS[i]}"><b class="no">${k + 1}</b><span>${face(p.ch, i, k ? 'n' : 'happy')}</span><div><small>${esc(p.name)}社長</small><b>${yenW(e.assets[i])}</b><small class="inc">お店の収益 <i>＋${yenW(e.inc[i])}</i></small></div></div>`; }).join('')}</div><button class="btn red wide" data-r="1">つぎへ</button>`, { cls: 'full', close: false, on: { init: (w, d) => { if (this.autoNext()) setTimeout(() => d(1), ms(this.autoNext())); } } });
  }
  autoNext() { return this.net ? 9000 : this.s.players.some(p => this.mine(p.i)) ? 0 : 2500; }
  hostLeft() { $('.extwait')?.remove(); }
  // 最終結果の表。のばす年数を返す（終わるなら 0）。wait=通信で参加している側は、部屋をつくった人が決めるのを待つ
  async results(r, s, wait = false) {
    if (this.ended.has(s) || this.extended) return 0;
    this.hud(s); const b0 = [...r.rank].sort((a, b) => r.base[b] - r.base[a]), was = b0.indexOf(r.rank[0]), room = MAX_YEARS - s.cfg.years, ys = [1, 3, 5, 10, 20, 50].filter(n => n <= room);
    const more = wait ? '<p class="mt extwait">部屋をつくった人が年数をのばすと、このまま続きがはじまります</p>' : ys.length ? `<div class="ext"><h3>まだまだ走る？</h3><p class="mt">いまの会社のまま、年数をのばせます。賞金も受け取れます。</p><div class="seg">${ys.map(n => `<button data-r="${n}">＋${n}年</button>`).join('')}</div></div>` : '';
    const a = await sheet(`<h2 class="hd">さいしゅう結果<small>${s.cfg.years}年間</small></h2><div class="champ">${face(s.players[r.rank[0]].ch, r.rank[0], 'happy')}<h1>${esc(s.players[r.rank[0]].name)}社長の優勝！</h1>${was > 0 ? `<p class="flip">決算${was + 1}位から、賞金で大逆転！</p>` : ''}</div>${more}${this.chart(s)}<div class="tbl">${r.rank.map((i, k) => { const p = s.players[i]; return `<div class="ln" style="--c:${SEAT_COLORS[i]}"><b class="no">${k + 1}</b><span>${face(p.ch, i, k ? 'n' : 'happy')}</span><div><small>${esc(p.name)}社長</small><b>${yenW(r.total[i])}</b><small class="br"><i>決算 ${yenW(r.base[i])}</i>${r.total[i] > r.base[i] ? ` <i>＋賞金 ${yenW(r.total[i] - r.base[i])}</i>` : ''}</small><small class="br"><i>一番乗り ${p.arrive}回</i> <i>スタンプ ${p.stamps.length}</i></small></div></div>`; }).join('')}</div><button class="btn red wide" data-r="0">${wait ? 'タイトルへもどる' : 'ここで終わる'}</button>${wait || !ys.length ? '' : '<p class="mt sm">あとからでも、タイトルの「つづきから」で年数をのばせます（新しくはじめるまで残ります）</p>'}`, { cls: 'full', close: false, on: { init: (w, d) => { this.endResults = () => d(null); } } });
    this.endResults = null; return +a || 0;
  }

  // ---- 社長に聞く ----
  async ask(pi, req, s) {
    this.s = s; this.hud(s); this.stopAsk?.();
    let dead = false; const quit = new Promise(r => this.stopAsk = () => { dead = true; closeSheets(); r('AUTO'); });
    const go = async () => {
      const p = s.players[pi];
      if (opt.handoff && this.last !== pi && s.players.filter(q => this.mine(q.i)).length > 1) await sheet(`<div class="hand" style="--c:${SEAT_COLORS[pi]}">${face(p.ch, pi, 'happy')}<h2>${esc(p.name)}社長の番です</h2><p class="mt">端末をわたしてから押してください</p></div><button class="btn red wide ok" data-r="1">はじめる</button>`, { cls: 'mid', close: false });
      this.last = pi; if (req.k === 'move' && req.opts.length === 1 && !opt.step) return { to: req.opts[0] }; if (GUIDE[req.k]) await this.guide(req.k, p, s);
      if (dead) return 'AUTO'; // 手引きの間に打ち切られたら、古い入力を出さない
      return this['ask_' + req.k](p, req, s);
    };
    const a = await Promise.race([go(), quit]);
    this.stopAsk = null;
    if (req.k === 'main') {
      $('#btnDice').onclick = $('#btnTic').onclick = null;
      $('#btnDice').classList.remove('pulse');
    }
    this.bar(false); this.map.hi = null; this.map.sel = -1; this.pickCb = this.steps = null; $('#go').className = ''; $('#mv').hidden = $('#go').hidden = $('#tips').hidden = true; return a;
  }
  // はじめての人への手引き（それぞれ1回だけ）
  async guide(k, p, s) {
    if (!opt.guide || opt.seen.has(k)) return; opt.seen.add(k); opt.onSeen();
    const [h, t] = GUIDE[k](s), r = await sheet(`<div class="coach">${face(p.ch, p.i, 'happy')}<h2>${h}</h2></div><p class="ct">${t}</p><div class="row"><button class="btn sm" data-r="skip">手引きはいらない</button><button class="btn red ok" data-r="1">わかった</button></div>`, { cls: 'mid', close: false });
    if (r === 'skip') { Object.keys(GUIDE).forEach(x => opt.seen.add(x)); opt.onSeen(); }
  }
  ask_main(p, req, s) {
    return new Promise(res => {
      this.map.lookNode(p.pos); this.bar(true); $('#btnDice').classList.add('pulse');
      const end = v => { $('#btnDice').onclick = $('#btnTic').onclick = null; $('#btnDice').classList.remove('pulse'); res(v); };
      const g = goals(s, p.i)[0], T = $('#tips'); T.hidden = !g;
      if (g) { T.innerHTML = `<button class="goal"><i>つぎの目標</i>${esc(g.text)}</button>`; T.firstChild.onclick = () => { if (g.town < 0) return this.stamps(p.i, s); se('tap'); this.map.lookNode(g.town); this.map.free = false; $('#btnBack').hidden = false; }; }
      $('#btnDice').onclick = () => { se('tap'); end({ roll: 1 }); };
      $('#btnTic').onclick = async () => { se('tap'); const a = await this.ticketMenu(p, req, s); if (a) end(a); };
    });
  }
  async ticketMenu(p, req, s) {
    for (;;) {
      if (!p.tickets.length) { await sheet('<h2 class="hd">きっぷ入れ</h2><p class="mt">まだ1枚もない。黄色い「きっぷ売り場」に止まろう！</p>'); return null; }
      const r = await sheet(`<h2 class="hd">きっぷ入れ<small>${p.tickets.length}/8枚</small></h2>${req.lock ? '<p class="mt">鍵をかけられて、この番はきっぷを使えない。</p>' : req.used ? '<p class="mt">この番は、もうきっぷを使った。</p>' : ''}<div class="tlist">${p.tickets.map((id, i) => `<button data-r="${i}" ${req.used ? 'disabled' : ''}>${TIC(id)}<div><small class="${TICKETS[id].kind}">${KIND[TICKETS[id].kind]}</small><p>${TICKETS[id].desc}</p></div></button>`).join('')}</div>`);
      if (r == null) return null; const t = p.tickets[+r], T = TICKETS[t]; let arg;
      if (T.arg === 'foe') { const x = await sheet(`<h2 class="hd">だれに使う？</h2><div class="who">${s.players.filter(q => q !== p).map(q => `<button data-r="${q.i}" style="--c:${SEAT_COLORS[q.i]}">${face(q.ch, q.i)}<b>${esc(q.name)}</b><small>${yen(assetsOf(s, q.i))}</small></button>`).join('')}</div>`); if (x == null) continue; arg = +x; }
      else if (T.arg === 'num' || T.arg === 'num2') { const x = await sheet(`<h2 class="hd">いくつ進む？</h2><p class="mt">お祭りの町まで あと${distFrom(s.fest, s.cfg.world)[p.pos]}</p><div class="nums">${[1, 2, 3, 4, 5, 6].map(n => T.arg === 'num2' ? n + 6 : n).map(n => `<button data-r="${n}">${n}</button>`).join('')}</div>`); if (x == null) continue; arg = +x; }
      else if (T.arg === 'region') { const x = await sheet(`<h2 class="hd">${t === 'tsuhan' ? 'どの地方のお店を買う？' : 'どの地方へ飛ぶ？'}</h2><p class="mt">お祭りは ${REGIONS[TOWNS[s.fest].region].name}の ${TOWNS[s.fest].name}</p><div class="regs">${Object.entries(REGIONS).filter(([k]) => s.cfg.world || !OVERSEAS.includes(k)).map(([k, v]) => `<button data-r="${k}" style="--c:${v.color}">${v.name}</button>`).join('')}</div>`); if (x == null) continue; arg = x; }
      else { const x = await sheet(`<div class="use">${TIC(t)}<p>${T.desc}</p></div><div class="row"><button class="btn" data-r="">もどる</button><button class="btn red" data-r="y">使う</button></div>`, { cls: 'mid', close: false }); if (x == null) continue; }
      return arg === undefined ? { t } : { t, arg };
    }
  }
  ask_move(p, req, s) { return new Promise(res => { this.last_walk = null; opt.step && req.n > 0 ? this.stepMove(p, req, s, res) : this.pickMove(p, req, s, res); }); }
  // 進み方の切り替え。えらんだ方を、つぎの番からも使う
  moveMode(p, req, s, res) {
    const m = $('#mv'); m.hidden = !(req.n > 0); m.innerHTML = [['一気に進む', false], ['1マスずつ', true]].map(([t, v]) => `<button data-v="${v ? 1 : ''}" class="${!!opt.step === v ? 'on' : ''}">${t}</button>`).join('');
    m.querySelectorAll('button').forEach(b => { b.onclick = () => { const v = !!b.dataset.v; if (v === !!opt.step || this.steps?.busy) return; se('tap'); opt.step = v; opt.onStep(); this.steps = null; this.map.hi = null; this.map.sel = -1; $('#tips').hidden = true; if (v) this.stepMove(p, req, s, res); else { this.standAt(p.i, p.pos, s); this.pickMove(p, req, s, res); } }; });
  }
  standAt(i, at, s) { const T = this.map.tok[i], n = NODES[at]; Object.assign(T, { x: n.x, y: n.y, hop: 0, sea: this.map.isSea(at) }); this.map.syncTy(s); }
  // 1マスずつ、自分で進む。決めるまでは「1つもどる」でやり直せる
  stepMove(p, req, s, res) {
    const me = this.steps = { busy: false }, M = this.map, W = s.cfg.world, fs = festStop(s), d = distFrom(s.fest, W), path = [p.pos], live = () => this.steps === me;
    const name = i => NODES[i].town >= 0 ? TOWNS[NODES[i].town].name : SPACE[NODES[i].type].name;
    const toward = (from, i) => { const q = [from, i]; for (let k = 0; k < 14 && NODES[q.at(-1)].town < 0; k++) { const o = stepsFrom(q, -1, W); if (o.length !== 1) break; q.push(o[0]); } const e = q.at(-1); return name(NODES[e].town < 0 ? i : e); };
    const go = async (to, back) => {
      if (me.busy || !live()) return; me.busy = true; const at = path.at(-1); M.hi = null; M.free = false; $('#btnBack').hidden = true; M.goal.z = M.base; $('#go').classList.add('busy');
      if (back) path.pop(); else path.push(to);
      await M.moveAlong(p.i, [at, to], ms(230), sea => se(sea ? 'wave' : 'step'), s.ty.on === p.i); if (!live()) return; me.busy = false; $('#go').classList.remove('busy'); draw();
    };
    const back = () => { if (path.length > 1) go(path.at(-2), true); };
    const done = () => { if (me.busy || !live()) return; se('tap'); this.last_walk = { p: p.i, path: [...path], k: 0 }; res({ to: path.at(-1), path: [...path] }); };
    const draw = () => {
      const at = path.at(-1), left = at === fs && path.length > 1 ? 0 : req.n - path.length + 1, nx = left ? stepsFrom(path, fs, W) : [], G = $('#go'), n = NODES[at];
      M.hi = new Map((left ? nx : [at]).map(i => [i, d[i]])); M.sel = left ? -1 : at; this.bar(false, left ? '進む方のマスか、下のボタンを押す' : 'ここでよければ「ここに止まる」');
      G.hidden = false; G.className = 'stp'; G.innerHTML = `<div class="st"><em>のこり<b>${left}</b>マス</em><small><b>${name(at)}</b>${at === s.fest ? 'お祭りの町！' : `お祭りまで${d[at]}`}</small><button class="bk" ${path.length > 1 ? '' : 'disabled'}>1つもどる</button></div><div class="dirs">${left ? nx.map(i => `<button class="btn" data-i="${i}"><svg viewBox="0 0 24 24" aria-hidden="true" style="transform:rotate(${Math.round(Math.atan2(NODES[i].y - n.y, NODES[i].x - n.x) * 180 / Math.PI)}deg)"><path d="M3 9h9V4l9 8-9 8v-5H3z"/></svg><span>${toward(at, i)}<small>${i === s.fest ? 'お祭りの町！' : `あと${d[i]}`}</small></span></button>`).join('') : '<button class="btn red stop">ここに止まる</button>'}</div>`;
      $('.bk', G).onclick = back; const st = $('.stop', G); if (st) st.onclick = done; G.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => go(+b.dataset.i); });
    };
    this.pickCb = i => { if (me.busy) return true; if (path.length > 1 && i === path.at(-2) && !M.hi?.has(i)) { back(); return true; } if (!M.hi?.has(i)) return false; if (i === path.at(-1)) done(); else go(i); return true; };
    this.moveMode(p, req, s, res); M.lookNode(p.pos); draw();
  }
  // もう自分で進めた道は、くり返して見せない
  walkedBy(e, s) {
    const w = this.last_walk; if (!w || w.p !== e.p || !e.path.every((n, j) => w.path[w.k + j] === n)) { this.last_walk = null; return false; }
    w.k += e.path.length - 1; if (w.k >= w.path.length - 1) this.last_walk = null; this.map.syncTy(s); return true;
  }
  pickMove(p, req, s, res) {
      $('#go').className = ''; this.moveMode(p, req, s, res);
      const d = distFrom(s.fest, s.cfg.world), M = this.map; M.hi = new Map(req.opts.map(i => [i, d[i]])); M.frame([p.pos, ...req.opts]); this.bar(false, '光っている駅をタップして行き先をえらぶ');
      const adv = moveAdvice(s, p.i, req.opts, !!req.bargain), best = adv[0]?.to ?? [...req.opts].sort((a, b) => d[a] - d[b])[0], tips = $('#tips');
      const show = i => {
        M.sel = i; const n = NODES[i], T = n.town >= 0 ? TOWNS[n.town] : null, free = T ? T.shops.filter(x => s.own[x] < 0).length : 0, why = adv.find(x => x.to === i);
        $('#go').hidden = false; $('#go').innerHTML = `<span>${T ? mark(T.mark) : nodeIcon(n.type, n.sea)}</span><div><b>${T ? T.name : SPACE[n.type].name}</b>${why ? `<small class="why">${esc(why.text)}</small>` : ''}${why?.tag === 'fest' ? '' : `<small>${i === s.fest ? 'お祭りの町！' : `お祭りまで あと${d[i]}`}${T ? `・空き${free}軒` : ''}</small>`}</div><button class="btn red">ここへ行く</button>`;
        $('#go button').onclick = () => { se('tap'); res({ to: i }); };
        tips.hidden = adv.length < 2; tips.innerHTML = adv.map((x, k) => `<button data-to="${x.to}" class="tip t-${x.tag} ${x.to === i ? 'on' : ''}">${k ? '' : '<i>おすすめ</i>'}${TAG[x.tag]}</button>`).join('');
        tips.querySelectorAll('button').forEach(q => { q.onclick = () => { se('tap'); show(+q.dataset.to); }; });
      };
      this.pickCb = i => { if (!M.hi.has(i)) return false; if (M.sel === i) { se('tap'); res({ to: i }); } else { se('tap'); show(i); } return true; };
      show(best);
  }
  async ask_shop(p, req, s) {
    const T = TOWNS[req.town], sel = new Set(), cost = i => s.own[i] === p.i ? upPrice(s, p.i, i) : shopPrice(s, p.i, i, !!req.bargain), pick = () => [[...sel].filter(i => s.own[i] < 0), [...sel].filter(i => s.own[i] === p.i)], sum = () => [...sel].reduce((a, i) => a + cost(i), 0);
    const row = i => { const o = s.own[i], q = SHOPS[i], mine = o === p.i, max = mine && s.lv[i] >= 2, foe = o >= 0 && !mine, no = foe || max || (!sel.has(i) && cost(i) + sum() > p.cash); const inc = Math.round(q.price * q.rate / 100); return `<button data-a="t" data-i="${i}" class="shop ${sel.has(i) ? 'sel' : ''} ${o >= 0 ? 'own' : ''}" ${no ? 'disabled' : ''} style="--c:${o >= 0 ? SEAT_COLORS[o] : 'transparent'}"><i class="ck"></i><div><b>${kd(s, i)}${q.name}</b><small>${foe ? esc(s.players[o].name) + '社長のお店' : max ? '大繁盛（これ以上は大きくできない）' : mine ? `自分のお店を${LV_NAME[s.lv[i] + 1]}する` : `収益 年${yen(inc)}（${q.rate}%）`}</small></div><em>${foe || max ? '' : yen(cost(i))}</em></button>`; };
    const draw = w => { $('.shops', w).innerHTML = T.shops.map(row).join(''); const v = buyPreview(s, p.i, ...pick(), !!req.bargain);
      $('.tot', w).innerHTML = `<div><small>のこる現金</small><b class="${v.warn ? 'neg' : ''}">${yenW(v.cash)}</b></div><div><small>1年の収益</small><b>${yenW(v.incomeBefore)}</b>${sel.size ? `<strong class="pos">＋${yenW(v.incomeAfter - v.incomeBefore)}</strong>` : ''}</div>${v.mono ? `<p class="up">町おこし達成！ ${T.name}の収益が2倍</p>` : ''}${v.combos.slice(0, 2).map(c => `<p class="up">「${KINDS[c.kind].name}」${c.n}軒！ この業種の収益＋${pct(c.rate)}</p>`).join('')}${v.combos.length > 2 ? `<p class="up">ほか${v.combos.length - 2}業種ものれん会アップ！</p>` : ''}${v.warn ? `<p class="warn">${esc(v.warn)}</p>` : ''}`; $('.ok', w).textContent = sel.size ? `${yen(sum())}で買う` : '買わない'; };
    const free = T.shops.filter(i => s.own[i] < 0 || s.own[i] === p.i).length === T.shops.length;
    const r = await sheet(`<div class="town"><span>${mark(T.mark)}</span><div><small>${T.pref}・${REGIONS[T.region].name}</small><h2>${T.name}</h2></div></div>${req.bargain ? '<p class="sale">そろばん効果で半額！</p>' : ''}${ecoOf(s)?.price ? `<p class="sale">${ecoOf(s).name}で${ecoOf(s).price < 100 ? `お店が${100 - ecoOf(s).price}％引き` : `お店が${ecoOf(s).price - 100}％高い`}</p>` : ''}${free ? '<p class="mt">ぜんぶ集めると「町おこし」。この町の収益が2倍！</p>' : ''}<div class="shops"></div><div class="tot"></div><div class="row"><button class="btn sm" data-a="all">買えるだけ</button><button class="btn red ok" data-r="ok"></button></div>`, {
      close: false, on: {
        init: draw, t: (b, w) => { const i = +b.dataset.i; sel.has(i) ? sel.delete(i) : sel.add(i); draw(w); },
        all: (b, w) => { // 空き店を安い順に、残ったお金で自分のお店の増築も
          sel.clear(); const by = [...T.shops].sort((a, b) => cost(a) - cost(b));
          for (const ok of [i => s.own[i] < 0, i => s.own[i] === p.i && s.lv[i] < 2]) for (const i of by) if (ok(i) && sum() + cost(i) <= p.cash) sel.add(i);
          draw(w);
        },
      },
    });
    if (r == null) return { buy: [], up: [] };
    const [buy, up] = pick(); return { buy, up };
  }
  async ask_choose(p, req, s) {
    const T = req.town >= 0 ? TOWNS[req.town] : null; se('turn'); cue('gate');
    const r = await sheet(`<div class="chs"><span>${T ? mark(T.mark) : face(p.ch, p.i)}</span><div><small>${req.head ? esc(req.head) : T ? T.name + 'だけのできごと' : 'とつぜんのできごと'}</small><p>${esc(req.text)}</p></div></div>${req.note ? `<p class="mt">${esc(req.note)}<br>いまの現金 ${yen(p.cash)}</p>` : ''}<div class="row chr"><button class="btn" data-r="1">${esc(req.opts[1])}</button><button class="btn red" data-r="0">${esc(req.opts[0])}</button></div>`, { cls: 'mid', close: false });
    cue(null); return { n: r == null ? 1 : +r };
  }
  async ask_pick(p, req) { se('ticket'); return { id: await sheet(`<h2 class="hd">きっぷ売り場</h2><p class="mt">1枚えらんで持っていける</p><div class="tlist">${req.list.map(id => `<button data-r="${id}">${TIC(id)}<div><small class="${TICKETS[id].kind}">${KIND[TICKETS[id].kind]}</small><p>${TICKETS[id].desc}</p></div></button>`).join('')}</div>`, { close: false }) }; }
  async ask_discard(p, req) { return { id: await sheet(`<h2 class="hd">きっぷ入れがいっぱい！</h2><p class="mt">「${TICKETS[req.id].name}」と入れかえるきっぷは？</p><div class="tlist slim">${p.tickets.map(id => `<button data-r="${id}">${TIC(id)}</button>`).join('')}</div><button class="btn wide" data-r="">新しいきっぷをあきらめる</button>`, { close: false }) }; }
  async ask_sell(p, req, s) { const r = await sheet(`<h2 class="hd">お金が足りない！</h2><p class="mt">いま <b class="neg">${yen(p.cash)}</b>。手放すお店をえらぼう（定価の7割）</p><div class="shops">${shopsOf(s, p.i).map(i => `<button data-r="${i}" class="shop"><div><b>${SHOPS[i].name}</b><small>${TOWNS[SHOPS[i].town].name}・収益 年${yen(shopIncome(s, i))}</small></div><em>＋${yen(Math.round(shopValue(s, i) * .7))}</em></button>`).join('')}</div>`, { close: false }); return { i: +r }; }

  // ---- いつでも見られる情報 ----
  tapNode(i) {
    if (this.pickCb) { if (this.pickCb(i)) return; }
    const n = NODES[i]; if (n.town < 0 || !this.s) return; se('tap'); const s = this.s, T = TOWNS[n.town], o = townOwner(s, n.town);
    sheet(`<div class="town"><span>${mark(T.mark)}</span><div><small>${T.pref}・${REGIONS[T.region].name}</small><h2>${T.name}</h2></div></div>${o >= 0 ? `<p class="mt"><b>${esc(s.players[o].name)}社長</b>が町おこし中（収益2倍）</p>` : ''}<div class="shops">${T.shops.map(x => `<div class="shop ${s.own[x] >= 0 ? 'own' : ''}" style="--c:${s.own[x] >= 0 ? SEAT_COLORS[s.own[x]] : 'transparent'}"><div><b>${kd(s, x)}${SHOPS[x].name}</b><small>${s.own[x] >= 0 ? esc(s.players[s.own[x]].name) + '社長 ' + LV_NAME[s.lv[x]] : '空き'}・収益 年${yen(shopIncome(s, x))}</small></div><em>${yen(shopValue(s, x))}</em></div>`).join('')}</div>`);
  }
  async company(pi) {
    const s = this.s; for (;;) {
      const p = s.players[pi], own = shopsOf(s, pi), by = {}; own.forEach(i => (by[SHOPS[i].town] ||= []).push(i));
      const r = await sheet(`<div class="tabs">${s.players.map(q => `<button data-r="p${q.i}" class="${q.i === pi ? 'on' : ''}" style="--c:${SEAT_COLORS[q.i]}">${face(q.ch, q.i)}</button>`).join('')}</div><h2 class="hd">${esc(p.name)}商会<small>${ranking(s).indexOf(pi) + 1}位</small></h2><div class="facts"><div><small>総資産</small><b>${yenW(assetsOf(s, pi))}</b></div><div><small>持っている現金</small><b>${yenW(p.cash)}</b></div><div><small>お店の収益（1年）</small><b>${yenW(incomeOf(s, pi))}</b></div><div><small>お祭り一番乗り</small><b>${p.arrive}回</b></div></div>${this.now(p)}${this.deep(s, pi)}<button class="btn wide" data-r="st">スタンプ帳を見る（${p.stamps.length}か所）</button><h3>きっぷ</h3><div class="tics">${p.tickets.map(TIC).join('') || '<p class="mt">なし</p>'}</div><h3>お店 ${own.length}軒</h3><div class="owned">${Object.entries(by).map(([t, a]) => `<div><b>${TOWNS[t].name}${townOwner(s, +t) === pi ? '<i>町おこし</i>' : ''}</b>${a.map(i => `<p><span>${kd(s, i)}${SHOPS[i].name}${s.lv[i] ? `（${LV_NAME[s.lv[i]]}）` : ''}</span><em>${yen(shopIncome(s, i))}</em></p>`).join('')}</div>`).join('') || '<p class="mt">まだお店を持っていない</p>'}</div>`, { cls: 'full' });
      if (r == null) return; if (r === 'st') { if (await this.stamps(pi, s) === 'map') return; } else pi = +r[1];
    }
  }
  now(p) { // いま列車についている効果
    const a = [p.guard && '風よけお守り', p.tairyo && '大漁旗（みのり3倍）', p.fes && '次のお祭り賞金1.5倍', p.safe > 0 && `保険 あと${p.safe}回`, p.boost && `進む数＋${p.boost.add} あと${p.boost.n}回`, p.slow > 0 && `のろのろ あと${p.slow}回`, p.lock > 0 && `きっぷ使えず あと${p.lock}回`, p.stop > 0 && '次の番はお休み'].filter(Boolean);
    return a.length ? `<h3>いまの効果</h3><ul class="gl">${a.map(x => `<li>${x}</li>`).join('')}</ul>` : '';
  }
  deep(s, pi) { // 得意わざ・あと少しの目標・のれん会
    const k = skillOf(s, pi), g = goals(s, pi);
    return `${k ? `<p class="skl"><b>得意わざ「${k.name}」</b>${k.text}</p>` : ''}${g.length ? `<h3>あと少しで達成</h3><ul class="gl">${g.map(x => `<li>${esc(x.text)}</li>`).join('')}</ul>` : ''}${s.cfg.combo ? `<h3>のれん会<small>同じ業種を集めると収益アップ</small></h3><div class="cmb">${comboOf(s, pi).map(c => `<div class="${c.step ? 'on' : ''}"><i class="kd k-${c.kind}">${KINDS[c.kind].icon}</i><b>${KINDS[c.kind].name}</b><small>${c.n}軒${c.step ? ` ＋${pct(c.rate)}` : ''}${c.next ? `<br>あと${c.next - c.n}軒で${c.step ? 'さらに' : ''}アップ` : '<br>最高！'}</small></div>`).join('')}</div>` : ''}`;
  }
  async stamps(pi, s = this.s) {
    const p = s.players[pi], has = t => p.stamps.includes(t.i), g = r => TOWNS.filter(t => t.region === r && inPlay(s, t.i)), n = TOWNS.filter(t => t.region === 'islands' && has(t)).length;
    const a = await sheet(`<h2 class="hd">${esc(p.name)}のスタンプ帳</h2><button class="btn wide" data-r="map">まだの町を全体図で見る</button><div class="facts"><div><small>都道府県</small><b>${prefsOf(p)} / ${PREFS.length}</b></div><div><small>離島</small><b>${n} / 15</b></div></div><p class="mt">10・20・30・40・47都道府県、離島3・7・11・15か所、地方ぜんぶでお祝い金！</p>${Object.keys(REGIONS).filter(r => g(r).length).map(r => `<h3>${REGIONS[r].name}<small>${g(r).filter(has).length}/${g(r).length}</small></h3><div class="stb">${g(r).map(t => `<div class="${has(t) ? 'got' : ''}">${mark(t.mark)}<b>${t.name}</b></div>`).join('')}</div>`).join('')}`, { cls: 'full' });
    if (a === 'map') this.onStampMap?.(pi); return a;
  }
}

const GUIDE = {
  main: s => ['まずはサイコロ！', `赤い「サイコロ」を押すと列車が進みます。めざすのは、お祭りの町 <b>${TOWNS[s.fest].name}</b>。${s.cfg.exact === false ? '' : 'ぴったりの目で止まると到着です。'}「きっぷ」を使うと、もっと速く進めることも。`],
  move: () => ['行き先をえらぼう', '光っている駅のどれかへ進めます。迷ったら、<b>「おすすめ」のまま「ここへ行く」</b>で大丈夫。慣れたら、お店やきっぷも狙ってみましょう。上の<b>「1マスずつ」</b>を押すと、列車を1マスずつ自分で動かせます。'],
  shop: s => ['お店を買おう', `お店は毎年3月の終わりにお金を生みます。同じ町をぜんぶ集めると<b>収益2倍</b>${s.cfg.combo ? '、同じ業種を全国で集めても<b>収益アップ</b>' : ''}。現金は少し残しておくと安心です。`],
};
export const HELP = `<h2 class="hd">あそびかた</h2><div class="help">
<h3>めざすもの</h3><p>動物の社長になって列車で全国をめぐり、お店を集めて、決められた年数のあとに<b>いちばんのお金持ち会社</b>になれば優勝！</p>
<h3>自分の番にすること</h3><ol><li>使いたければ「きっぷ」を1枚使う</li><li>サイコロをふる</li><li>光っている駅から行き先をえらぶ（「1マスずつ」に切り替えると、自分で1マスずつ進める）</li><li>止まった駅でお買い物やできごと</li></ol>
<p>迷ったら「おすすめ」のままでOK。「つぎの目標」を押すと、その町が地図に出る。</p>
<h3>お祭りの町</h3><p>屋台が立っている町へ一番乗りすると、大きなごほうび。目がぴったりで止まらないと到着にならない。近づいたら「ぴたりきっぷ」や「大またきっぷ」の出番。通りかかっただけで到着にしたい時は、「メニュー → せってい」で変えられる。</p>
<h3>駅のしるし</h3>${Object.entries(SPACE).filter(([k]) => k !== 'town').map(([k, v]) => `<div class="hk"><span>${nodeIcon(k)}</span><p><b>${v.name}</b>${{ gain: 'お金が増える。秋はとくに多い', loss: 'お金が減る。冬はとくに多い', ticket: 'きっぷを3枚から1枚えらべる', onsen: 'ビュー太を追いはらえる', event: 'なにが起きるかわからない' }[k]}</p></div>`).join('')}
<h3>台風小僧ビュー太</h3><div class="hk"><span>${typhoon(1)}</span><p><b>現金のにおいが大好き！</b>いちばん現金を持っている社長に近づき、くっつくと毎回いたずらする。お店を買って現金を減らす、湯けむり駅に止まる、だれかとすれちがってうつす、の3つで身を守ろう</p></div>
<h3>その町だけのできごと</h3><p>町に止まると、その町でしか起きないできごとが起きることがある。お店を持っている町だと、もっと得するものも。</p>
<h3>海外の国</h3><p>韓国・北朝鮮・台湾に入って、はじめて町に止まると入国審査がある。ていねいに申告すれば手数料だけで通れる。足早に通れば得をするかもしれないけれど、だめなら1回お休み。きびしさは国によってちがう。町では、その国ならではのできごとも起きる。</p>
<h3>突発イベントと景気</h3><p>番のはじめに臨時収入や思わぬ出費、毎月のはじめに列島しんぶん。景気が変わると、数か月のあいだ全員に効く（画面の上に出る）。</p>${Object.values(ECO).map(x => `<p class="ecl"><b>${x.name}</b>${x.effect}</p>`).join('')}<p>起きやすさは、はじめる時の画面と、ゲーム中の「メニュー → せってい」で、なし・少なめ・ふつう・多めから選べる。</p>
<h3>きっぷ 全${Object.keys(TICKETS).length}種</h3>${['move', 'help', 'foe'].map(k => `<h4>${KIND[k]}</h4>${Object.values(TICKETS).filter(t => t.kind === k).map(t => `<p class="ecl"><b>${t.name}</b>${t.desc}</p>`).join('')}`).join('')}
<h3>町おこし</h3><p>町のお店をぜんぶ集めると収益が2倍。もう一度止まれば増築もできる。収益は<b>毎年3月の終わり</b>に入る。</p>
<h3>のれん会</h3><p>お店には業種がある（${Object.values(KINDS).map(k => k.icon + '＝' + k.name).join('、')}）。同じ業種を全国で集めると、その業種のお店ぜんぶの収益が上がる。ひとつの町を集めるか、業種をそろえるか、作戦のたてどころ！</p>
<h3>社長の得意わざ</h3>${CHARS.map((c, i) => `<div class="hk"><span>${face(i, i % 4)}</span><p><b>${c.name}「${c.skill.name}」</b>${c.skill.text}</p></div>`).join('')}
<h3>駅スタンプ</h3><p>はじめての町ではスタンプがもらえる。47都道府県・離島・地方めぐりを達成するとお祝い金！</p><h3>このゲームについて</h3><p class="mt">キャラクター・地図・音楽・ルールは、このゲームのために作ったオリジナルです。登場するお店やできごとは架空のものです。<br>使っている部品: three.js、PeerJS（どちらもMITライセンス）</p></div>`;
