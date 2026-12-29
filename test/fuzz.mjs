// 人の席が「でたらめな答え」を返し続けても、ルールが壊れないか: node test/fuzz.mjs 回数
import { Game, newState, assetsOf } from '../web/js/engine.js'; import { TICKETS, SHOPS, TOWNS, REGIONS } from '../web/js/data.js'; import { NODES } from '../web/js/geo.js';
// --on を付けると得意わざ・のれん会の両方を使い、8人を順に交代。
const on = process.argv.includes('--on');
const N = +process.argv[2] || 200, R = Math.random, pick = a => a[Math.floor(R() * a.length)], asked = {}, used = {}, bad = {}; let crash = 0, games = 0;
const note = (k, x) => { bad[k] = (bad[k] || 0) + 1; if (bad[k] <= 2) console.log('NG', k, x || ''); };
const junk = () => pick([null, undefined, {}, 'AUTO', 5, 'x', { to: 99999 }, { buy: [9999, -1, 'a'] }, { t: 'nothing' }, { id: 'zzz' }, { i: NaN }, { buy: 5, up: null }]);
function answer(s, pi, req) {
  asked[req.k] = (asked[req.k] || 0) + 1; if (R() < .06) return junk(); const p = s.players[pi];
  switch (req.k) {
    case 'main': if (p.tickets.length && R() < .75) { const t = pick(p.tickets), a = TICKETS[t].arg; used[t] = (used[t] || 0) + 1; return { t, arg: a === 'foe' ? Math.floor(R() * s.players.length) : a === 'num' ? 1 + Math.floor(R() * 6) : a === 'num2' ? 7 + Math.floor(R() * 6) : a === 'region' ? pick(Object.keys(REGIONS)) : undefined }; } return { roll: 1 };
    case 'move': return { to: pick(req.opts) }; case 'shop': return { buy: TOWNS[req.town].shops.filter(() => R() < .7), up: TOWNS[req.town].shops.filter(() => R() < .5) };
    case 'choose': return { n: pick([0, 0, 1]) }; case 'pick': return { id: pick(req.list) }; case 'discard': return { id: pick([...p.tickets, null]) }; case 'sell': return { i: pick(SHOPS.map((_, i) => i).filter(i => s.own[i] === pi)) }; default: note('知らない質問', req.k);
  }
}
for (let g = 0; g < N; g++) {
  const n = 2 + g % 3, s0 = newState({ ...(on ? { skill: true, combo: true } : {}), seed: g * 31 + 7, years: pick([1, 2, 3]), events: g % 5 === 4 ? 0 : 3, world: g % 2 === 0, typhoon: g % 3 !== 0, players: Array.from({ length: n }, (_, i) => ({ name: 'P' + i, ch: on ? (i + g) % 8 : i, kind: i < 1 + g % n ? 'human' : 'cpu', lv: 1 + i % 3 })) });
  if (g % 4 === 0) s0.players.forEach(p => { p.cash = 300; }); if (g % 5 === 0) s0.players.forEach(p => { p.tickets = Object.keys(TICKETS).sort(() => R() - .5).slice(0, 8); });
  let s = s0, saves = 0, done = false;
  while (!done) { let last = null, stop = 200 + Math.floor(R() * 300), cut = R() < .5; class Cut extends Error { }
    const io = { emit: async (e, st) => { if (/undefined|NaN/.test(JSON.stringify(e))) note('文に異常', JSON.stringify(e).slice(0, 200)); for (const p of st.players) { if (!Number.isInteger(p.cash)) note('現金が整数でない', p.cash); if (p.tickets.length > 8) note('きっぷ9枚以上'); if (p.tickets.some(t => !TICKETS[t])) note('無いきっぷ', p.tickets); if (!NODES[p.pos]) note('居場所なし', p.pos); if (!st.cfg.world && NODES[p.pos]?.abroad) note('国内設定なのに海外', p.pos); } if (st.own.some(o => !Number.isInteger(o) || o < -1 || o >= st.players.length)) note('持ち主異常'); if (st.own.length !== SHOPS.length) note('店の数'); if (st.lv.some(l => !(l >= 0 && l <= 2))) note('増築異常'); if (cut && --stop < 0 && last) throw new Cut(); },
      ask: async (pi, req, st) => { if (st.players[pi].kind === 'cpu') note('CPに質問'); return answer(st, pi, req); }, save: st => { last = JSON.stringify(st); saves++; } };
    try { const r = await new Game(s, io).run(); done = true; games++; if (new Set(r.rank).size !== n) note('順位異常'); if (s.players.some(p => p.cash < 0)) note('マイナスのまま終了'); }
    catch (e) { if (e instanceof Cut) { s = JSON.parse(last); continue; } crash++; note('例外', e.stack.split('\n').slice(0, 4).join(' | ')); done = true; } }
}
console.log({ on, games, crash, asked, tickets: Object.keys(used).length + '/' + Object.keys(TICKETS).length, bad }); process.exit(crash || Object.keys(bad).length ? 1 : 0);
