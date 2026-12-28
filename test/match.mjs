// node test/match.mjs 年数 海外0/1 280戦単位の回数 [same|mixed|off] [開始ブロック]
// 全70組を各4席で回す。混成戦は1・2・3・2の強さを組ごとに回す。
import assert from 'node:assert/strict';
import { Game, newState, comboOf } from '../web/js/engine.js';
import { CHARS } from '../web/js/data.js';

const [y = '3', w = '0', blocks = '4', mode = 'same', start = '0'] = process.argv.slice(2);
const years = Number(y), world = w === '1', enabled = mode !== 'off';
assert.ok(['same', 'mixed', 'off'].includes(mode) && Number.isInteger(+blocks) && +blocks > 0);
const groups = [];
for (let bits = 0; bits < 256; bits++) {
  const set = CHARS.map((_, i) => i).filter(i => bits & (1 << i));
  if (set.length === 4) groups.push(set);
}
assert.equal(groups.length, 70);
const stats = Array.from({ length: mode === 'same' ? 8 : 3 }, () => ({ seats: 0, wins: 0 }));
let games = 0, mono = 0, sets = 0, both = 0;
const t0 = Date.now();
for (let b = +start; b < +start + +blocks; b++) for (const [j, group] of groups.entries()) {
  for (let r = 0; r < 4; r++) {
    const g = b * 280 + j * 4 + r;
    const players = group.map((_, i) => ({ name: 'P' + i, kind: 'cpu',
      ch: group[(i + r) % 4], lv: mode === 'same' ? 2 : [1, 2, 3, 2][(i + j + b) % 4] }));
    const s = newState({ seed: 7919 * g + 1, years, world, skill: enabled, combo: enabled, players });
    const r0 = await new Game(s, { emit() {}, ask() { throw Error('CP'); } }).run();
    assert.equal(new Set(r0.rank).size, 4);
    games++;
    for (const p of s.players) {
      const stat = stats[mode === 'same' ? p.ch : p.lv - 1];
      stat.seats++; if (p.i === r0.rank[0]) stat.wins++;
      const hasMono = r0.awards[2].who.includes(p.i);
      const hasCombo = comboOf(s, p.i).some(x => x.step >= 1);
      mono += hasMono; sets += hasCombo; both += hasMono && hasCombo;
    }
  }
}
assert.equal(stats.reduce((a, x) => a + x.wins, 0), games);
const pct = stats.map(x => +(100 * x.wins / x.seats).toFixed(3));
console.log(JSON.stringify({ mode, years, world, start: +start, games, stats, pct,
  comboSeats: sets, monoAwardSeats: mono, both, ms: Date.now() - t0 }));
