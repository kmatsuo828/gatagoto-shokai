// 最終年の表彰式。幕あけ → 各賞の発表 → 資産くらべ → 順位発表 → 優勝パレード（どこでもタップで次へ）
import { SEAT_COLORS } from './data.js';
import { face, token } from './art.js';
import { yen } from './engine.js';
import { se, bgm } from './audio.js';
import { $, yenW, esc, opt, burst } from './ui.js';

const CROWN = '<svg viewBox="0 0 100 62"><path d="M8 54 4 14l24 18L50 4l22 28 24-18-4 40z" fill="#ffcf3a" stroke="#2f2138" stroke-width="5" stroke-linejoin="round"/><path d="M10 54h80" stroke="#2f2138" stroke-width="7" stroke-linecap="round"/><circle cx="50" cy="38" r="6" fill="#e5352b"/><circle cx="27" cy="42" r="4.5" fill="#26a9c0"/><circle cx="73" cy="42" r="4.5" fill="#26a9c0"/></svg>';

const CUP = '<svg viewBox="0 0 120 120"><path d="M30 26H8q0 34 32 38M90 26h22q0 34-32 38" fill="none" stroke="#2f2138" stroke-width="15" stroke-linecap="round"/><path d="M30 26H8q0 34 32 38M90 26h22q0 34-32 38" fill="none" stroke="#ffcf3a" stroke-width="6" stroke-linecap="round"/><path d="M28 12h64q2 58-24 66v14h12q6 0 6 6v12H34V98q0-6 6-6h12V78Q26 70 28 12z" fill="#ffcf3a" stroke="#2f2138" stroke-width="5" stroke-linejoin="round"/><path d="M40 22q0 30 10 42" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round"/><path d="m60 28 5 10 11 1-8 8 2 11-10-5-10 5 2-11-8-8 11-1z" fill="#e5352b"/></svg>';

