// がたごと商会 — ゲームのルール（画面には一切さわらない。Nodeでもそのまま動く）
import { CHARS, KINDS, TOWNS, SHOPS, REGIONS, OVERSEAS, PREFS, TICKETS, MAX_TICKETS, GAIN_TEXT, LOSS_TEXT, NEWS } from './data.js';
import { NODES, distFrom, reach, okPath, nextOf } from './geo.js';
import { cpuAnswer } from './ai.js';
import { evLevel, EV_RATE, ECO, ecoOf, MORE_NEWS, SURPRISE, TOWN_EVENTS, LAND_EVENTS, GATE, parseFx, BET_WIN, BET_LOSE } from './events.js';

export const SAVE_VERSION = 1, MAX_YEARS = 999;
const ticketCash = id => Math.round(TICKETS[id].price / 2);
export const LV_MULT = [1, 1.7, 2.6];
export const LV_NAME = ['', '増築', '大繁盛'];
const ALL_NEWS = [...NEWS, ...MORE_NEWS];
const ISLES = TOWNS.filter(t => t.region === 'islands');

export function newState(cfg) {
  return {
    v: SAVE_VERSION, rng: (cfg.seed ?? Math.floor(Math.random() * 2 ** 31)) >>> 0,
    cfg: { years: cfg.years, world: !!cfg.world, typhoon: cfg.typhoon !== false, skill: cfg.skill === true, combo: cfg.combo === true, events: evLevel({ cfg }), exact: cfg.exact !== false },
    year: 1, month: 0, pi: 0, fest: -1, festNo: 0, festDist: 12, over: false,
    players: cfg.players.map((p, i) => ({
      i, name: p.name, ch: p.ch, kind: p.kind, lv: p.lv || 2, auto: false, cash: 10000, pos: 0, prev: -1,
      tickets: ['dice2'], stamps: [], done: [], stop: 0, slow: 0, guard: 0, tairyo: 0, arrive: 0, hist: [], earned: 0, blown: 0,
    })),
    own: SHOPS.map(() => -1), lv: SHOPS.map(() => 0),
    ty: { pos: -1, on: -1, lv: 1, left: 0 },
  };
}

export const seasonOf = m => Math.floor(m / 3);            // 0=4月
export const monthName = m => ((m + 3) % 12) + 1;
export const yearScale = s => 1 + (s.year - 1) * 0.3;
// 突発イベントのお金は、会社が育つほど大きくする（長い年数でも手ごたえが残るように）
export const evScale = s => Math.max(yearScale(s), s.players.reduce((a, p) => a + incomeOf(s, p.i), 0) / s.players.length / 50000);
// お祭りの町で止まれるのは、目がぴったりの時だけ。exact:false なら通りかかっても到着（古い記録には無いのでぴったり）
export const festStop = s => s.cfg.exact === false ? s.fest : -1;
export const inPlay = (s, t) => s.cfg.world || !TOWNS[t].abroad;
export const townOwner = (s, t) => {
  const o = s.own[TOWNS[t].shops[0]];
  return o >= 0 && TOWNS[t].shops.every(x => s.own[x] === o) ? o : -1;
};
export const skillId = (s, pi) => s.cfg.skill === true ? CHARS[s.players[pi]?.ch]?.id : null;
export const shopPrice = (s, pi, i, bargain = false) =>
  Math.round(SHOPS[i].price * (skillId(s, pi) === 'fox' ? 97 : 100) * (ecoOf(s)?.price ?? 100) / (bargain ? 20000 : 10000));
export const upPrice = (s, pi, i) => Math.round(upCost(s, i) * (skillId(s, pi) === 'monkey' ? 80 : 100) * (ecoOf(s)?.price ?? 100) / 10000);
export const stampValue = (s, pi) => Math.round((skillId(s, pi) === 'crane' ? 600 : 300) * yearScale(s));
export const PREF_STEPS = [10, 20, 30, 40, 47], ISLE_STEPS = [3, 7, 11, 15];

// 所有権は買収・売却・強風でも変わるので、セーブに集計値を持たない。
const byKind = Object.fromEntries(Object.keys(KINDS).map(k => [k, SHOPS.filter(x => x.kind === k).map(x => x.i)]));
const steps = [3, 6, 10], rates = [0, 15, 30, 50];
const stage = n => n >= steps[2] ? 3 : n >= steps[1] ? 2 : n >= steps[0] ? 1 : 0;
function countKind(s, pi, kind) {
  let n = 0;
  for (const i of byKind[kind]) if (s.own[i] === pi) n++;
  return n;
}
export function comboOf(s, pi) {
  if (s.cfg.combo !== true) return [];
  return Object.keys(KINDS).map(kind => {
    const n = countKind(s, pi, kind), step = stage(n);
    return { kind, n, step, rate: rates[step] / 100, next: steps[step] ?? null };
  });
}
export function shopIncome(s, i, bonuses) {
  const q = SHOPS[i], pi = s.own[i];
  const pct = s.cfg.combo !== true || pi < 0 ? 0 : bonuses?.[q.kind] ?? rates[stage(countKind(s, pi, q.kind))];
  const mono = townOwner(s, q.town) >= 0;
  return Math.round(q.price * q.rate * Math.round(10 * LV_MULT[s.lv[i]]) * (mono ? 2 : 1) * (100 + pct) / 100000);
}
export const shopValue = (s, i) => Math.round(SHOPS[i].price * (1 + 0.7 * s.lv[i]));
export const upCost = (s, i) => Math.round(SHOPS[i].price * 0.8);
export function incomeOf(s, pi) {
  const bonuses = s.cfg.combo === true ? Object.fromEntries(comboOf(s, pi).map(c => [c.kind, rates[c.step]])) : null;
  return s.own.reduce((a, o, i) => o === pi ? a + shopIncome(s, i, bonuses) : a, 0);
}

// 購入→増築の順で有効な選択だけを採用。試算と支払いで同じ判定を使う。
export function shopOrder(s, pi, town, buy, up, bargain = false) {
  const shops = TOWNS[town]?.shops ?? [], bought = [], upped = [];
  let cash = s.players[pi].cash;
  const unique = xs => Array.isArray(xs) ? new Set(xs) : [];
  for (const i of unique(buy)) if (shops.includes(i) && s.own[i] < 0) {
    const cost = shopPrice(s, pi, i, bargain);
    if (cost <= cash) { cash -= cost; bought.push(i); }
  }
  for (const i of unique(up)) if (shops.includes(i) && s.own[i] === pi && s.lv[i] < 2) {
    const cost = upPrice(s, pi, i);
    if (cost <= cash) { cash -= cost; upped.push(i); }
  }
  return { bought, upped, cash };
}
export const assetsOf = (s, p) => s.players[p].cash + s.own.reduce((a, o, i) => o === p ? a + shopValue(s, i) : a, 0);
export const ranking = s => s.players.map(p => [p.i, assetsOf(s, p.i)]).sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(x => x[0]);
export const shopsOf = (s, p) => s.own.map((o, i) => o === p ? i : -1).filter(i => i >= 0);
export const regionTowns = r => TOWNS.filter(t => t.region === r);
export const prefsOf = p => PREFS.filter(f => p.stamps.some(t => TOWNS[t].pref === f)).length;

