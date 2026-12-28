import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHARS, TOWNS, SHOPS, KINDS, TICKETS, GAIN_TEXT, LOSS_TEXT, NEWS } from '../web/js/data.js';
import { Game, newState, SAVE_VERSION, comboOf, shopIncome, incomeOf, shopPrice, upPrice, townOwner } from '../web/js/engine.js';
import { moveAdvice, goals, skillOf, buyPreview } from '../web/js/advice.js';
import { NODES } from '../web/js/geo.js';

function fixture(ch = 0, cfg = {}, ask = () => ({})) {
  const s = newState({ years: 3, seed: 17, skill: true, combo: true, ...cfg,
    players: [ch, (ch + 1) % 8].map(ch => ({ name: CHARS[ch].name, ch, kind: 'human' })) });
  const events = [], g = new Game(s, { ask, emit: e => events.push(e) });
  s.fest = 19;
  return { s, g, p: g.p, events };
}
const freeze = x => {
  if (x && typeof x === 'object') { Object.values(x).forEach(freeze); Object.freeze(x); }
  return x;
};

test('全店に業種・8人の短い説明・季節と新聞の追加', () => {
  assert.equal(SHOPS.length, 341);
  assert.ok([5,6].includes(Object.keys(KINDS).length));
  for (const q of SHOPS) assert.match(KINDS[q.kind].icon, /^\p{Script=Han}$/u);
  assert.equal(new Set(CHARS.map(c => c.skill.name)).size, 8);
  for (const c of CHARS) assert.ok(c.skill.text.length > 0 && c.skill.text.length <= 30);
  assert.ok(GAIN_TEXT.flat().length >= 21 && LOSS_TEXT.flat().length >= 17 && NEWS.length >= 11);
});

test('未指定・旧セーブ・真偽値以外の指定は無効。各設定は独立', () => {
  assert.equal(SAVE_VERSION, 1);
  const s = newState({ players: [{ ch: 0 }] });
  assert.equal(s.cfg.skill, false); assert.equal(s.cfg.combo, false);
  for (const v of [undefined, 'true', 1]) {
    s.cfg.skill = s.cfg.combo = v;
    assert.equal(skillOf(s, 0), null); assert.deepEqual(comboOf(s, 0), []);
    assert.equal(shopPrice(s, 0, 0), 1000);
  }
  s.cfg.skill = true; assert.equal(shopPrice(s, 0, 0), 970); assert.deepEqual(comboOf(s, 0), []);
  s.cfg.skill = false; s.cfg.combo = true; assert.equal(comboOf(s, 0).length, 6); assert.equal(skillOf(s, 0), null);
});

test('ぴたりはのろのろ中でも指定どおり。うさぎと海の加算もかからない', async () => {
  for (const ch of [0, 3, 4]) for (const arg of [1, 6]) {
    const { g, p, events } = fixture(ch, {}, (_, req) => req.k === 'main' ? { t: 'exact', arg } : {});
    p.tickets = ['exact']; p.slow = 2; p.pos = NODES.find(n => n.sea && !n.abroad).i;
    g.land = async () => {};
    await g.turn();
    const e = events.find(e => e.t === 'dice');
    assert.deepEqual([e.n, e.halved, e.fixed, p.slow], [arg, false, true, 1]);
  }
});

test('うさぎは1個の1だけ。かえるは海上駅から出る時だけ', async () => {
  for (const [ch, sea, two, expected] of [[3,false,false,2],[3,false,true,2],[4,true,true,3],[4,false,false,1]]) {
    const { g, p, events } = fixture(ch, {}, (_, r) => two && r.k === 'main' ? { t: 'dice2' } : {});
    if (sea) p.pos = NODES.find(n => n.sea && !n.abroad).i;
    g.int = () => 1; g.land = async () => {};
    await g.turn(); assert.equal(events.find(e => e.t === 'dice').n, expected);
  }
});

test('たぬきの賞金・つるの初回限定・臨時配当の下限', async () => {
  const { g, p } = fixture(1), prize = g.prize();
  await g.arrive(p); assert.equal(p.cash, 10000 + prize * 105 / 100);
  const crane = fixture(6);
  await crane.g.stamp(crane.p, 0); await crane.g.stamp(crane.p, 0);
  assert.equal(crane.p.cash, 10600);
  await g.useTicket(p, { t: 'payday' }); assert.equal(p.cash, 10500 + prize * 105 / 100);
  assert.match(TICKETS.payday.desc, /500万円/);
});

