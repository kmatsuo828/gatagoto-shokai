// 外部接続なし。node test/review.mjs でルールと通信の回帰検査
import { strict as assert } from 'node:assert';
import { EventEmitter } from 'node:events';
import { test } from 'node:test';
import { Host } from '../web/js/net.js';
import { Game, newState, seasonOf, shopValue } from '../web/js/engine.js';
import { TOWNS, SHOPS, REGIONS, OVERSEAS } from '../web/js/data.js';
import { NODES, distFrom } from '../web/js/geo.js';

const state = () => newState({ years: 1, seed: 77, players: [0, 1].map(ch => ({ ch, kind: 'human', name: 'P' + ch })) });
const game = (ask, emit = () => {}) => new Game(state(), { ask, emit });
test('航空券に配列やオブジェクトを渡しても例外にせず拒否', () => {
  const g = game();
  for (const arg of [['kanto'], { toString: 0 }, 'korea', 'x', null])
    assert.equal(g.validTicket(g.p, { t: 'plane', arg }), false);
  assert.equal(g.validTicket(g.p, { t: 'plane', arg: 'kanto' }), true);
});
test('乗りまちがえ後の買い物にも値切りそろばんが効く', async () => {
  let order;
  const g = game((i, req) => { order = req; return { buy: [TOWNS[req.town].shops[0]] }; });
  g.p.pos = NODES.find(n => n.type === 'event').i;
  g.int = () => 4; g.p.cash = 1000000;
  await g.land(g.p, true);
  assert.equal(order.bargain, true);
  assert.equal(g.p.cash, 1000300 - Math.round(SHOPS[TOWNS[order.town].shops[0]].price / 2));
});
test('決算時の月と季節は3月・冬。翌年は4月', async () => {
  const dates = [];
  const g = game(null, (e, s) => { if (e.t === 'settle' || e.t === 'month') dates.push([s.year, s.month, seasonOf(s.month)]); });
  g.s.month = 11; g.s.cfg.years = 2; g.s.cfg.typhoon = false;
  await g.monthEnd(); g.s.month = 11; await g.monthEnd();
  assert.deepEqual(dates, [[1,11,3],[2,0,0],[2,11,3]]); assert.equal(g.s.over, true);
});
test('資金不足、無効な売却指定、増築リセット、資産ゼロ救済', async () => {
  const g = game(() => ({ i: 9999 }));
  g.s.own[0] = g.s.own[1] = 0; g.s.lv[0] = 2;
  g.p.cash = -Math.round(shopValue(g.s, 0) * .7); await g.settleDebt(g.p);
  assert.deepEqual([g.p.cash,g.s.own[0],g.s.lv[0],g.s.own[1]], [0,-1,0,0]);
  g.p.cash = -1000000; await g.settleDebt(g.p); assert.equal(g.p.cash, 0); assert.equal(g.s.own[1], -1);
});
test('お守りは攻撃を一度だけ防ぎ、台風の持ち主は変わらない', async () => {
  const g = game(), q = g.s.players[1]; q.guard = 1; g.s.ty.on = 0;
  await g.useTicket(g.p, { t: 'ramune', arg: 1 }); assert.deepEqual([q.guard,g.s.ty.on], [0,0]);
  await g.useTicket(g.p, { t: 'noro', arg: 1 }); assert.equal(q.slow, 2);
});
test('両マップで全駅に到達可能。航空券と祭りばやしに候補あり', () => {
  for (const w of [false,true]) {
    for (const r of Object.keys(REGIONS).filter(k => w || !OVERSEAS.includes(k)))
      assert.ok(TOWNS.filter(t => t.region === r).length >= 3);
    for (const t of TOWNS.filter(t => w || !t.abroad)) {
      const d = distFrom(t.i, w);
      assert.ok(NODES.every(n => (!w && n.abroad) || d[n.i] < 900));
      for (const k of [3,4,5]) assert.ok(d.includes(k));
    }
  }
});
class Link extends EventEmitter {
  open = true; sent = [];
  send(m) { this.sent.push(m); }
  close() { this.open = false; this.emit('close'); }
}
function room(t) {
  const h = new Host('ABCDEF');
  const join = token => { const c = new Link(); t.after(() => c.close()); h.join(c); c.emit('data', { t: 'hello', token, ch: 0 }); return c; };
  const a = join('one'), b = join('two'); h.playing = true;
  return { h, a, b, join };
}
test('質問は指定接続だけ。欠番があっても実際のプレイヤーを表示', async t => {
  const { h,a,b } = room(t); const s = state(); s.pi = 1;
  const p = h.ask(2, { k: 'main' }, s);
  assert.equal(a.sent.length, 0); assert.equal(b.sent[0].pi, 1);
  const ans = { t: 'ans', id: h.id, a: { roll: 1 } };
  a.emit('data', ans); assert.equal(h.wait.size, 1);
  b.emit('data', ans); b.emit('data', ans); assert.deepEqual(await p, ans.a); assert.equal(h.wait.size, 0);
});
test('質問中の同一トークン復帰で質問を再送し、旧接続の返答を無視', async t => {
  const { h,a,join } = room(t); const s = state(); s.pi = 1;
  h.onJoin = i => h.send({ t: 'go' }, i);
  const p = h.ask(1, { k: 'move', opts: [5] }, s), b = join('one');
  assert.deepEqual(b.sent.map(m => m.t), ['go','ask']);
  a.emit('data', { t: 'ans', id: h.id, a: { to: 6 } }); assert.equal(h.wait.size, 1);
  b.emit('data', { t: 'ans', id: h.id, a: { to: 5 } }); assert.deepEqual(await p, { to: 5 });
});
test('切断で一度だけ代打、再入室後は本人が回答', async t => {
  const { h,a,join } = room(t); const p = h.ask(1, { k: 'main' }, state()); a.close(); a.close();
  assert.equal(await p, 'AUTO'); assert.equal(h.wait.size, 0);
  const c = join('one'), q = h.ask(1, { k: 'main' }, state());
  c.emit('data', { t: 'ans', id: h.id, a: { roll: 1 } }); assert.deepEqual(await q, { roll: 1 });
});
test('接続完了後のエラーで受付用のPeerを破棄しない', async t => {
  class Peer extends EventEmitter {
    constructor() { super(); queueMicrotask(() => this.emit('open')); }
    destroy() { this.destroyed = true; }
  }
  globalThis.window = { Peer }; globalThis.document = { createElement: () => ({}), head: { append: s => s.onload() } };
  t.after(() => { delete globalThis.window; delete globalThis.document; });
  const h = new Host('ABCDEF'); await h.open();
  h.peer.emit('error', { type: 'network' }); assert.ok(!h.peer.destroyed);
});

