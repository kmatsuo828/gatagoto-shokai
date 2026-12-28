// 画面と乱数に依存しない。受け取った配列やプレイヤーには書き込まない。
import { CHARS, KINDS, TOWNS, REGIONS, SHOPS, MAX_TICKETS } from './data.js';
import { NODES, distFrom } from './geo.js';
import { comboOf, townOwner, shopOrder, incomeOf, shopPrice, stampValue, inPlay,
  yearScale, prefsOf, PREF_STEPS, ISLE_STEPS } from './engine.js';

export function skillOf(s, pi) {
  return s.cfg.skill === true ? CHARS[s.players[pi].ch]?.skill ?? null : null;
}

export function buyPreview(s, pi, buy, up, bargain = false) {
  const p = s.players[pi], town = NODES[p.pos].town;
  const { bought, upped, cash } = shopOrder(s, pi, town, buy, up, bargain);
  const after = { ...s, own: s.own.slice(), lv: s.lv.slice() };
  for (const i of bought) after.own[i] = pi;
  for (const i of upped) after.lv[i]++;
  const before = comboOf(s, pi);
  const combos = comboOf(after, pi).filter((c, j) => c.step > before[j].step)
    .map(({ kind, n, rate }) => ({ kind, n, rate }));
  const cost = p.cash - cash;
  return { cost, cash, incomeBefore: incomeOf(s, pi), incomeAfter: incomeOf(after, pi),
    mono: bought.length > 0 && townOwner(after, town) === pi, combos,
    warn: cost > 0 && cash < 1000 * yearScale(s) ? '手持ちが少ないよ。トラブルに注意！' : '' };
}

export function moveAdvice(s, pi, opts, bargain = false) {
  const p = s.players[pi], fd = s.fest >= 0 ? distFrom(s.fest, s.cfg.world) : null;
  const choices = [];
  for (const to of new Set(opts)) {
    const n = NODES[to];
    if (!n || (!s.cfg.world && n.abroad)) continue;
    let best;
    const offer = (score, tag, text) => {
      if (!best || score > best.score) best = { score, to, tag, text };
    };
    if (to === s.fest) offer(100, 'fest', 'お祭りに着いて賞金がもらえる');
    else if (fd && fd[to] < fd[p.pos]) offer(48 - fd[to], 'fest', 'お祭りへ近づく（あと' + fd[to] + '）');
    if (n.type === 'onsen') {
      if (s.ty.on === pi) offer(90, 'onsen', 'ビュー太を追いはらう');
      else if (p.slow) offer(56, 'onsen', 'のろのろ運転がなおる');
      else offer(12, 'onsen', '番台でおだちんがもらえる');
    } else if (n.type === 'ticket') {
      const full = p.tickets.length >= MAX_TICKETS;
      offer(full ? 14 : 31, 'ticket', full ? 'きっぷを入れかえられる' : 'きっぷが1枚もらえる');
    } else if (n.type === 'gain') {
      offer(p.tairyo ? 53 : 26, 'earn', p.tairyo ? '大漁旗でみのりが3倍' : 'みのり駅でお金がふえる');
    } else if (n.type === 'town') {
      const fresh = !p.stamps.includes(n.town), shops = TOWNS[n.town].shops;
      let cash = p.cash + (fresh ? stampValue(s, pi) : 0), count = 0;
      if (fresh) offer(28, 'stamp', '新しいスタンプがもらえる');
      const price = i => shopPrice(s, pi, i, bargain);
      for (const i of shops.filter(i => s.own[i] < 0).sort((a, b) => price(a) - price(b))) {
        if (price(i) > cash) break;
        cash -= price(i); count++;
      }
      if (count && shops.every(i => s.own[i] === pi || s.own[i] < 0) &&
          count === shops.filter(i => s.own[i] < 0).length) offer(70, 'earn', '全部買うと町おこし！');
      else if (count) offer(30 + count * 5, 'earn', 'お店が' + count + '軒買える');
    }
    if (best) {
      if (s.cfg.typhoon && s.ty.on < 0 && s.ty.pos === to && !p.guard) best.score -= 20;
      choices.push(best);
    }
  }
  return choices.sort((a, b) => b.score - a.score).slice(0, 3).map(({ to, tag, text }) => ({ to, tag, text }));
}

export function goals(s, pi) {
  const p = s.players[pi], seen = new Set(p.stamps), towns = TOWNS.filter(t => inPlay(s, t.i));
  const list = [];
  const add = (left, text, town = -1) => {
    if (left === 1 || left === 2) list.push({ left, text, town });
  };
  for (const t of towns) {
    const own = t.shops.map(i => s.own[i]);
    if (!own.includes(pi) || own.some(o => o >= 0 && o !== pi)) continue;
    const need = own.filter(o => o < 0).length;
    add(need, t.name + 'の町おこしまであと' + need + '軒', t.i);
  }
  for (const { kind, n, next } of comboOf(s, pi)) if (next !== null) {
    const need = next - n;
    const available = SHOPS.filter(q => q.kind === kind && s.own[q.i] < 0 && inPlay(s, q.town));
    if (available.length >= need) add(need, KINDS[kind].name + 'のれん会まであと' + need + '軒');
  }
  const pf = prefsOf(p), target = PREF_STEPS.find(x => x > pf);
  if (target) add(target - pf, target + '都道府県めぐりまであと' + (target - pf) + 'か所');
  for (const [r, region] of Object.entries(REGIONS)) {
    const all = towns.filter(t => t.region === r), missing = all.filter(t => !seen.has(t.i));
    if (!all.length) continue;
    if (r === 'islands') {
      const n = all.length - missing.length, next = ISLE_STEPS.find(x => x > n);
      if (next) add(next - n, '離島' + next + 'か所めぐりまであと' + (next - n) + 'か所', missing.length === 1 ? missing[0].i : -1);
    } else if (missing.length) {
      add(missing.length, region.name + 'めぐりまであと' + missing.length + 'か所', missing.length === 1 ? missing[0].i : -1);
    }
  }
  return list.sort((a, b) => a.left - b.left).slice(0, 3).map(({ text, town }) => ({ text, town }));
}
