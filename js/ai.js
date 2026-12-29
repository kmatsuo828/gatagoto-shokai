// CP（コンピューター）の考え方。強さ 1=のんびり 2=ふつう 3=やりて
import { TOWNS, SHOPS, TICKETS } from './data.js';
import { NODES, distFrom, reach } from './geo.js';
import { assetsOf, ranking, shopIncome, shopsOf, shopValue, townOwner, upPrice, shopPrice, incomeOf, comboOf, skillId, stampValue, festStop } from './engine.js';

const memo = { key: '', d: null };
export const festDist = s => { const k = s.fest + ':' + s.cfg.world; if (memo.key !== k) { memo.key = k; memo.d = distFrom(s.fest, s.cfg.world); } return memo.d; };

export function cpuAnswer(s, p, req, rnd) {
  switch (req.k) {
    case 'main': return main(s, p, req, rnd);
    case 'move': return { to: move(s, p, req.opts, rnd, req.bargain) };
    case 'shop': return shop(s, p, req);
    case 'pick': {
      // 短期戦は次のお祭りへ確実に近づけるきっぷを優先する。
      const score = p.lv === 3 && s.cfg.years <= 3 ? id => shortWorth[id] ?? worth(id) : worth;
      const order = [...req.list].sort((a, b) => score(b) - score(a));
      return { id: order[p.lv === 1 ? Math.floor(rnd() * order.length) : 0] };
    }
    case 'discard': { const w = [...p.tickets].sort((a, b) => worth(a) - worth(b))[0]; return { id: worth(w) < worth(req.id) ? w : null }; }
    case 'choose': return { n: p.lv === 1 ? Math.floor(rnd() * req.opts.length) : req.tip };
    case 'sell': return { i: shopsOf(s, p.i).sort((a, b) => sellScore(s, p, a) - sellScore(s, p, b))[0] };
  }
}
const shortWorth = { exact: 11000, dice4: 8500, dice3: 7000, dice2: 4500, bargain: 6500, plane: 1000 };
const worth = id => TICKETS[id].price + (id.startsWith('dice') ? 900 : 0) + (id === 'exact' ? 600 : 0);
function sellScore(s, p, i) { const v = shopValue(s, i) * 0.7, need = -p.cash; return (v < need ? 1e9 - v : v) + shopIncome(s, i) * 2; }