export async function finale(r, s, on) {
  const speed = Math.min(1.4, opt.speed), P = s.players, C = i => SEAT_COLORS[i], F = (i, m = 'n') => face(P[i].ch, i, m), N = i => esc(P[i].name);
  const w = document.createElement('div'); w.className = 'fin'; w.style.setProperty('--sp', 1 / speed);
  w.innerHTML = '<div class="rays"></div><div class="rain"></div><div class="stagebox"></div><div class="cur l"></div><div class="cur r"></div><p class="tapn">タップで次へ</p><button class="skipall">結果へとばす</button>';
  $('#layer').append(w);
  const box = $('.stagebox', w), rain = $('.rain', w); let skip = false, next = null;
  const live = () => on() && w.isConnected && !skip;
  $('.skipall', w).addEventListener('click', e => { e.stopPropagation(); skip = true; next?.(); });
  w.addEventListener('pointerdown', e => { if (!e.target.closest('.skipall')) next?.(); });
  const wait = t => new Promise(res => { if (!live()) return res(); const to = setTimeout(res, t / speed); next = () => { clearTimeout(to); res(); }; }); // タップで早送り
  const beat = t => new Promise(res => setTimeout(res, live() ? t / speed : 0)); // 短い間（早送りしない）
  const show = (html, cls = '') => { box.className = 'stagebox ' + cls; box.innerHTML = html; box.getBoundingClientRect(); };
  const drop = (n, coin) => { rain.innerHTML = !opt.fx ? '' : Array.from({ length: n }, (_, k) => `<i class="${coin ? 'coin' : ''}" style="left:${(k * 61.8) % 100}%;--c:${['#ffcf3a', '#e5352b', '#26a9c0', '#ff9fc4', '#9ae66e', '#fff'][k % 6]};animation-delay:${-(k * .37) % 3.4}s;animation-duration:${2.4 + k % 5 * .35}s"></i>`).join(''); };

  // 1. 幕あけ
  bgm(null); se('whistle'); show(`<div class="f-open"><small>${s.cfg.years}年間の旅、おつかれさま！</small><h1>がたごと<br>大表彰式</h1><div class="f-row">${P.map(p => `<span>${F(p.i, 'happy')}</span>`).join('')}</div></div>`);
  await beat(250); w.classList.add('open'); await beat(500);
  if (live()) { se('fanfare'); se('cheer'); burst(4, 'conf'); } await wait(3000);

  // 2. 各賞。だれが取るか、光が行ったり来たりして止まる
  for (const a of r.awards) {
    if (!live()) break; if (!a.who.length) continue;
    show(`<div class="f-aw"><div class="cup">${CUP}</div><small>${a.why}</small><h1>${a.name}</h1><div class="f-row pick">${P.map(p => `<span data-i="${p.i}" style="--c:${C(p.i)}">${F(p.i)}<b>${N(p.i)}</b></span>`).join('')}</div><p class="pz">賞金<b>${yenW(a.v)}</b></p></div>`);
    const el = [...box.querySelectorAll('.pick span')]; se('drum', 1.9 / speed);
    let go = true; const end = wait(1900).then(() => { go = false; });
    for (let k = 0; go && live(); k++) { el.forEach((e, j) => e.classList.toggle('lit', j === k % el.length)); await beat(90 + k * 6); } await end;
    if (!live()) break;
    el.forEach((e, j) => { const hit = a.who.includes(j); e.classList.toggle('lit', hit); e.classList.toggle('win', hit); e.classList.toggle('dim', !hit); if (hit) e.querySelector('svg').outerHTML = F(j, 'happy'); });
    box.firstElementChild.classList.add('done'); se('cymbal'); se('bigcoin'); se('cheer'); burst(4, 'big'); drop(26, true); await wait(2500); rain.innerHTML = '';
  }

  // 3. 資産くらべ。棒が同時にのび、最後に賞金がのる
  const max = Math.max(1, ...r.total), rank = r.rank;
  if (live()) {
    show(`<div class="f-race"><h2>いちばんのお金持ち会社は…？</h2><div class="cols">${P.map(p => `<div class="col" data-i="${p.i}" style="--c:${C(p.i)}"><em></em><div class="who">${F(p.i)}</div><div class="pole"><i></i></div><b>0円</b><small>${N(p.i)}</small></div>`).join('')}</div></div>`);
    const cols = [...box.querySelectorAll('.col')], put = v => cols.forEach((c, i) => { $('.pole', c).style.height = Math.max(2, v[i] / max * 100) + '%'; $('b', c).innerHTML = yen(Math.round(v[i])).replace(/[兆億](?!円)/, '$&<wbr>'); });
    const run = async (from, to, t, together) => { // together=全員が同じ金額までいっしょにのび、少ない会社から止まる
      let go = true, tick = 0; const end = wait(t).then(() => { go = false; }), t0 = performance.now(), top = Math.max(...to);
      while (go && live()) { const k = Math.min(1, (performance.now() - t0) * speed / t), e = 1 - (1 - k) ** 2; put(to.map((v, i) => together ? Math.min(v, top * e) : from[i] + (v - from[i]) * e)); if (++tick % 5 === 0) se('tick'); await new Promise(res => setTimeout(res, 16)); }
      await end; if (w.isConnected) put(to);
    };
    put(P.map(() => 0)); await wait(700); se('drum', 4.2 / speed); await run(null, r.base, 4200, true); if (live()) se('cymbal'); await wait(700);
    if (live() && r.total.some((v, i) => v > r.base[i])) { $('h2', box).textContent = '賞金をくわえると…！'; se('drum', 1.8 / speed); cols.forEach((c, i) => { const v = r.total[i] - r.base[i]; if (v) { $('em', c).innerHTML = '＋' + yen(v).replace(/[兆億](?!円)/, '$&<wbr>'); c.classList.add('plus'); } }); await run(r.base, r.total, 1800); if (live()) se('cymbal'); await wait(700); }
    // 4. 下から順に発表
    if (live()) $('h2', box).textContent = '順位発表！';
    for (let k = rank.length - 1; k > 0 && live(); k--) { if (k === 1) { $('h2', box).textContent = '優勝は…！？'; se('drum', 1.8 / speed); await wait(1800); if (!live()) break; } const c = cols[rank[k]]; $('em', c).textContent = k + 1 + '位'; c.classList.remove('plus'); c.classList.add('out'); se('stamp'); if (k > 1) await wait(900); }
    if (live()) { const c = cols[rank[0]]; $('em', c).innerHTML = CROWN; c.classList.remove('plus'); c.classList.add('top'); se('cymbal'); await wait(1000); }
  }

  // 5. 優勝パレード
  if (live()) {
    const z = rank[0], order = [...r.rank].sort((a, b) => r.base[b] - r.base[a]), was = order.indexOf(z), gap = r.total[z] - r.total[rank[1]];
    const word = was > 0 ? `決算${was + 1}位から、賞金で大逆転！` : gap < r.total[z] * .08 ? `わずか${yen(gap)}の差！ 大接戦をせいした！` : gap > r.total[z] * .5 ? 'ぶっちぎりの大勝利！' : '堂々の優勝！';
    w.classList.add('gold'); show(`<div class="f-win"><p class="word">${word}</p><div class="hero">${CROWN}${F(z, 'happy')}</div><small>日本一のお金持ち会社</small><h1>${N(z)}商会<br>優勝！！</h1><p class="sum">${yenW(r.total[z])}</p></div><div class="parade"><div>${rank.map(i => token(P[i].ch, i)).reverse().join('')}</div></div>`);
    bgm('win'); se('fanfare'); se('cheer'); drop(46); burst(9, 'big'); const t = setInterval(() => { if (!live()) return clearInterval(t); burst(3, 'big'); if (Math.random() < .5) se('cheer'); }, 1500);
    await beat(900); await wait(8600); clearInterval(t);
  }
  if (on()) bgm('win'); w.classList.add('bye'); setTimeout(() => w.remove(), 260);
}
