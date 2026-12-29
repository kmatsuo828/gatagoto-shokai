// できごとに合う曲をえらぶ。base＝ふだん流れる曲、cueOf＝できごとの間だけ流れる曲（曲の中身は music.js）
import { TOWNS, OVERSEAS } from './data.js';
import { ecoOf } from './events.js';
import { seasonOf } from './engine.js';

const ECO_SONG = { fest: 'town', calm: 'yu' };
const OKINAWA = ['那覇', '宮古島', '石垣島', '与那国島', '南大東島'];
// 自分の番で海外にいればその国の曲、景気がつづく間は景気の曲、ほかは季節の曲
export function base(s, mine) {
  const land = mine && s.players[s.pi]?.land, ec = ecoOf(s);
  if (OVERSEAS.includes(land)) return land;
  return ec ? ECO_SONG[s.eco.k] || (ec.tone === 'bad' ? 'slump' : 'boom') : 's' + seasonOf(s.month);
}
export function cueOf(e, foe) {
  const bad = e.tone === 'bad';
  switch (e.t) {
    case 'sudden': return bad ? 'oops' : 'luck';
    case 'local': {
      if (bad) return 'oops';
      const t = TOWNS[e.town]; if (OVERSEAS.includes(e.land || t.region)) return e.land || t.region;
      return e.fx === '温' ? 'yu' : OKINAWA.includes(t.name) ? 'ryukyu' : 'town';
    }
    case 'ticket': return foe ? 'foe' : 'tic';
    case 'arrive': return 'fest';
    case 'mono': case 'stampBonus': return 'luck';
    case 'typhoonOn': return 'oops';
  }
  return null;
}