function main(s, p, req, rnd) {
  if (req.used || !p.tickets.length || (p.lv === 1 && rnd() < 0.5)) return { roll: 1 };
  const fd = festDist(s), d = fd[p.pos], has = t => p.tickets.includes(t), T = (t, arg) => ({ t, arg });
  const foes = s.players.filter(q => q !== p).sort((a, b) => assetsOf(s, b.i) - assetsOf(s, a.i)), top = foes[0];
  const near = foes.reduce((a, b) => fd[a.pos] <= fd[b.pos] ? a : b);
  if (has('exact') && d <= 6 && d >= 1 && (!p.slow || p.lv > 1)) return T('exact', d);
  if (has('exact') && s.ty.on === p.i) for (let k = 1; k <= 6; k++) for (const n of reach(p.pos, k, festStop(s), s.cfg.world).keys()) if (NODES[n].type === 'onsen') return T('exact', k);
  if (has('exact2') && d >= 7 && d <= 12) return T('exact2', d);
  if (has('onsengo') && s.ty.on === p.i) return T('onsengo');
  if (has('maeiwai') && d <= 9 && !p.fes) return T('maeiwai');
  if (has('hayashi') && d > 10) return T('hayashi');
  if (has('ramune') && s.ty.on === p.i) return T('ramune', top.i);
  if (p.lv === 3 && s.cfg.years <= 3) {
    // 決算までに使い切れるよう、短期戦は半額や配当を温存しすぎない。
    if (has('bargain') && p.cash > 5000 && d > 3) return T('bargain');
    if (has('payday') && s.year === s.cfg.years && s.month >= 9) return T('payday');
  }
  if (has('charm') && !p.guard && s.ty.on !== p.i && (p.cash > 8000 || rnd() < 0.3)) return T('charm');
  if (has('payday') && incomeOf(s, p.i) > 4000) return T('payday');
  if (has('noren') && shopsOf(s, p.i).length) return T('noren');
  if (has('kaidashi') && p.cash > 15000 && shopsOf(s, top.i).length) return T('kaidashi', top.i);
  if (has('swap') && fd[near.pos] <= 4 && d > 9) return T('swap', near.i);
  if (has('ainori') && fd[near.pos] <= 3 && d > 9) return T('ainori', near.i);
  if (has('scatter') && fd[near.pos] <= 4 && d > 4) return T('scatter', near.i);
  if (has('festmove') && fd[near.pos] <= 4 && d > 12) return T('festmove');
  if (has('snow') && fd[near.pos] <= 8) return T('snow');
  if (has('bill') && top.cash > 8000) return T('bill', top.i);
  if (has('steal') && top.tickets.length) return T('steal', top.i);
  if (has('lock') && top.tickets.length >= 3 && !top.lock) return T('lock', top.i);
  if (has('noren3') && shopsOf(s, p.i).filter(i => s.lv[i] < 2).length >= 3) return T('noren3');
  if (has('fukubiki')) return T('fukubiki');
  if (has('hoken') && !p.safe && p.cash > 6000) return T('hoken');
  if (has('tsuhan') && p.cash > 9000) { const r = callRegion(s, p); if (r) return T('tsuhan', r); }
  if (has('fumikiri') && fd[near.pos] <= 7 && !near.stop) return T('fumikiri', near.i);
  if (has('noro') && fd[near.pos] <= 12 && !near.slow) return T('noro', near.i);
  if (has('oil') && d > 6 && !p.boost) return T('oil');
  if (has('dice5') && d > 14) return T('dice5');
  if (has('dice4') && d > 11) return T('dice4');
  if (has('dice3') && d > 7) return T('dice3');
  if (has('dice2') && d > 4) return T('dice2');
  if (has('plus3') && d > 3) return T('plus3');
  if (has('tairyo') && rnd() < 0.4) return T('tairyo');
  if (has('bargain') && p.cash > 5000 && rnd() < 0.5) return T('bargain');
  if (has('ramune') && s.ty.on < 0 && ranking(s)[0] !== p.i && rnd() < 0.6) return T('ramune', top.i);
  if (has('plane') && d > 24) return T('plane', TOWNS[s.fest].region);
  if (has('sleeper') && d > 22) return T('sleeper');
  if (has('stampgo') && d > 14) return T('stampgo');
  if (has('home') && d > 18 && p.cash > 5000 && shopsOf(s, p.i).some(i => s.lv[i] < 2)) return T('home');
  if (has('renew') && p.tickets.length >= 5) return T('renew');
  return { roll: 1 };
}

// 電話で買うなら、手持ちで買えるいちばん収益の高い店がある地方
function callRegion(s, p) {
  let r = null, best = 0;
  for (const q of SHOPS) if (s.own[q.i] < 0 && (s.cfg.world || !TOWNS[q.town].abroad) && shopPrice(s, p.i, q.i) <= p.cash - 1000 && q.price * q.rate > best) { best = q.price * q.rate; r = TOWNS[q.town].region; }
  return r;
}

// 同業の次の段階が近い店を、移動先と購入順の両方で優先する。
function priorities(s, p) {
  const weights = {};
  if (p.lv > 1) for (const c of comboOf(s, p.i)) {
    weights[c.kind] = c.rate + (c.next === c.n + 1 ? 0.55 : c.next === c.n + 2 ? 0.15 : 0);
  }
  return i => weights[SHOPS[i].kind] || 0;
}