export function yen(v) {
  const n = Math.abs(Math.round(v)), o = Math.floor(n / 10000), m = n % 10000, f = x => x.toLocaleString('ja-JP');
  if (o >= 10000) return (v < 0 ? '−' : '') + f(Math.floor(o / 10000)) + '兆' + (o % 10000 ? f(o % 10000) + '億' : '') + '円'; // 1兆円からは、万の位を出さない
  return (v < 0 ? '−' : '') + (o ? f(o) + '億' + (m ? f(m) + '万' : '') : f(m) + '万') + '円';
}

export class Game {
  // io.emit(ev, state): 画面へ知らせる  io.ask(playerIndex, req, state): 人に聞く  io.save(state)
  constructor(state, io) { this.s = state; this.io = io; this.dead = false; }
  stop() { this.dead = true; }
  rand() { // 乱数の種もセーブするので、続きから遊んでも流れが変わらない
    let t = (this.s.rng = (this.s.rng + 0x6D2B79F5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(a, b) { return a + Math.floor(this.rand() * (b - a + 1)); }
  pick(a) { return a[Math.floor(this.rand() * a.length)]; }
  live() { if (this.dead) throw new Error('STOP'); }
  async emit(t, d = {}) { this.live(); await this.io.emit({ t, ...d }, this.s); this.live(); }
  get p() { return this.s.players[this.s.pi]; }
  isCpu(p) { return p.kind === 'cpu' || p.auto; }
  async ask(p, req) {
    if (this.isCpu(p)) return cpuAnswer(this.s, p, req, () => this.rand());
    const a = await this.io.ask(p.i, req, this.s);
    this.live();
    return a === 'AUTO' ? cpuAnswer(this.s, p, req, () => this.rand()) : a;
  }

  async run() {
    try {
      const s = this.s;
      if (s.over) { if (!await this.askExtend()) return this.result(); } // 最後まで遊んだ記録を「つづきから」で開いた
      else if (s.fest < 0) {
        const from = this.pick(['東京', '名古屋', '大阪', '福岡', '仙台']), start = TOWNS.findIndex(t => t.name === from);
        s.players.forEach(p => { p.pos = start; });
        if (s.cfg.typhoon) s.ty.pos = this.farNode(start, 12);
        this.newFest();
        await this.emit('start', { town: start });
        await this.emit('fest', { town: s.fest, prize: this.prize() });
        await this.emit('month', { first: true });
      } else await this.emit('resume');
      do {
        while (!s.over) {
          this.io.save?.(s);
          await this.turn();
          s.pi++;
          if (s.pi >= s.players.length) { s.pi = 0; await this.monthEnd(); }
        }
      } while (await this.askExtend()); // 終わっても記録は消さない。あとからでも延長できる
      return this.result();
    } catch (e) { if (e.message !== 'STOP') throw e; }
  }

  farNode(from, min) {
    const d = distFrom(from, this.s.cfg.world);
    return this.pick(NODES.filter(n => d[n.i] >= min && d[n.i] < 900 && n.type !== 'onsen')).i;
  }
  newFest() {
    const s = this.s, here = s.fest >= 0 ? s.fest : s.players[0].pos, d = distFrom(here, s.cfg.world);
    // 列車たちから遠すぎない町を選ぶ
    const avg = NODES.map(() => 0);
    s.players.forEach(p => distFrom(p.pos, s.cfg.world).forEach((v, i) => { avg[i] += v / s.players.length; }));
    let c = TOWNS.filter(t => inPlay(s, t.i) && d[t.i] >= 8 && avg[t.i] <= 24);
    if (!c.length) c = TOWNS.filter(t => inPlay(s, t.i) && d[t.i] >= 6);
    s.fest = this.pick(c).i; s.festNo++;
    s.festDist = Math.round(avg[s.fest]);
  }
  prize() { return Math.round((9000 + this.s.festDist * 700) * yearScale(this.s) * (ecoOf(this.s)?.prize ?? 100) / 10000) * 100; }
  amt(n) { return Math.round(n * evScale(this.s)) * 100; }

  give(p, id) { if (p.tickets.length < MAX_TICKETS) { p.tickets.push(id); return true; } p.cash += ticketCash(id); return false; }
  gift(p, id) {
    return this.give(p, id) ? '「' + TICKETS[id].name + '」' : 'きっぷ入れが満杯のため' + yen(ticketCash(id)) + 'に換金';
  }
  randTicket(good = 0) {
    const e = Object.entries(TICKETS).filter(([k]) => this.s.cfg.typhoon || k !== 'ramune').map(([k, v]) => [k, good ? Math.max(3, 12 - v.w) + v.w * 0.3 : v.w]);
    let r = this.rand() * e.reduce((a, x) => a + x[1], 0);
    for (const [k, w] of e) if ((r -= w) <= 0) return k;
    return 'dice2';
  }

  async turn() {
    const s = this.s, p = this.p;
    await this.emit('turn', { p: p.i });
    if (p.stop > 0) { p.stop--; await this.emit('msg', { p: p.i, icon: '休', text: `${p.name}社長は、ひとやすみ中…`, tone: 'bad' }); return; }
    if (this.luck('own')) await this.surprise(p);
    const lock = p.lock > 0; if (lock) p.lock--;
    let bargain = false, dice = null, moved = false, used = lock;
    for (let guard = 0; guard < 4; guard++) {
      const a = await this.ask(p, { k: 'main', used, ...(lock ? { lock } : {}) }) || { roll: 1 };
      if (a.t == null || used || !p.tickets.includes(a.t) || !this.validTicket(p, a)) break;
      used = true;
      p.tickets.splice(p.tickets.indexOf(a.t), 1);
      await this.emit('ticket', { p: p.i, id: a.t, arg: a.arg });
      const r = await this.useTicket(p, a);
      if (r.bargain) bargain = true;
      if (r.dice) { dice = r.dice; break; }
      if (r.moved) { moved = true; break; }
    }
    if (!moved) {
      const fixed = !!dice?.fixed;
      const vals = fixed ? [dice.fixed] : Array.from({ length: dice?.n || 1 }, () => this.int(1, 6));
      let n = vals.reduce((a, b) => a + b, 0), halved = false, knack = '';
      const skill = skillId(s, p.i);
      if (!fixed && skill === 'rabbit' && vals.length === 1 && n === 1) {
        n = 2; knack = 'ひとっとびで1が2に！';
      }
      if (dice?.add) n += dice.add;
      if (p.slow > 0) {
        p.slow--;
        if (!fixed) { n = Math.max(1, Math.ceil(n / 2)); halved = true; }
      }
      if (!fixed && skill === 'frog' && NODES[p.pos].sea) {
        n++; knack = '波乗りで1マスおまけ！';
      }
      const notes = dice?.add ? [`追い風＋${dice.add}`] : [];
      if (!fixed && p.boost?.n > 0) { n += p.boost.add; notes.push(`絶好調＋${p.boost.add}`); if (--p.boost.n <= 0) p.boost = null; }
      const ed = fixed ? 0 : ecoOf(s)?.dice || 0;
      if (ed) { n = Math.max(1, n + ed); notes.push(`${ecoOf(s).name}${ed > 0 ? '＋' + ed : '−' + -ed}`); }
      await this.emit('dice', { p: p.i, vals, n, halved, fixed, ...(notes.length ? { note: notes.join('　') } : {}) });
      if (knack) await this.emit('skill', { p: p.i, text: knack });
      const opts = reach(p.pos, n, festStop(s), s.cfg.world), keys = [...opts.keys()];
      const a = keys.length === 1 && this.isCpu(p) ? null : await this.ask(p, { k: 'move', n, opts: keys, bargain });
      await this.travel(p, okPath(a?.path, p.pos, n, festStop(s), s.cfg.world) ? a.path : opts.get(opts.has(a?.to) ? a.to : keys[0]));
    }
    await this.land(p, bargain);
    if (s.ty.on === p.i) await this.mischief(p);
    await this.settleDebt(p);
  }

  validTicket(p, a) {
    const T = TICKETS[a.t];
    if (T.arg === 'foe') return Number.isInteger(a.arg) && a.arg !== p.i && !!this.s.players[a.arg];
    if (T.arg === 'num') return Number.isInteger(a.arg) && a.arg >= 1 && a.arg <= 6;
    if (T.arg === 'num2') return Number.isInteger(a.arg) && a.arg >= 7 && a.arg <= 12;
    if (T.arg === 'region') return typeof a.arg === 'string' && Object.hasOwn(REGIONS, a.arg) && (this.s.cfg.world || !OVERSEAS.includes(a.arg));
    return true;
  }

  async useTicket(p, a) {
    const s = this.s, foe = TICKETS[a.t].arg === 'foe' ? s.players[a.arg] : null;
    const say = (q, icon, text, tone = 'good') => this.emit('msg', { p: q.i, icon, text, tone });
    if (foe && TICKETS[a.t].kind === 'foe' && foe.guard > 0) { foe.guard--; await say(foe, '守', `風よけお守りが光った！ ${foe.name}社長は、きっぷをはねかえした！`); return {}; }
    const others = ts => ts.filter(t => inPlay(s, t.i) && t.i !== p.pos && t.i !== s.fest);
    switch (a.t) {
      case 'dice2': return { dice: { n: 2 } };
      case 'dice3': return { dice: { n: 3 } };
      case 'dice4': return { dice: { n: 4 } };
      case 'dice5': return { dice: { n: 5 } };
      case 'plus3': return { dice: { n: 1, add: 3 } };
      case 'exact': case 'exact2': return { dice: { fixed: a.arg } };
      case 'stampgo': case 'home': case 'onsengo': {
        const d = distFrom(p.pos, s.cfg.world), ok = others(TOWNS); let c;
        if (a.t === 'onsengo') c = NODES.filter(n => n.type === 'onsen' && n.i !== p.pos && d[n.i] < 900).map(n => n.i);
        else c = ok.filter(t => a.t === 'home' ? t.shops.some(i => s.own[i] === p.i) : !p.stamps.includes(t.i)).map(t => t.i);
        if (!c.length) c = ok.map(t => t.i);
        await this.warp(p, a.t === 'home' ? this.pick(c) : c.sort((x, y) => d[x] - d[y] || x - y)[0]); return { moved: true };
      }
      case 'ainori': await this.warp(p, foe.pos); return { moved: true };
      case 'maeiwai': p.fes = 1; await say(p, '樽', 'たる酒をパカーン！ 次のお祭りの賞金が1.5倍になる！'); return {};
      case 'hoken': p.safe = 3; await say(p, '保', '保険に入った！ お金がへるできごとを3回までふせぐ。'); return {};
      case 'oil': p.boost = { n: 3, add: 2 }; await say(p, '油', '車輪がするする回る！ このあと3回、進む数が＋2！'); return {};
      case 'fukubiki': await this.draw(p); return {};
      case 'renew': {
        const n = Math.min(MAX_TICKETS, p.tickets.length + 1); p.tickets = Array.from({ length: n }, () => this.randTicket());
        await say(p, '換', `きっぷが${n}枚、ぜんぶ新しくなった！`); return {};
      }
      case 'festmove': this.newFest(); await this.emit('fest', { town: s.fest, prize: this.prize() }); return {};
      case 'tsuhan': {
        const c = regionTowns(a.arg).filter(t => inPlay(s, t.i)).flatMap(t => t.shops).filter(i => s.own[i] < 0 && shopPrice(s, p.i, i) <= p.cash);
        if (!c.length) { await say(p, '電', '買えるお店が見つからなかった…', 'bad'); return {}; }
        const i = c.sort((x, y) => shopIncome(s, y) - shopIncome(s, x) || x - y)[0], t = SHOPS[i].town, v = shopPrice(s, p.i, i);
        p.cash -= v; s.own[i] = p.i; await say(p, '電', `${TOWNS[t].name}の「${SHOPS[i].name}」を電話一本${yen(v)}で買った！`);
        if (townOwner(s, t) === p.i) await this.emit('mono', { p: p.i, town: t }); return {};
      }
      case 'noren3': {
        const c = shopsOf(s, p.i).filter(i => s.lv[i] < 2).sort((x, y) => SHOPS[y].price - SHOPS[x].price), up = [];
        while (c.length && up.length < 3) up.push(...c.splice(this.int(0, Math.min(c.length - 1, 4)), 1));
        up.forEach(i => { s.lv[i]++; });
        await say(p, '栄', up.length ? `${up.map(i => '「' + SHOPS[i].name + '」').join('')}が大きくなった！` : '大きくできるお店がなかった…', up.length ? 'good' : 'bad'); return {};
      }
      case 'steal': {
        if (!foe.tickets.length) { await say(foe, '貰', `${foe.name}社長は、きっぷを持っていなかった…`, 'bad'); return {}; }
        const id = foe.tickets.splice(this.int(0, foe.tickets.length - 1), 1)[0]; await say(p, '貰', `${foe.name}社長から${this.gift(p, id)}をもらった！`); return {};
      }
      case 'bill': {
        const v = Math.min(Math.round(Math.max(0, foe.cash) * 0.1), this.amt(80)); foe.cash -= v;
        await this.money(p, v, `${foe.name}社長にごちそうになった！ ごちそうさま！`, 'gain'); return {};
      }
      case 'scatter': await say(foe, '迷', `${foe.name}社長は、行き先ちがいの列車に乗ってしまった！`, 'bad'); await this.warp(foe, this.pick(others(TOWNS)).i); return {};
      case 'lock': foe.lock = 2; await say(foe, '鍵', `カチャリ。${foe.name}社長は2回、きっぷを使えない！`, 'bad'); return {};
      case 'snow': {
        const hit = s.players.filter(q => q !== p && !(q.guard > 0 && q.guard--)); hit.forEach(q => { q.slow = Math.max(q.slow, 1); });
        await say(p, '雪', hit.length ? `しんしんと雪がつもった！ ${hit.map(q => q.name + '社長').join('・')}の列車がのろのろに！` : 'みんなのお守りが、雪をはねかえした！', hit.length ? 'good' : 'bad'); return {};
      }
      case 'sleeper': await this.warp(p, this.pick(others(TOWNS)).i); return { moved: true };
      case 'plane': await this.warp(p, this.pick(others(regionTowns(a.arg))).i); return { moved: true };
      case 'hayashi': { const d = distFrom(s.fest, s.cfg.world), k = this.int(3, 5); await this.warp(p, this.pick(NODES.filter(n => d[n.i] === k)).i); return { moved: true }; }
      case 'bargain': await say(p, '値', 'パチパチ…この番に買うお店が半額になった！'); return { bargain: true };
      case 'payday': await this.money(p, Math.max(500, Math.round(incomeOf(s, p.i) * 0.3)), '臨時配当が届いた！', 'gain'); return {};
      case 'charm': p.guard = 1; await say(p, '守', 'お守りを列車にぶらさげた！ 1回だけ守ってくれる。'); return {};
      case 'tairyo': p.tairyo = 1; await say(p, '漁', '大漁旗がはためいた！ 次のみのりが3倍！'); return {};
      case 'noren': {
        const c = shopsOf(s, p.i).filter(i => s.lv[i] < 2);
        if (!c.length) { await say(p, '増', '大きくできるお店がなかった…', 'bad'); return {}; }
        const i = c.sort((x, y) => SHOPS[y].price - SHOPS[x].price)[Math.min(c.length - 1, this.int(0, 2))];
        s.lv[i]++; await say(p, '増', `${TOWNS[SHOPS[i].town].name}の「${SHOPS[i].name}」が大きくなった！`); return {};
      }
      case 'ramune':
        if (!s.cfg.typhoon) return {};
        s.ty.pos = foe.pos; await this.board(foe, 'しゅわっ！ ラムネの音に誘われて…'); return {};
      case 'fumikiri': foe.stop = 1; await say(foe, '休', `カンカンカン… ${foe.name}社長は次の番お休み！`, 'bad'); return {};
      case 'noro': foe.slow = 2; await say(foe, '遅', `${foe.name}社長の列車が、のろのろ運転に…`, 'bad'); return {};
      case 'swap': {
        const x = p.pos; p.pos = foe.pos; foe.pos = x; p.prev = foe.prev = -1;
        if (s.ty.on >= 0) s.ty.pos = s.players[s.ty.on].pos;
        await this.emit('warp', { p: p.i, to: p.pos, swap: foe.i }); return {};
      }
      case 'kaidashi': {
        const cost = i => Math.round(shopValue(s, i) * 1.2), c = shopsOf(s, foe.i).filter(i => cost(i) <= p.cash);
        if (!c.length) { await say(p, '買', '買い取れるお店が見つからなかった…', 'bad'); return {}; }
        const i = c.sort((x, y) => shopIncome(s, y) - shopIncome(s, x))[0], v = cost(i);
        p.cash -= v; foe.cash += v; s.own[i] = p.i;
        await say(p, '買', `${foe.name}社長の「${SHOPS[i].name}」を${yen(v)}で買い取った！`); return {};
      }
    }
    return {};
  }

  async warp(p, to) { p.pos = to; p.prev = -1; if (this.s.ty.on === p.i) this.s.ty.pos = to; await this.emit('warp', { p: p.i, to }); }
  loss(p, v) { return Math.round(v * (skillId(this.s, p.i) === 'bear' ? 70 : 100) / 100); }
  // 福引を1回ひく
  async draw(p) {
    const k = this.int(1, 100), n = k > 95 ? 300 : k > 70 ? 80 : k > 35 ? 25 : 5;
    await this.money(p, this.amt(n), k > 95 ? '金の玉！ 特賞だ！！' : k > 70 ? '赤玉！ 二等が当たった！' : k > 35 ? '青玉！ 三等が当たった！' : '白玉… 参加賞をもらった。', 'gain');
  }
  async insured(p) { // あんしん保険が残っていれば1回ぶん使う
    if (!(p.safe > 0)) return false;
    p.safe--; await this.emit('msg', { p: p.i, icon: '保', text: `保険がおりて、お金はへらずにすんだ！（あと${p.safe}回）`, tone: 'good' }); return true;
  }
  async money(p, v, text, icon) { if (v < 0 && await this.insured(p)) return; v = v < 0 ? -this.loss(p, -v) : Math.round(v); p.cash += v; if (v > 0) p.earned += v; await this.emit('money', { p: p.i, v, text, icon }); }

  async travel(p, path) {
    const s = this.s; let seg = [path[0]];
    const flush = async n => { if (seg.length > 1) await this.emit('move', { p: p.i, path: seg }); seg = [n]; };
    for (let k = 1; k < path.length; k++) {
      const n = path[k]; seg.push(n); p.prev = path[k - 1]; p.pos = n;
      if (s.ty.on === p.i) {
        s.ty.pos = n;
        // すれちがった相手の列車に、ビュー太が飛びうつる
        const foe = s.players.find(q => q.i !== p.i && q.pos === n);
        if (foe) { await flush(n); await this.board(foe, `${p.name}社長の列車とすれちがった！`); }
      } else if (s.cfg.typhoon && s.ty.on < 0 && s.ty.pos === n) { await flush(n); await this.board(p, 'ビュー太に見つかった！'); }
    }
    await flush(-1);
  }

  async board(p, lead) {
    const s = this.s;
    if (p.guard > 0) {
      p.guard--;
      if (s.ty.on < 0) s.ty.pos = this.farNode(p.pos, 6);
      await this.emit('msg', { p: p.i, icon: '守', text: `${lead} でも風よけお守りが守ってくれた！`, tone: 'good' }); return;
    }
    if (s.ty.on < 0) s.ty.left = 4;
    s.ty.on = p.i; s.ty.pos = p.pos;
    await this.emit('typhoonOn', { p: p.i, lead });
  }
  async leave(p, text) { const ty = this.s.ty; ty.on = -1; ty.lv = 1; ty.pos = this.farNode(p.pos, 8); await this.emit('typhoonOff', { p: p.i, text }); }

  async mischief(p) {
    const s = this.s, ty = s.ty, r = this.rand(), mul = yearScale(s);
    const show = (text, v = 0, calm = false) => this.emit('typhoon', { p: p.i, text, v, calm });
    const lose = async (v, text) => { if (p.safe > 0) { await show(text); await this.insured(p); return; } v = this.loss(p, Math.max(0, v)); p.cash -= v; p.blown += v; await show(text, -v); };
    if (r < 0.12) await show('ビュー太は、すやすや昼寝している…', 0, true);
    else if (ty.lv === 1) {
      if (r < 0.55) await lose(Math.max(200 * mul, p.cash * 0.05), 'ぴゅー！ お札が窓から飛んでいった！');
      else if (r < 0.8) await lose(this.int(3, 9) * 100 * mul, '「社長、これ買っといたよ！」風鈴を山ほど買わされた！');
      else if (p.tickets.length) { const id = p.tickets.splice(this.int(0, p.tickets.length - 1), 1)[0]; await show(`「${TICKETS[id].name}」が風で飛ばされた！`); }
      else await lose(300 * mul, 'ぴゅー！ 帽子が飛んで買い直した！');
    } else if (ty.lv === 2) {
      const own = shopsOf(s, p.i).filter(i => s.lv[i] > 0);
      if (r < 0.5) await lose(Math.max(800 * mul, p.cash * 0.12), 'びゅうううう！ 金庫のふたが開いて、お金が舞い上がった！');
      else if (r < 0.7 && own.length) { const i = this.pick(own); s.lv[i]--; await show(`「${SHOPS[i].name}」の看板が飛んで、ひとまわり小さくなった！`); }
      else if (r < 0.85) { p.slow = Math.max(p.slow, 1); await show('向かい風だ！ 次のサイコロの目が半分になる！'); }
      else await lose(this.int(10, 25) * 100 * mul, '「おみやげ、おみやげ！」巨大な木彫りの魚を買わされた！');
    } else {
      const own = shopsOf(s, p.i).sort((a, b) => SHOPS[a].price - SHOPS[b].price);
      if (r < 0.5) await lose(Math.max(2000 * mul, p.cash * 0.25), 'ゴオオオオ！ 大嵐で金庫ごと空へ！');
      else if (r < 0.72 && own.length > 1) { const i = own[this.int(0, Math.floor(own.length / 2))], v = Math.round(shopValue(s, i) / 2); s.own[i] = -1; s.lv[i] = 0; p.cash += v; await show(`大風で「${SHOPS[i].name}」の屋根が飛んだ！ 見舞金${yen(v)}で手放した…`); }
      else if (r < 0.88) { const to = this.farNode(p.pos, 5); await show('つむじ風だ！ 列車ごと吹き飛ばされた！'); await this.warp(p, to); }
      else await lose((p.tickets.length + 1) * 600 * mul, 'きっぷがびしょぬれ！ 乾かす代金がかかった！');
    }
    ty.left--;
    if (ty.left <= 0) await this.leave(p, 'ビュー太は満足して、どこかへ飛んでいった！');
    else if (ty.lv < 3 && this.rand() < 0.45) { ty.lv++; await this.emit('typhoonGrow', { lv: ty.lv }); }
  }

  async stamp(p, t) {
    if (p.stamps.includes(t)) return;
    const s = this.s, T = TOWNS[t], v = stampValue(s, p.i);
    p.stamps.push(t); p.cash += v;
    await this.emit('stamp', { p: p.i, town: t, v });
    const bonus = async (key, title, val) => {
      if (p.done.includes(key)) return;
      p.done.push(key); const id = this.randTicket(1), gift = this.gift(p, id); p.cash += val; p.earned += val;
      await this.emit('stampBonus', { p: p.i, title, v: val, ticket: id, gift });
    };
    if (T.region !== 'islands') { const all = regionTowns(T.region); if (all.every(x => p.stamps.includes(x.i))) await bonus('r:' + T.region, `${REGIONS[T.region].name}めぐり達成！`, all.length * 5000); }
    else { const n = ISLES.filter(x => p.stamps.includes(x.i)).length; if (ISLE_STEPS.includes(n)) await bonus('i:' + n, `離島${n}か所めぐり達成！`, n * 5000); }
    const pf = prefsOf(p); if (PREF_STEPS.includes(pf)) await bonus('p:' + pf, pf === 47 ? '47都道府県を完全制覇！' : `${pf}都道府県めぐり達成！`, pf === 47 ? 500000 : pf * 1000);
  }

  async land(p, bargain, quiet = false) { // quiet=できごとで飛んできた時。町のできごとを続けて起こさない
    const s = this.s, n = NODES[p.pos], se = seasonOf(s.month), mul = yearScale(s), eco = ecoOf(s);
    if (!n.abroad) p.land = ''; // 日本にいる間は空。海外の町に入ると、その国を覚える
    if (n.type === 'town') {
      const fest = n.town === s.fest, land = n.abroad ? TOWNS[n.town].region : '', entry = land && p.land !== land; p.land = land;
      const gate = entry && !fest && this.luck('gate'); if (gate) await this.gate(p, n.town);
      await this.stamp(p, n.town);
      if (fest) await this.arrive(p);
      await this.shopping(p, n.town, bargain);
      if (!fest && !quiet && !gate && this.luck('town')) await this.townEvent(p, n.town);
    } else if (n.type === 'gain') {
      let v = this.int(6, 22) * 100 * [1, 1.1, 1.5, 0.8][se] * mul * (eco?.gain ?? 1); if (p.tairyo) { v *= 3; p.tairyo = 0; }
      await this.money(p, v, this.pick(GAIN_TEXT[se]), 'gain');
    } else if (n.type === 'loss') {
      if (p.tairyo) { p.tairyo = 0; await this.emit('msg', { p: p.i, icon: '漁', text: '大漁旗のおかげで、トラブルをまぬがれた！', tone: 'good' }); }
      else if (eco?.loss === 0) await this.emit('msg', { p: p.i, icon: '晴', text: `${eco.name}のおかげで、トラブルは起きなかった！`, tone: 'good' });
      else await this.money(p, -this.int(4, 16) * 100 * [0.8, 1, 1, 1.5][se] * mul * (eco?.loss ?? 1), this.pick(LOSS_TEXT[se]), 'loss');
    } else if (n.type === 'ticket') {
      const c = new Set(), count = skillId(s, p.i) === 'cat' ? 4 : 3; while (c.size < count) c.add(this.randTicket(this.rand() < 0.15 ? 1 : 0));
      const list = [...c], a = await this.ask(p, { k: 'pick', list }), id = list.includes(a?.id) ? a.id : list[0];
      let got = true;
      if (p.tickets.length >= MAX_TICKETS) {
        const d = await this.ask(p, { k: 'discard', id }), i = p.tickets.indexOf(d?.id);
        if (i >= 0) { p.tickets.splice(i, 1); p.tickets.push(id); } else got = false;
      } else p.tickets.push(id);
      if (got) await this.emit('gotTicket', { p: p.i, id });
    } else if (n.type === 'onsen') {
      p.slow = 0;
      if (s.ty.on === p.i) await this.leave(p, 'ビュー太は湯けむりでふやけて、逃げていった！');
      else await this.money(p, 300 * mul, 'いい湯だな。番台のお手伝いをして、おだちんをもらった。', 'onsen');
    } else await this.happening(p, bargain);
  }

  async happening(p, bargain = false) {
    const s = this.s, mul = yearScale(s), r = this.int(0, 15), ev = (text, tone = 'good') => this.emit('happen', { p: p.i, text, tone });
    const own = shopsOf(s, p.i), small = own.filter(i => s.lv[i] < 2);
    if (r === 0) {
      await ev('商店街の福引だ！ ガラガラガラ… ポン！'); await this.draw(p);
    } else if (r === 1 && p.tickets.length) { const id = p.tickets.splice(this.int(0, p.tickets.length - 1), 1)[0]; await ev(`鹿がのっそり乗ってきて「${TICKETS[id].name}」を食べてしまった！`, 'bad'); }
    else if (r === 2 && small.length) { const i = this.pick(small); s.lv[i]++; await ev(`「${SHOPS[i].name}」の動画が大人気に！ お店がひとまわり大きくなった！`); }
    else if (r === 3) { const a = this.randTicket(), b = this.randTicket(); await ev(`落とし物を届けたお礼！ ${this.gift(p, a)}、${this.gift(p, b)}`); }
    else if (r === 4) {
      const all = TOWNS.filter(t => inPlay(s, t.i) && t.i !== s.fest), ts = all.filter(t => !p.stamps.includes(t.i)), t = this.pick(ts.length ? ts : all);
      await ev(`乗りまちがえた！ 目がさめたら、そこは${t.name}だった！`); await this.warp(p, t.i); await this.land(p, bargain);
    } else if (r === 5) {
      await ev('今日は社長の誕生日！ みんなからお祝いが届いた！'); let sum = 0;
      for (const q of s.players) if (q !== p) { const v = Math.max(0, Math.min(Math.round(500 * mul), q.cash)); q.cash -= v; sum += v; }
      await this.money(p, sum || 500, 'お誕生日おめでとう！', 'gain');
    } else if (r === 6) { p.stop = 1; await ev('線路でカルガモの親子が行列中… 次の番はお休みして見守ろう。', 'bad'); }
    else if (r === 7) {
      const low = ranking(s).at(-1) === p.i; await ev(low ? '「がんばれー！」沿線の子どもたちが貯金箱をくれた！' : '沿線の子どもたちにお菓子を配ることになった！', low ? 'good' : 'bad');
      await this.money(p, (low ? 5000 : -800) * mul, low ? 'あたたかい応援！' : '笑顔はお金では買えない！', low ? 'gain' : 'loss');
    } else if (r === 8) { p.guard = 1; await ev('神社で交通安全のおはらいを受けた！ 風よけお守りの効果がついた！'); }
    else if (r === 9 && s.cfg.typhoon && s.ty.on < 0) { s.ty.pos = p.pos; await ev('空がにわかに暗くなり…', 'bad'); await this.board(p, 'ビュー太が降ってきた！'); }
    else if (r === 11) { p.slow = 0; await ev('整備士さんが車輪を調整！ のろのろ運転を解消して、試運転のお礼も！'); await this.money(p, 700 * mul, '試運転は大成功！', 'gain'); }
    else if (r === 12) { p.tairyo = 1; await ev('港で大漁旗を借りた！ 次のみのりは3倍、トラブルなら旗で防ぐよ。'); }
    else if (r === 13) { await ev('駅の時計が一時間早い！ 時計屋さんを呼んだ。', 'bad'); await this.money(p, -600 * mul, '時計の修理代を払った。', 'loss'); }
    else if (r === 14) { await ev('車内のなぞなぞ大会で優勝！ 賞品は' + this.gift(p, 'exact') + '！'); }
    else if (r === 15) { await ev('町の絵地図にスタンプを押して回った！'); await this.money(p, 500 + p.stamps.length * 100, '集めたスタンプの数だけお礼が増えた！', 'gain'); }
    else { await ev('車内で駅弁の試食会！ これが大評判！'); await this.money(p, this.int(10, 30) * 100 * mul, '駅弁が完売した！', 'gain'); }
  }

  // ---- 突発イベント ----
  luck(k) { const r = EV_RATE[k][evLevel(this.s)]; return r > 0 && this.rand() < r; }
  // 続けて同じ記事やできごとが出ないように、最近のものを覚えておく
  freshPick(key, list, id, keep) {
    const log = this.s[key] ||= [], c = list.filter(x => !log.includes(id(x))), x = this.pick(c.length ? c : list);
    log.push(id(x)); while (log.length > keep) log.shift();
    return x;
  }
  fxOk(p, e, town) { // いま起きてもおかしくないできごとか
    const s = this.s, { k, n, to } = parseFx(e.fx), T = to && TOWNS.find(t => t.name === to);
    if (k === '飛') return inPlay(s, T.i) && T.i !== s.fest;
    if (k === '賭') return p.cash >= this.amt(n) * 1.5;
    if (k === '損') return p.cash >= 1000;
    if (town < 0 && k === '築') return shopsOf(s, p.i).some(i => s.lv[i] < 2);
    if (town < 0 && k === '全収') return shopsOf(s, p.i).length > 0;
    if (k === '遅') return !p.slow;
    if (k === '没') return p.tickets.length > 0;
    return true;
  }
  async surprise(p) {
    const c = SURPRISE.filter(e => this.fxOk(p, e, -1));
    await this.effect(p, this.freshPick('sudLog', c, e => SURPRISE.indexOf(e), 12), -1);
  }
  // 入国審査。申告すれば手数料だけで確実に通れる。足早に通ると、うまくいけば売り上げ、だめなら1回お休み
  async gate(p, town) {
    const s = this.s, land = TOWNS[town].region, G = GATE[land], name = REGIONS[land].name, fee = Math.min(this.amt(G.fee), Math.floor(p.cash / 2)), o = { v: 0, tone: 'good' };
    const a = await this.ask(p, { k: 'choose', town, head: name + 'の入国審査', text: G.text, opts: ['ていねいに申告', '足早に通る'], note: `申告すれば必ず通れる（手数料${yen(Math.max(0, fee))}）。足早に通ると、通れるのは10回に${G.ok / 10}回くらい。だめなら次の番はお休み`, tip: G.ok >= 60 ? 1 : 0 });
    if (a?.n === 0) { o.v = -Math.max(0, fee); o.text = '書類をきちんと書いて、ハンコをもらった。いってらっしゃい！'; }
    else if (this.rand() * 100 < G.ok) { o.v = this.amt(G.gift); o.text = G.win; }
    else { p.stop = 1; o.tone = 'bad'; o.text = G.lose; o.note = '次の番はお休み'; if (G.take && p.tickets.length) o.note += `。「${TICKETS[p.tickets.splice(this.int(0, p.tickets.length - 1), 1)[0]].name}」もあずけた`; }
    p.cash += o.v; if (o.v > 0) p.earned += o.v;
    await this.emit('local', { p: p.i, town, land, gate: o.tone === 'good' ? 1 : 2, ...o });
  }
  async townEvent(p, t) {
    const own = LAND_EVENTS[TOWNS[t].region];
    if (own && this.rand() < 0.6) { const c = own.filter(e => this.fxOk(p, e, t)); return this.effect(p, this.freshPick('landLog', c, e => e.text.slice(0, 12), 12), t, TOWNS[t].region); }
    const all = TOWN_EVENTS[t], log = this.s.townLog ||= {}, c = all.filter(e => this.fxOk(p, e, t)), d = c.filter(e => all.indexOf(e) !== log[t]);
    if (!c.length) return;
    const e = this.pick(d.length ? d : c); log[t] = all.indexOf(e); await this.effect(p, e, t);
  }
  async effect(p, e, town, land = '') {
    const s = this.s, { k, n, to } = parseFx(e.fx), o = { v: 0, tone: 'good' }, here = town >= 0 ? TOWNS[town].shops : null; let after = null, text = e.text, fx = k;
    const small = shopsOf(s, p.i).filter(i => s.lv[i] < 2 && (!here || here.includes(i)));
    if (k === '金') o.v = this.amt(n);
    else if (k === '損') {
      o.tone = 'bad';
      if (p.safe > 0) after = () => this.insured(p); else o.v = -Math.min(this.loss(p, this.amt(n)), Math.floor(p.cash / 2));
    } else if (k === '札') o.note = Array.from({ length: n || 1 }, () => this.gift(p, this.randTicket(1))).join('、');
    else if (k === '収') {
      const sum = here.reduce((a, i) => s.own[i] === p.i ? a + shopIncome(s, i) : a, 0);
      o.v = Math.max(this.amt(8), Math.round(sum * n / 100)); o.note = sum ? 'この町のお店から臨時収入' : 'お手伝いのお礼';
    } else if (k === '全収') o.v = Math.max(this.amt(8), Math.round(incomeOf(s, p.i) * n / 100));
    else if (k === '築') {
      if (small.length) { const i = this.pick(small); s.lv[i]++; o.note = `「${SHOPS[i].name}」が${LV_NAME[s.lv[i]]}！`; }
      else { o.v = this.amt(14); o.note = 'お手伝いのお礼'; }
    } else if (k === '守') { p.guard = 1; o.note = '風よけお守りの効果がついた'; }
    else if (k === '走') { p.boost = { n: 2, add: n }; o.note = `このあと2回、進む数が＋${n}`; }
    else if (k === '休') { p.stop = 1; o.v = this.amt(n); o.note = '次の番はお休み'; }
    else if (k === '旗') { p.tairyo = 1; o.note = '次のみのりが3倍'; }
    else if (k === '遅') { p.slow = 1; o.tone = 'bad'; o.note = '次のサイコロの目が半分'; }
    else if (k === '温') {
      p.slow = 0; if (s.ty.on === p.i) after = () => this.leave(p, 'ビュー太は、ほかほかの湯気が苦手で逃げていった！');
      else { o.v = this.amt(10); o.note = 'おだちんをもらった'; }
    } else if (k === '皆') { o.v = this.amt(n); o.note = '全員がもらえる'; for (const q of s.players) if (q !== p) { q.cash += o.v; q.earned += o.v; } }
    else if (k === '客') { for (const q of s.players) if (q !== p) { const v = Math.max(0, Math.min(this.amt(n), Math.floor(q.cash / 4))); q.cash -= v; o.v += v; } o.note = 'ほかの社長たちから'; }
    else if (k === '賭') {
      const cost = this.amt(n), a = await this.ask(p, { k: 'choose', town, text, ...(land ? { head: REGIONS[land].name + 'ならではのできごと' } : {}), opts: [`${yen(cost)}を出す`, 'やめておく'], note: '当たれば2.5倍になって返ってくる', tip: p.cash >= cost * 4 ? 0 : 1 });
      if (a?.n !== 0) return;
      const win = this.rand() < 0.5; o.v = win ? Math.round(cost * 1.5) : -cost; o.tone = win ? 'good' : 'bad'; fx = win ? '当' : '外'; text = this.pick(win ? BET_WIN : BET_LOSE);
    } else if (k === '没') { o.tone = 'bad'; o.note = `「${TICKETS[p.tickets.splice(this.int(0, p.tickets.length - 1), 1)[0]].name}」を1枚なくした`; }
    else if (k === '飛') {
      const t = TOWNS.find(x => x.name === to), d = distFrom(s.fest, s.cfg.world);
      const a = await this.ask(p, { k: 'choose', town, text, opts: [`${t.name}へ行く`, 'ここに残る'], note: `${t.name}に着いたら、お店も買える`, tip: d[t.i] < d[p.pos] + 2 ? 0 : 1 });
      if (a?.n !== 0) return;
      await this.warp(p, t.i); await this.land(p, false, true); return;
    } else if (k === '祭') {
      const d = distFrom(s.fest, s.cfg.world), m = this.int(3, 5), c = this.pick(NODES.filter(x => d[x.i] === m)).i;
      if (d[p.pos] > 5) after = async () => { await this.warp(p, c); await this.land(p, false, true); }; else o.v = this.amt(20);
    }
    if (o.v) { p.cash += o.v; if (o.v > 0) p.earned += o.v; }
    await this.emit(town >= 0 ? 'local' : 'sudden', { p: p.i, text, fx, ...(town >= 0 ? { town } : {}), ...(land ? { land } : {}), ...o });
    if (after) await after();
  }
  // しばらく続く景気。毎月のはじめに残りを数える
  async economy() {
    const s = this.s;
    if (s.eco) {
      if (--s.eco.left > 0) return;
      const name = ecoOf(s)?.name; s.ecoLast = s.eco.k; s.eco = null; if (name) await this.emit('eco', { end: name });
      return;
    }
    if (!this.luck('eco')) return;
    const e = Object.entries(ECO).filter(([k]) => k !== s.ecoLast); let r = this.rand() * e.reduce((a, x) => a + x[1].w, 0), k = e[0][0];
    for (const [id, x] of e) if ((r -= x.w) <= 0) { k = id; break; }
    s.eco = { k, left: this.int(...ECO[k].len) }; await this.emit('eco', { k, left: s.eco.left });
  }

  async arrive(p) {
    const s = this.s, v = Math.round(this.prize() * (skillId(s, p.i) === 'tanuki' ? 105 : 100) * (p.fes ? 1.5 : 1) / 100); p.fes = 0; p.arrive++; p.cash += v; p.earned += v;
    await this.emit('arrive', { p: p.i, town: s.fest, v });
    // 遅れている会社にも、おすそわけのきっぷ
    const last = ranking(s).at(-1);
    if (last !== p.i) { const gift = this.gift(s.players[last], this.randTicket(1)); await this.emit('msg', { p: last, icon: '祭', text: `お祭りのおすそわけ！ 最下位の${s.players[last].name}社長へ。${gift}！`, tone: 'good' }); }
    this.newFest();
    await this.emit('fest', { town: s.fest, prize: this.prize() });
  }

  async shopping(p, t, bargain) {
    const s = this.s, T = TOWNS[t];
    const can = T.shops.some(i => (s.own[i] < 0 && shopPrice(s, p.i, i, bargain) <= p.cash) ||
      (s.own[i] === p.i && s.lv[i] < 2 && upPrice(s, p.i, i) <= p.cash));
    if (!can) { await this.emit('visit', { p: p.i, town: t }); return; }
    const a = await this.ask(p, { k: 'shop', town: t, bargain }), before = townOwner(s, t);
    const { bought, upped, cash } = shopOrder(s, p.i, t, a?.buy, a?.up, bargain);
    p.cash = cash;
    for (const i of bought) s.own[i] = p.i;
    for (const i of upped) s.lv[i]++;
    if (bought.length || upped.length) await this.emit('bought', { p: p.i, town: t, bought, upped });
    if (before < 0 && townOwner(s, t) === p.i) await this.emit('mono', { p: p.i, town: t });
  }

  async settleDebt(p) {
    const s = this.s;
    while (p.cash < 0) {
      const own = shopsOf(s, p.i);
      if (!own.length) { p.cash = 0; await this.emit('msg', { p: p.i, icon: '助', text: '商店街のみんなのカンパで、借金を返してもらえた！ 0円から再出発だ！', tone: 'good' }); return; }
      const a = await this.ask(p, { k: 'sell' }), i = own.includes(a?.i) ? a.i : own[0], v = Math.round(shopValue(s, i) * 0.7);
      s.own[i] = -1; s.lv[i] = 0; p.cash += v;
      await this.emit('msg', { p: p.i, icon: '売', text: `「${SHOPS[i].name}」を${yen(v)}で手放した…`, tone: 'bad' });
    }
  }

  async monthEnd() {
    const s = this.s;
    if (s.month === 11) {
      await this.settlement();
      if (s.year >= s.cfg.years) { s.over = true; this.io.save?.(s); await this.emit('final', { res: this.result() }); return; }
      s.month = 0; s.year++;
    } else s.month++;
    await this.monthStart();
  }

  // 最終結果のあと、年数をのばして続ける。発表した賞金は、ここで本当に会社のお金になる
  async askExtend() {
    const s = this.s, room = MAX_YEARS - s.cfg.years; if (room < 1 || !this.io.extend) return false;
    const res = this.result(), n = await this.io.extend(res, s); this.live();
    if (!Number.isInteger(n) || n < 1 || n > room) return false;
    s.players.forEach((p, i) => { const v = res.total[i] - res.base[i]; p.cash += v; p.earned += v; });
    s.cfg.years += n; s.over = false; s.pi = 0; s.month = 0; s.year++;
    this.io.save?.(s);
    await this.emit('extend', { n });
    await this.monthStart();
    return true;
  }

  async monthStart() {
    const s = this.s;
    await this.emit('month', { yearTop: s.month === 0 });
    await this.economy();
    if (this.luck('news')) await this.news();
    if (s.cfg.typhoon && s.ty.on < 0) await this.typhoonWalk();
  }

  async news() {
    const s = this.s, own = s.own.map((o, i) => o >= 0 ? i : -1).filter(i => i >= 0), grow = own.filter(i => s.lv[i] < 2);
    const c = ALL_NEWS.filter(x => (!x.typhoon || (s.cfg.typhoon && s.ty.lv < 3)) && (!x.m || x.m.includes(s.month)) && (own.length || !['perShop', 'kind', 'slump'].includes(x.k)) && (grow.length || x.k !== 'grow1'));
    const special = c.filter(x => x.m), n = this.freshPick('newsLog', special.length && this.rand() < 0.5 ? special : c, x => ALL_NEWS.indexOf(x), 14);
    if (MORE_NEWS.includes(n) && n.k !== 'ticketAll') return this.moreNews(n, own, grow);
    if (n.k === 'boom') {
      const rs = Object.keys(REGIONS).filter(r => s.cfg.world || !OVERSEAS.includes(r)), owned = rs.filter(r => regionTowns(r).some(t => t.shops.some(i => s.own[i] >= 0)));
      const r = this.pick(owned.length ? owned : rs), gains = s.players.map(() => 0);
      for (const t of regionTowns(r)) for (const i of t.shops) if (s.own[i] >= 0) gains[s.own[i]] += Math.round(shopIncome(s, i) * n.v);
      gains.forEach((v, i) => { s.players[i].cash += v; s.players[i].earned += v; });
      await this.emit('news', { text: n.t.replace('{r}', REGIONS[r].name), gains });
    } else if (n.k === 'ticketAll') {
      const ids = s.players.map(() => this.randTicket()), full = s.players.some(p => p.tickets.length >= MAX_TICKETS);
      const gifts = s.players.map((p, i) => this.gift(p, ids[i]));
      await this.emit('news', { text: full ? n.t + ' 満杯の人は換金！' : n.t, ids, gifts });
    }
    else if (n.k === 'cheer') { const g = s.players.map(() => 0), l = ranking(s).at(-1); g[l] = Math.round(6000 * yearScale(s)); s.players[l].cash += g[l]; await this.emit('news', { text: n.t, gains: g }); }
    else { s.ty.lv++; await this.emit('news', { text: n.t }); }
  }

  async moreNews(n, own, grow) {
    const s = this.s, g = s.players.map(() => 0), P = s.players, y = 100 * yearScale(s); let text = n.t;
    const cut = (i, v) => { g[i] -= Math.max(0, Math.min(this.loss(P[i], Math.round(v)), Math.floor(P[i].cash / 2))); };
    if (n.k === 'all') P.forEach((p, i) => { if (n.v > 0) g[i] = this.amt(n.v); else cut(i, this.amt(-n.v)); });
    else if (n.k === 'perShop') own.forEach(i => { g[s.own[i]] += Math.round(n.v * y); });
    else if (n.k === 'stamps') P.forEach((p, i) => { g[i] = Math.round(p.stamps.length * n.v * y); });
    else if (n.k === 'topPay' || n.k === 'topGive') {
      const r = ranking(s); cut(r[0], P[r[0]].cash * n.v); if (n.k === 'topGive') g[r.at(-1)] = -g[r[0]];
    } else if (n.k === 'kind') {
      const kind = SHOPS[this.pick(own)].kind; text = text.replace('{k}', KINDS[kind].name);
      own.filter(i => SHOPS[i].kind === kind).forEach(i => { g[s.own[i]] += Math.round(shopIncome(s, i) * n.v); });
    } else if (n.k === 'slump') {
      const r = TOWNS[SHOPS[this.pick(own)].town].region, sum = P.map(() => 0); text = text.replace('{r}', REGIONS[r].name);
      own.filter(i => TOWNS[SHOPS[i].town].region === r).forEach(i => { sum[s.own[i]] += shopIncome(s, i) * n.v; }); sum.forEach((v, i) => { if (v) cut(i, v); });
    } else if (n.k === 'grow1') { const i = this.pick(grow), T = TOWNS[SHOPS[i].town]; s.lv[i]++; text = text.replace('{r}', T.name).replace('{s}', SHOPS[i].name); }
    else if (n.k === 'lotto') { const i = this.int(0, P.length - 1); g[i] = this.amt(n.v); text = text.replace('{p}', P[i].name); }
    else if (n.k === 'poor') g[[...P].sort((a, b) => a.cash - b.cash || a.i - b.i)[0].i] = this.amt(n.v);
    else if (n.k === 'slowAll') P.forEach(p => { p.slow = Math.max(p.slow, 1); });
    else if (n.k === 'guardAll') P.forEach(p => { p.guard = 1; });
    g.forEach((v, i) => { P[i].cash += v; if (v > 0) P[i].earned += v; });
    await this.emit('news', { text, gains: g });
  }

  // ビュー太は、いちばん現金を持っている社長へ寄っていく
  async typhoonWalk() {
    const s = this.s, rich = [...s.players].sort((a, b) => b.cash - a.cash)[0], d = distFrom(rich.pos, s.cfg.world), path = [s.ty.pos];
    for (let k = this.int(1, 4); k > 0; k--) {
      const cur = path.at(-1); if (s.players.some(p => p.pos === cur)) break;
      const nx = nextOf(cur, s.cfg.world); path.push(this.rand() < 0.75 ? [...nx].sort((a, b) => d[a] - d[b])[0] : this.pick(nx));
    }
    s.ty.pos = path.at(-1); await this.emit('typhoonMove', { path, target: rich.i });
    const hit = s.players.filter(p => p.pos === s.ty.pos).sort((a, b) => b.cash - a.cash)[0];
    if (hit) await this.board(hit, 'お金のにおいをかぎつけて、ビュー太がやってきた！');
  }

  async settlement() {
    const s = this.s, inc = s.players.map(p => incomeOf(s, p.i));
    inc.forEach((v, i) => { s.players[i].cash += v; s.players[i].earned += v; });
    s.players.forEach(p => p.hist.push(assetsOf(s, p.i)));
    await this.emit('settle', { year: s.year, inc, assets: s.players.map(p => assetsOf(s, p.i)), rank: ranking(s) });
  }

  result() {
    const s = this.s, best = f => { const m = Math.max(...s.players.map(f)); return m > 0 ? s.players.filter(p => f(p) === m).map(p => p.i) : []; };
    const base = s.players.map(p => assetsOf(s, p.i)), u = Math.round(Math.max(20000, base.reduce((a, b) => a + b, 0) / base.length * 0.06) / 1000) * 1000;
    const awards = [
      { name: 'お祭り大将賞', why: '到着の回数がいちばん多い', who: best(p => p.arrive), v: u },
      { name: '旅のスタンプ賞', why: '駅スタンプがいちばん多い', who: best(p => p.stamps.length), v: u },
      { name: '町おこし賞', why: 'まるごと自分の町がいちばん多い', who: best(p => TOWNS.filter(t => townOwner(s, t.i) === p.i).length), v: u },
      { name: '風に吹かれたで賞', why: 'ビュー太にいちばん飛ばされた', who: best(p => p.blown), v: Math.round(u / 2) },
    ];
    const total = base.map((b, i) => b + awards.reduce((a, w) => a + (w.who.includes(i) ? w.v : 0), 0));
    return { base, awards, total, rank: s.players.map(p => p.i).sort((a, b) => total[b] - total[a]) };
  }
}