test('通信の次のイベントで、地図が新しい所有者を参照する', async t => {
  globalThis.document = { addEventListener() {} }; t.after(() => { delete globalThis.document; });
  const { Stage } = await import('../web/js/ui.js');
  const s = state(), map = { s, syncTy() {} }, stage = new Stage(map); stage.s = s;
  const next = structuredClone(s); next.own[1] = 1;
  await stage.play({ t: 'visit', p: 0, town: 0 }, next);
  assert.equal(map.s.own[1], 1);
});
test('代打に渡すとサイコロ・きっぷの入力待ちを解除する', async t => {
  const btn = () => ({ classList: { add() {}, remove() {}, toggle() {} } });
  const els = { '#btnDice': btn(), '#btnTic': btn(), '#acts': btn(), '#hint': {}, '#go': {}, '#mv': {}, '#tips': {} };
  globalThis.document = { addEventListener() {}, querySelectorAll: () => [], querySelector: k => els[k] };
  t.after(() => { delete globalThis.document; });
  const { Stage } = await import('../web/js/ui.js');
  const stage = new Stage({ lookNode() {} }); stage.hud = () => {};
  const p = stage.ask(0, { k: 'main' }, state()); stage.stopAsk();
  assert.equal(await p, 'AUTO'); assert.equal(els['#btnDice'].onclick, null);
  assert.equal(els['#btnTic'].onclick, null); assert.equal(stage.stopAsk, null);
});
test('通信対戦の結果が届いた後は、部屋が閉じても最後まで見られる', async () => {
  const { readFileSync } = await import('node:fs');
  // 画面全体の起動を避け、実装の受信処理だけに代替の画面と通信相手を渡す。
  const src = readFileSync(new URL('../web/js/main.js', import.meta.url), 'utf8');
  const run = src.slice(src.indexOf('function guestRun('), src.indexOf('// ---- 設定とメニュー'));
  let exit = 0, finish, msg = 0;
  const g = {}, stage = { play: () => new Promise(r => finish = r), hud() {}, results: async () => 0 };
  const init = Function('guest','stage','map','scene','bgm','netBadge','opt','quit','sheet', run + '\nreturn guestRun;');
  const noop = () => {};
  init(g,stage,{ sync: noop, lookNode: noop },noop,noop,noop,{ speed: 1 },() => exit++,() => msg++)(g);
  const s = state(); g.onMsg({ t: 'go', you: 1, s }); g.onMsg({ t: 'ev', e: { t: 'final' }, s });
  g.onMsg({ t: 'bye' }); const early = exit; finish(); await new Promise(r => setTimeout(r));
  assert.deepEqual([early,exit,msg], [0,1,0]);
});
test('きっぷ満杯時のおすそわけは受け取りでなく換金と伝える', async () => {
  let message; const g = game(null, e => { if (e.t === 'msg') message = e.text; });
  g.s.fest = 2; const q = g.s.players[1]; q.tickets = Array(8).fill('dice2'); g.randTicket = () => 'dice3';
  await g.arrive(g.p); assert.equal(q.cash, 10800); assert.equal(q.tickets.length, 8);
  assert.match(message, /800万円/);
});
test('神戸から稚内へ。候補全駅の輪を表示し、縮小・再拡大で使い回す', async () => {
  const { Map3D } = await import('../web/js/view3d.js');
  const { Scene } = await import('../web/vendor/three.module.js');
  const { reach } = await import('../web/js/geo.js');
  const view = Object.create(Map3D.prototype); view.scene = new Scene(); view.makeActors();
  const station = name => TOWNS.find(t => t.name === name).i;
  view.fest = station('稚内');
  for (const n of [10,24,1,24]) {
    view.hi = reach(station('神戸'), n, view.fest, true);
    view.sel = [...view.hi.keys()].at(-1); view.updHi(0,1);
    assert.equal(view.rings.filter(m => m.visible).length, view.hi.size);
    assert.equal(view.rings[view.hi.size-1].material.color.getHex(), 0xffffff);
    assert.equal(view.rings.filter(m => m.visible && m.material.color.getHex() === 0xffffff).length, 1);
  }
  assert.equal(view.rings.length, view.hi.size);
});
test('質問送信が例外になっても応答待ちを残さず代打へ', async t => {
  const { h,a } = room(t);
  a.send = () => { throw Error('closed during send'); };
  const answer = h.ask(1, { k: 'main' }, state());
  assert.equal(h.wait.size, 0); assert.equal(await answer, 'AUTO');
});
test('1台2人での代打切替とセーブ再開で、同じ操作なら最終順位・残金・乱数も一致', async () => {
  let saved, count = 0;
  const s = state(); s.cfg.years = 2; const people = new Set();
  const io = {
    emit(e, st) { if (e.t === 'turn') { count++; st.players[0].auto = count >= 3 && count <= 8; } },
    ask(i, req, st) { assert.ok(!st.players[i].auto); people.add(i); return 'AUTO'; },
    save(st) { if (count === 14 && st) saved = JSON.stringify(st); }
  };
  const res = await new Game(s, io).run();
  assert.equal(people.size, 2); assert.equal(count, 48);
  const copy = JSON.parse(saved); const resumed = await new Game(copy, { emit() {}, ask: () => 'AUTO' }).run();
  assert.deepEqual(resumed,res); assert.deepEqual(copy,s);
});

