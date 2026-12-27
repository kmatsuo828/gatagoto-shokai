// CP（コンピューター）の考え方。強さ 1=のんびり 2=ふつう 3=やりて
import { TOWNS, SHOPS, TICKETS } from './data.js';
import { NODES, distFrom, reach } from './geo.js';
import { assetsOf, ranking, shopIncome, shopsOf, shopValue, townOwner, upCost, incomeOf } from './engine.js';

const memo = { key: '', d: null };
export const festDist = s => { const k = s.fest + ':' + s.cfg.world; if (memo.key !== k) { memo.key = k; memo.d = distFrom(s.fest, s.cfg.world); } return memo.d; };

export function cpuAnswer(s, p, req, rnd) {
  switch (req.k) {
    case 'main': return main(s, p, req, rnd);
    case 'move': return { to: move(s, p, req.opts, rnd) };
    case 'shop': return shop(s, p, req);
    case 'pick': return { id: [...req.list].sort((a, b) => worth(b) - worth(a))[p.lv === 1 ? Math.floor(rnd() * 3) : 0] };
    case 'discard': { const w = [...p.tickets].sort((a, b) => worth(a) - worth(b))[0]; return { id: worth(w) < worth(req.id) ? w : null }; }
    case 'sell': return { i: shopsOf(s, p.i).sort((a, b) => sellScore(s, p, a) - sellScore(s, p, b))[0] };
  }
}
const worth = id => TICKETS[id].price + (id.startsWith('dice') ? 900 : 0) + (id === 'exact' ? 600 : 0);
function sellScore(s, p, i) { const v = shopValue(s, i) * 0.7, need = -p.cash; return (v < need ? 1e9 - v : v) + shopIncome(s, i) * 2; }

function main(s, p, req, rnd) {
  if (req.used || !p.tickets.length || (p.lv === 1 && rnd() < 0.5)) return { roll: 1 };
  const fd = festDist(s), d = fd[p.pos], has = t => p.tickets.includes(t), T = (t, arg) => ({ t, arg });
  const foes = s.players.filter(q => q !== p).sort((a, b) => assetsOf(s, b.i) - assetsOf(s, a.i)), top = foes[0];
  const near = foes.reduce((a, b) => fd[a.pos] <= fd[b.pos] ? a : b);
  if (has('exact') && d <= 6 && d >= 1 && !p.slow) return T('exact', d);
  if (has('exact') && s.ty.on === p.i) for (let k = 1; k <= 6; k++) for (const n of reach(p.pos, k, s.fest, s.cfg.world).keys()) if (NODES[n].type === 'onsen') return T('exact', k);
  if (has('hayashi') && d > 10) return T('hayashi');
  if (has('ramune') && s.ty.on === p.i) return T('ramune', top.i);
  if (has('charm') && !p.guard && s.ty.on !== p.i && (p.cash > 8000 || rnd() < 0.3)) return T('charm');
  if (has('payday') && incomeOf(s, p.i) > 4000) return T('payday');
  if (has('noren') && shopsOf(s, p.i).length) return T('noren');
  if (has('kaidashi') && p.cash > 15000 && shopsOf(s, top.i).length) return T('kaidashi', top.i);
  if (has('swap') && fd[near.pos] <= 4 && d > 9) return T('swap', near.i);
  if (has('fumikiri') && fd[near.pos] <= 7 && !near.stop) return T('fumikiri', near.i);
  if (has('noro') && fd[near.pos] <= 12 && !near.slow) return T('noro', near.i);
  if (has('dice4') && d > 11) return T('dice4');
  if (has('dice3') && d > 7) return T('dice3');
  if (has('dice2') && d > 4) return T('dice2');
  if (has('tairyo') && rnd() < 0.4) return T('tairyo');
  if (has('bargain') && p.cash > 5000 && rnd() < 0.5) return T('bargain');
  if (has('ramune') && s.ty.on < 0 && ranking(s)[0] !== p.i && rnd() < 0.6) return T('ramune', top.i);
  if (has('plane') && d > 24) return T('plane', TOWNS[s.fest].region);
  if (has('sleeper') && d > 22) return T('sleeper');
  return { roll: 1 };
}

function move(s, p, opts, rnd) {
  const fd = festDist(s), noise = [0, 9, 3, 0.6][p.lv];
  // やりて: 先をこされそうなら祭りを追わず、残り年数でもうかる町へ買い物に行く
  const smart = p.lv === 3, yrs = s.cfg.years - s.year + (15 - s.month) / 12, late = smart && s.players.some(q => q !== p && !q.stop && fd[q.pos] + 4 < fd[p.pos]);
  let best = opts[0], bs = -1e9;
  for (const o of opts) {
    const n = NODES[o]; let v = -fd[o] * (late ? 1.3 : 2.2);
    if (o === s.fest) v += 30;
    if (n.type === 'gain') v += 2; else if (n.type === 'loss') v -= 3; else if (n.type === 'ticket') v += p.tickets.length < 6 ? 3.4 : 1;
    else if (n.type === 'onsen') v += s.ty.on === p.i ? 16 : 0; else if (n.type === 'event') v += 1.2;
    else {
      if (!p.stamps.includes(n.town)) v += 1.5;
      const T = TOWNS[n.town], free = T.shops.filter(i => s.own[i] < 0 && SHOPS[i].price <= p.cash);
      v += Math.min(5, free.reduce((a, i) => a + SHOPS[i].price * SHOPS[i].rate / 100, 0) / 900);
      if (smart && free.length && p.cash > 3000) { let c = p.cash, g = 0; for (const i of [...free].sort((a, b) => SHOPS[b].rate - SHOPS[a].rate)) if (SHOPS[i].price <= c) { c -= SHOPS[i].price; g += SHOPS[i].price * SHOPS[i].rate / 100; } v += Math.min(22, g * Math.min(4, yrs) / 900); }
      if (free.length && T.shops.every(i => s.own[i] === p.i || free.includes(i))) v += 5;
    }
    if (s.ty.on === p.i && s.players.some(q => q !== p && q.pos === o)) v += 10;
    if (s.ty.on < 0 && s.ty.pos === o) v -= 9;
    v += (rnd() - 0.5) * noise * 2;
    if (v > bs) { bs = v; best = o; }
  }
  return best;
}

function shop(s, p, req) {
  const T = TOWNS[req.town], price = i => Math.round(SHOPS[i].price * (req.bargain ? 0.5 : 1)); let cash = p.cash;
  const left = (s.cfg.years - s.year) * 12 + 12 - s.month, keep = [0, 1500, 800, 400][p.lv];
  const buy = [], up = [], free = T.shops.filter(i => s.own[i] < 0);
  const all = T.shops.every(i => s.own[i] === p.i || s.own[i] < 0), total = free.reduce((a, i) => a + price(i), 0);
  const order = all && total <= cash - keep ? free : [...free].sort((a, b) => SHOPS[b].rate - SHOPS[a].rate);
  for (const i of order) if (price(i) <= cash - keep) { buy.push(i); cash -= price(i); }
  for (const i of T.shops.filter(i => s.own[i] === p.i && s.lv[i] < 2)) {
    const c = upCost(s, i), gain = SHOPS[i].price * SHOPS[i].rate / 100 * (townOwner(s, req.town) >= 0 ? 2 : 1);
    if (c <= (cash - keep) * 0.6 && gain * Math.max(1, left / 12) > c * 0.25) { up.push(i); cash -= c; }
  }
  return { buy, up };
}
