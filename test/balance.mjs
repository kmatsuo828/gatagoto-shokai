// sim と同じ乱数種・席順。node test/balance.mjs [試合数 年数 海外0/1]
import { Game, newState, ranking, assetsOf, incomeOf } from '../web/js/engine.js';
import { strict as assert } from 'node:assert';
const median = xs => {
  const a = [...xs].sort((a,b) => a - b), i = a.length >> 1;
  return (a[i] + a[(a.length - 1) >> 1]) / 2;
};
async function series(N, years, world) {
  const byLv = [null,...[1,2,3].map(() => ({ seats:0, wins:0, cash:[], assets:[], income:[], arrives:[] }))];
  const midCash = [], endCash = [], endAssets = [], ratio = [], gap = [];
  let leaderLost = 0, lastWon = 0, lastUp = 0, lastTop2 = 0, awardFlip = 0, lastArrived = 0, lastMono = 0, lastNoBuy = 0, lastNoStop = 0;
  const hist = Array.from({length:years}, () => []);
  for (let g=0; g<N; g++) {
    const players = [0,1,2,3].map(i => ({ name:'P'+i, ch:i, kind:'cpu', lv:[1,2,3,2][(i+g)%4] }));
    const s = newState({seed:g*7919+1, years, world, players});
    let mid, last, arrived=0, mono=0, buys=0, stops=0;
    const game = new Game(s, { emit: async e => {
      if (e.t === 'settle') hist[s.year-1].push(...s.players.map(p => p.cash));
      if (e.t === 'turn' && s.pi === 0 && (s.year-1)*12+s.month === years*6) {
        mid = ranking(s); last = mid[3]; midCash.push(...s.players.map(p => p.cash));
        gap.push(assetsOf(s,mid[0])-assetsOf(s,last));
      }
      if (last != null && e.p === last) {
        if (e.t === 'arrive') arrived++;
        if (e.t === 'mono') mono++;
        if (e.t === 'bought') buys++;
        if (e.t === 'turn' && s.players[last].stop) stops++;
      }
    }, ask: () => { throw Error('unexpected human'); } });
    const r = await game.run(), winner = r.rank[0]; assert.ok(mid);
    leaderLost += winner !== mid[0]; lastWon += winner === last;
    lastUp += r.rank[3] !== last; lastTop2 += r.rank.indexOf(last) < 2;
    lastArrived += arrived > 0; lastMono += mono > 0; lastNoBuy += buys === 0; lastNoStop += stops === 0;
    awardFlip += ranking(s)[0] !== winner; ratio.push(r.total[winner]/r.total[r.rank[3]]);
    for (const p of s.players) {
      const v = byLv[p.lv]; v.seats++; v.wins += winner === p.i;
      v.cash.push(p.cash); v.assets.push(assetsOf(s,p.i)); v.income.push(incomeOf(s,p.i)); v.arrives.push(p.arrive);
      endCash.push(p.cash); endAssets.push(assetsOf(s,p.i));
    }
  }
  const cp = byLv.slice(1).map(({seats,wins,cash,assets,income,arrives}) =>
    ({seats,wins,winPct: 100*wins/seats,cash:median(cash),assets:median(assets),income:median(income),arrive:median(arrives)}));
  console.log(JSON.stringify({N, years, world, cp, annualCash:hist.map(median), midCash:median(midCash), endCash:median(endCash), endAssets:median(endAssets), midGap:median(gap), finalRatio:median(ratio), leaderLost, lastUp, lastTop2, lastWon, lastArrived, lastMono, lastNoBuy, lastNoStop, awardFlip}));
}
if (process.argv[2]) await series(+process.argv[2], +process.argv[3], process.argv[4]==='1');
else { await series(200,3,false); await series(100,10,true); }