test('手引き・交代画面の途中で打ち切ると、古い操作ボタンを出さない', async t => {
  const btn = () => ({ classList: { add() {}, remove() {}, toggle() {} } });
  const els = { '#btnDice': btn(), '#btnTic': btn(), '#acts': btn(), '#hint': {}, '#go': {}, '#mv': {}, '#tips': {} };
  globalThis.document = { addEventListener() {}, querySelectorAll: () => [], querySelector: k => els[k] };
  t.after(() => { delete globalThis.document; });
  const { Stage } = await import('../web/js/ui.js');
  const stage = new Stage({ lookNode() {} }); stage.hud = () => {};
  let close, shown = 0; stage.guide = () => new Promise(r => close = r); stage.ask_main = () => { shown++; return new Promise(() => {}); };
  const p = stage.ask(0, { k: 'main' }, state()); await Promise.resolve(); stage.stopAsk(); close();
  assert.equal(await p, 'AUTO'); await new Promise(r => setTimeout(r, 5)); assert.equal(shown, 0);
});

test('終えたゲームの演出の残りは、次のゲームの画面を上書きしない', async t => {
  const el = () => ({ dataset: {}, style: {}, classList: { add() {}, remove() {}, toggle() {} }, append() {} });
  const els = {}; globalThis.document = { body: el(), addEventListener() {}, querySelectorAll: () => [], querySelector: k => els[k] ||= el(), createElement: () => el() };
  t.after(() => { delete globalThis.document; });
  const { Stage } = await import('../web/js/ui.js');
  const stage = new Stage({}), old = state(), now = state();
  stage.hud(old); assert.equal(stage.s, old); stage.end(old); stage.hud(now);
  stage.hud(old); assert.equal(stage.s, now); await stage.play({ t: 'month' }, old); assert.equal(stage.s, now);
});