test('くまはトラブルとビュー太の両方を軽減。ねこは異なる4枚から選ぶ', async () => {
  const { g, s, p } = fixture(2);
  await g.money(p, -1000, '', 'loss'); assert.equal(p.cash, 9300);
  g.rand = () => 0.3; s.ty.on = 0; s.ty.left = 2;
  await g.mischief(p); assert.equal(p.blown, 326); assert.equal(p.cash, 8974);
  const cat = fixture(5, {}, (_, r) => {
    assert.equal(new Set(r.list).size, 4); return { id: r.list[3] };
  });
  cat.p.pos = NODES.find(n => n.type === 'ticket').i;
  await cat.g.land(cat.p); assert.equal(cat.p.tickets.length, 2);
});

test('二重割引・増築・町おこし・同業3軒を同時に試算し実際の支払いと照合', async () => {
  const [a,b,c] = TOWNS[0].shops;
  const buy = [b,b,c,-1,100], up = [a,b,a,100];
  for (const ch of [0,7]) {
    const { s, p, g } = fixture(ch, {}, () => ({ buy, up }));
    s.own[a] = s.own[3] = 0; p.cash = 32500;
    const x = buyPreview(s, 0, buy, up, true);
    assert.equal(x.cost, ch === 0 ? 31355 : 32140);
    assert.equal(upPrice(s, 0, a), ch === 0 ? 800 : 640);
    assert.equal(x.mono, true); assert.equal(x.incomeBefore, 1500);
    assert.deepEqual(x.combos, [{ kind: 'food', n: 3, rate: 0.15 }]);
    await g.shopping(p, 0, true);
    assert.equal(s.lv[a], 1); assert.equal(s.lv[b], 0);
    assert.equal(p.cash, x.cash); assert.equal(townOwner(s, 0), 0);
    assert.equal(x.incomeAfter, incomeOf(s, 0));
    assert.equal(shopIncome(s, a), 2737);
    assert.equal(x.incomeAfter, 2737 + 2760 + 10800 + 920);
    assert.equal(buyPreview(s, 0, [], []).mono, false);
  }
});

test('同業の各境界と買収後の再計算。決算・新聞も店ごとに同じ収益', async () => {
  const { s, g, p, events } = fixture();
  const food = SHOPS.filter(q => q.kind === 'food').slice(0, 10);
  for (const [j, q] of food.entries()) {
    s.own[q.i] = 0;
    const n = j + 1, step = +(n >= 3) + +(n >= 6) + +(n >= 10);
    assert.deepEqual(comboOf(s, 0).find(c => c.kind === 'food'),
      { kind: 'food', n, step, rate: [0,0.15,0.3,0.5][step], next: [3,6,10,null][step] });
  }
  assert.equal(shopIncome(s, 0), 1050);
  await g.useTicket(s.players[1], { t: 'kaidashi', arg: 0 });
  assert.equal(comboOf(s, 0)[0].n, 9);
  assert.equal(comboOf(s, 1)[0].n, 1);
  const expected = s.own.reduce((a, o, i) => a + (o === 0 ? shopIncome(s, i) : 0), 0);
  const cash = p.cash; await g.settlement();
  assert.equal(p.cash - cash, expected); assert.equal(events.at(-1).inc[0], expected);
  g.pick = a => a === undefined ? null : a[0];
  await g.news();
  const gains = food.filter(q => s.own[q.i] === 0 && TOWNS[q.town].region === 'hokkaido')
    .reduce((a, q) => a + Math.round(shopIncome(s, q.i) * NEWS[0].v), 0);
  assert.equal(events.at(-1).gains[0], gains);
});

test('助言は凍結状態・凍結配列でも動作し、候補外や重複を出さない', () => {
  const { s, p } = fixture();
  p.cash = 970; s.own[1] = 0; s.ty.on = 0;
  const onsen = NODES.find(n => n.type === 'onsen' && !n.abroad).i;
  const opts = freeze([s.fest, s.fest, onsen, 1, 2, 3, 4, 99999]), before = JSON.stringify(s);
  freeze(s);
  const adv = moveAdvice(s, 0, opts, true);
  assert.equal(adv.length, 3); assert.equal(adv[0].to, s.fest); assert.equal(adv[1].tag, 'onsen');
  assert.equal(new Set(adv.map(x => x.to)).size, adv.length);
  assert.ok(adv.every(x => opts.includes(x.to) && x.text.length <= 20));
  assert.deepEqual(moveAdvice(s, 0, []), []);
  const preview = buyPreview(s, 0, freeze([0,2]), freeze([0]));
  assert.equal(preview.cash, 0); assert.ok(preview.warn);
  assert.ok(goals(s, 0).some(x => x.town === 0)); assert.deepEqual(skillOf(s, 0), CHARS[0].skill);
  assert.equal(JSON.stringify(s), before);
});

