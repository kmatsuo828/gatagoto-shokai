// CPどうしで最後まで自動対戦させ、ルールの破たんとバランスを調べる: node test/sim.mjs 回数 年数 海外(1/0)
import { Game, newState, assetsOf, yen, prefsOf, incomeOf } from '../web/js/engine.js';
// --on を付けると得意わざ・のれん会の両方を使い、8人を順に交代。
const on = process.argv.includes('--on');
const E = +(process.argv.find(a => a.startsWith('--ev='))?.slice(5) ?? 2); // --ev=0〜3 で突発イベントの起きやすさ
const N = +process.argv[2] || 40, Y = +process.argv[3] || 5, W = process.argv[4] === '1';
const ev = {}, win = [0, 0, 0, 0], tot = []; let arr = 0, bad = 0, stamps = 0, pf = 0, inc = 0, blown = 0; const t0 = Date.now();
for (let g = 0; g < N; g++) {
  const lv = [0, 1, 2, 3].map(i => [1, 2, 3, 2][(i + g) % 4]);
  const s = newState({ ...(on ? { skill: true, combo: true } : {}), seed: g * 7919 + 1, years: Y, world: W, events: E, exact: !process.argv.includes('--pass'), players: lv.map((l, i) => ({ name: 'P' + i, ch: on ? (i + g) % 8 : i, kind: 'cpu', lv: l })) });
  const G = new Game(s, {
    emit: async (e, st) => {
      ev[e.t] = (ev[e.t] || 0) + 1;
      for (const p of st.players) if (!Number.isInteger(p.cash) || p.tickets.length > 8 || !(p.pos >= 0)) bad++;
      if (/undefined|NaN/.test(JSON.stringify(e))) { bad++; console.log(e); }
    }, ask: () => { throw Error('ask'); },
  });
  const r = await G.run(); win[lv[r.rank[0]]]++; arr += s.festNo - 1;
  for (const p of s.players) { tot.push(assetsOf(s, p.i)); stamps += p.stamps.length; pf += prefsOf(p); inc += incomeOf(s, p.i); blown += p.blown; }
}
tot.sort((a, b) => a - b); const M = N * 4;
console.log({ on, E, N, Y, W, ms: Date.now() - t0, bad, win_by_lv: win, arrivePerYear: arr / N / Y, median: yen(tot[tot.length >> 1]), min: yen(tot[0]), max: yen(tot.at(-1)), stamps: stamps / M, prefs: pf / M, income: yen(inc / M), blown: yen(blown / M) });
console.log(JSON.stringify(ev));
if (bad) process.exit(1);