function move(s, p, opts, rnd, bargain) {
  const bonus = priorities(s, p), skill = p.lv > 1 && skillId(s, p.i);
  const price = i => shopPrice(s, p.i, i, p.lv > 1 && bargain);
  // 短い旅では投資を回収する機会が少ないため、序盤から収益差を重視する。
  const short = s.cfg.years <= 3;
  const fd = festDist(s), noise = [0, 9, 3, short ? 1.15 : 1.8][p.lv];
  // やりて: 先をこされそうなら祭りを追わず、残り年数でもうかる町へ買い物に行く
  const smart = p.lv === 3, yrs = s.cfg.years - s.year + (15 - s.month) / 12, late = smart && s.players.some(q => q !== p && !q.stop && fd[q.pos] + 4 < fd[p.pos]);
  let best = opts[0], bs = -1e9;
  for (const o of opts) {
    const n = NODES[o]; let v = -fd[o] * (late ? 1.7 : 2.2);
    if (o === s.fest) v += skill === 'tanuki' ? 32 : 30;
    if (skill === 'frog' && n.sea) v += 0.6;
    if (n.type === 'gain') v += 2; else if (n.type === 'loss') v -= skill === 'bear' ? 2 : 3; else if (n.type === 'ticket') v += p.tickets.length < 6 ? (skill === 'cat' ? 4 : 3.4) : 1;
    else if (n.type === 'onsen') v += s.ty.on === p.i ? 16 : 0; else if (n.type === 'event') v += 1.2;
    else {
      const fresh = !p.stamps.includes(n.town);
      if (fresh) {
        v += skill === 'crane' ? 1.9 : 1.5;
        if (smart && short && !TOWNS[n.town].abroad && !p.stamps.some(t => TOWNS[t].pref === TOWNS[n.town].pref)) v += 1.5;
      }
      const funds = p.cash + (p.lv > 1 && fresh ? stampValue(s, p.i) : 0);
      const T = TOWNS[n.town], free = T.shops.filter(i => s.own[i] < 0 && price(i) <= funds);
      v += Math.min(5, free.reduce((a, i) => a + SHOPS[i].price * SHOPS[i].rate / 100, 0) / 900);
      if (p.lv > 1) {
        v += Math.min(2, free.reduce((a, i) => a + bonus(i), 0));
        if (skill === 'monkey' && T.shops.some(i => s.own[i] === p.i && s.lv[i] < 2 && upPrice(s, p.i, i) <= funds)) v += 0.5;
      }
      if (smart && free.length && p.cash > 3000) { let c = funds, g = 0; for (const i of [...free].sort((a, b) => SHOPS[b].rate - SHOPS[a].rate)) if (price(i) <= c) { c -= price(i); g += SHOPS[i].price * SHOPS[i].rate / 100; } v += Math.min(12, g * Math.min(4, yrs) / (short ? 1250 : 1800)); }
      if (free.length && T.shops.every(i => s.own[i] === p.i || free.includes(i))) {
        if (smart && short) {
          if (free.reduce((total, i) => total + price(i), 0) <= funds - 400) v += 10;
        } else v += 5;
      }
    }
    if (smart && short && n.type === 'ticket' && p.tickets.length < 4 && yrs > 0.5) v += 2.5;
    if (s.ty.on === p.i && s.players.some(q => q !== p && q.pos === o)) v += 10;
    if (s.ty.on < 0 && s.ty.pos === o) v -= 9;
    v += (rnd() - 0.5) * noise * 2;
    if (v > bs) { bs = v; best = o; }
  }
  return best;
}

function shop(s, p, req) {
  const T = TOWNS[req.town], price = i => shopPrice(s, p.i, i, req.bargain), bonus = priorities(s, p); let cash = p.cash;
  const left = (s.cfg.years - s.year) * 12 + 12 - s.month, keep = [0, 1500, 800, 400][p.lv];
  const buy = [], up = [], free = T.shops.filter(i => s.own[i] < 0);
  const all = T.shops.every(i => s.own[i] === p.i || s.own[i] < 0), total = free.reduce((a, i) => a + price(i), 0);
  const merit = i => SHOPS[i].rate * (1 + bonus(i));
  const order = all && total <= cash - keep ? free : [...free].sort((a, b) => merit(b) - merit(a));
  for (const i of order) if (price(i) <= cash - keep) { buy.push(i); cash -= price(i); }
  for (const i of T.shops.filter(i => s.own[i] === p.i && s.lv[i] < 2)) {
    const c = upPrice(s, p.i, i), gain = SHOPS[i].price * SHOPS[i].rate / 100 * (1 + bonus(i)) * (townOwner(s, req.town) >= 0 ? 2 : 1);
    if (c <= (cash - keep) * 0.6 && gain * Math.max(1, left / 12) > c * 0.25) { up.push(i); cash -= c; }
  }
  return { buy, up };
}