test('目標は残り1〜2だけ。競合がいる町・海外なしの海外目標は除く', () => {
  const { s, p } = fixture();
  s.own[0] = 0; s.own[1] = 1;
  assert.ok(!goals(s, 0).some(x => x.town === 0));
  assert.ok(goals(s, 0).some(x => x.text.includes('のれん会')));
  p.stamps = [54,55,8,9,10,11,12,13,14,15];
  const list = goals(s, 0);
  assert.ok(list.some(x => x.text.includes('離島')));
  assert.ok(list.some(x => x.text.includes('都道府県')));
  assert.ok(list.length <= 3 && list.every(x => x.text.length <= 28 && /あと[12]/.test(x.text)));
  p.stamps = [42,43,44,76,77,78];
  assert.ok(goals(s, 0).some(x => x.town === 45));
  assert.ok(!goals(s, 0).some(x => x.town === 75));
  s.cfg.world = true; assert.ok(goals(s, 0).some(x => x.town === 75));
});

test('5つの新しいできごとは既存の通知だけを使う', async () => {
  const texts = new Set();
  for (let r = 11; r <= 15; r++) {
    const { g, p, events } = fixture();
    g.int = () => r; await g.happening(p);
    assert.ok(events.every(e => ['happen','money'].includes(e.t)));
    texts.add(events[0].text);
  }
  assert.equal(texts.size, 5);
});

test('実戦の全買い物で助言の残金・年収・町おこし・上がった段階を照合', async () => {
  for (const skill of [false,true]) for (const combo of [false,true]) {
    const s = newState({ years: 3, seed: 313, skill, combo, world: true,
      players: [0,7,5,6].map(ch => ({ name: 'P'+ch, ch, kind: 'human' })) });
    let pending, checked = 0;
    await new Game(s, {
      ask(pi, req) {
        if (req.k !== 'shop') return 'AUTO';
        const all = TOWNS[req.town].shops, x = buyPreview(s, pi, all, all, req.bargain);
        if (x.cost) pending = { x, before: townOwner(s, req.town), combos: comboOf(s, pi) };
        return { buy: all, up: all };
      },
      emit(e) {
        if (e.t !== 'bought') return;
        const { x, before, combos } = pending;
        assert.equal(x.cash, s.players[e.p].cash);
        assert.equal(x.incomeAfter, incomeOf(s, e.p));
        assert.equal(x.mono, before < 0 && townOwner(s, e.town) === e.p);
        assert.deepEqual(x.combos.map(c => c.kind), comboOf(s, e.p).filter((c,i) => c.step > combos[i].step).map(c => c.kind));
        pending = null; checked++;
      }
    }).run();
    assert.ok(checked > 10); assert.equal(pending, null);
  }
});

test('最終年のあと延長できる。賞金は会社のお金になり、記録は最後まで消えない', async () => {
  const asked = [], saves = [], events = [];
  const s = newState({ years: 1, seed: 21, skill: true, combo: true, players: [0, 1, 2].map(ch => ({ name: CHARS[ch].name, ch, kind: 'cpu', lv: 2 })) });
  const res = await new Game(s, {
    emit: e => events.push([e.t, s.year, s.players.map(p => p.cash)]), save: st => saves.push(JSON.stringify(st)),
    extend: r => { asked.push([s.year, s.over, r]); return asked.length === 1 ? 2 : 0; },
  }).run();
  assert.deepEqual(asked.map(a => a.slice(0, 2)), [[1, true], [3, true]]);
  const f = events.find(e => e[0] === 'final'), x = events.find(e => e[0] === 'extend'), r = asked[0][2];
  assert.deepEqual(x[2], f[2].map((v, i) => v + r.total[i] - r.base[i]));
  assert.equal(s.cfg.years, 3); assert.equal(s.players[0].hist.length, 3); assert.equal(res.rank.length, 3);
  assert.ok(saves.every(v => v !== 'null')); assert.equal(JSON.parse(saves.at(-1)).over, true);
  // 完走した記録を開くと、演出や手番をやり直さず、延長の質問から始まる
  const back = JSON.parse(saves.at(-1)), ev = []; let n = 0;
  await new Game(back, { emit: e => ev.push(e.t), extend: () => n++ ? 0 : 1 }).run();
  assert.equal(ev[0], 'extend'); assert.equal(back.year, 4); assert.equal(back.cfg.years, 4);
});
test('延長の答えがおかしい時は終わる', async () => {
  for (const bad of [null, 'x', -1, 1.5, 5000]) {
    const s = newState({ years: 1, seed: 3, players: [0, 1].map(ch => ({ name: 'P', ch, kind: 'cpu' })) });
    await new Game(s, { emit() {}, extend: () => bad }).run(); assert.equal(s.year, 1); assert.equal(s.over, true);
  }
});
