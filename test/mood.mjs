// できごとと曲の切り替え: node --test test/mood.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { base, cueOf } from '../web/js/mood.js'; import { SONGS, BANDS } from '../web/js/music.js'; import { TOWNS } from '../web/js/data.js'; import { ECO } from '../web/js/events.js';
const S = (o = {}) => ({ month: 0, pi: 0, players: [{ land: '' }], eco: null, ...o });
test('曲がぜんぶそろっている', () => { for (const k in SONGS) assert.ok(BANDS[k], k); for (const k in ECO) assert.ok(SONGS[base(S({ eco: { k, left: 1 } }), true)], k); for (const t of TOWNS) for (const fx of ['金', '温']) for (const tone of ['good', 'bad']) assert.ok(SONGS[cueOf({ t: 'local', town: t.i, fx, tone })], t.name); });
test('自分が海外にいる時だけ、その国の曲', () => { const s = S({ players: [{ land: 'korea' }], eco: { k: 'down', left: 2 } }); assert.equal(base(s, true), 'korea'); assert.equal(base(s, false), 'slump'); assert.match(base(S(), true), /^s[0-3]$/); assert.match(base({ month: 0, pi: 0, players: [{}] }, true), /^s/); });
test('できごとの曲', () => { assert.equal(cueOf({ t: 'sudden', tone: 'good' }), 'luck'); assert.equal(cueOf({ t: 'sudden', tone: 'bad' }), 'oops'); assert.equal(cueOf({ t: 'ticket' }, true), 'foe'); assert.equal(cueOf({ t: 'move' }), null); });
