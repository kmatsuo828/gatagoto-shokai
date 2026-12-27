// 絵はすべてこのファイルの図形（SVG）で描いたオリジナル
import { CHARS, SEAT_COLORS, SPACE } from './data.js';

const O = '#3a2740';
const P = (d, f = 'none', x = '') => `<path d="${d}" fill="${f}" ${x}/>`;
const Ci = (x, y, r, f, z = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${z}/>`;
const El = (x, y, a, b, f, z = '') => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" ${z}/>`;
const R = (x, y, w, h, f, r = 0, z = '') => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}" ${z}/>`;
const L = `stroke="${O}" stroke-width="4" stroke-linejoin="round" stroke-linecap="round"`;
const l = `stroke="${O}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const NS = 'xmlns="http://www.w3.org/2000/svg"';
export const svg = (inner, w = 120, h = w, size = '') => `<svg ${NS} viewBox="0 0 ${w} ${h}" ${size}>${inner}</svg>`;

const cap = (c, dy = 0, s = 1) => `<g transform="translate(${60 - 60 * s} ${dy + 40 - 40 * s}) scale(${s})">` +
  P('M27 40Q30 9 60 9Q90 9 93 40Q60 27 27 40Z', c, L) + P('M27 40Q60 27 93 40L94 48Q60 35 26 48Z', '#fff', L) +
  P('M28 48Q60 35 92 48Q88 58 60 53Q32 58 28 48Z', '#4a3452', L) + Ci(60, 23, 6.5, '#ffc52e', l) + '</g>';
function eyes(m, y = 70, dx = 17, c = O) {
  const a = 60 - dx, b = 60 + dx;
  if (m === 'happy') return P(`M${a - 7} ${y + 3}Q${a} ${y - 8} ${a + 7} ${y + 3}M${b - 7} ${y + 3}Q${b} ${y - 8} ${b + 7} ${y + 3}`, 'none', `stroke="${c}" stroke-width="4.5" stroke-linecap="round"`);
  if (m === 'sad') return P(`M${a - 7} ${y - 3}Q${a} ${y + 7} ${a + 7} ${y - 3}M${b - 7} ${y - 3}Q${b} ${y + 7} ${b + 7} ${y - 3}`, 'none', `stroke="${c}" stroke-width="4.5" stroke-linecap="round"`) + P(`M${b + 5} ${y + 6}q6 9 0 12q-6-3 0-12`, '#6cc5ee');
  return El(a, y, 5.4, 7, c) + El(b, y, 5.4, 7, c) + Ci(a + 1.8, y - 2.6, 2, '#fff') + Ci(b + 1.8, y - 2.6, 2, '#fff');
}
const blush = (y = 82, dx = 28) => El(60 - dx, y, 7, 4.5, '#ff8f8f', 'opacity=".55"') + El(60 + dx, y, 7, 4.5, '#ff8f8f', 'opacity=".55"');
const mouth = (m, y) => m === 'sad' ? P(`M52 ${y + 6}Q60 ${y - 2} 68 ${y + 6}`, 'none', l) : m === 'happy' ? P(`M50 ${y}Q60 ${y + 15} 70 ${y}Z`, '#c8384a', l) : P(`M51 ${y}Q55.5 ${y + 6} 60 ${y}Q64.5 ${y + 6} 69 ${y}`, 'none', l);

const HEAD = {
  fox: (c, m) => P('M22 54L14 12L46 34Z', '#ea7a35', L) + P('M98 54L106 12L74 34Z', '#ea7a35', L) + P('M24 42L20 22L36 33Z', '#4a3452') + P('M96 42L100 22L84 33Z', '#4a3452') +
    P('M16 64Q20 34 60 34Q100 34 104 64Q98 92 60 110Q22 92 16 64Z', '#f08a3e', L) + P('M18 71Q36 66 46 82Q52 90 60 90Q68 90 74 82Q84 66 102 71Q94 94 60 107.5Q26 94 18 71Z', '#fff6e6') + eyes(m) + El(60, 87, 6, 4.5, O) + mouth(m, 93) + blush(84, 30) + cap(c),
  tanuki: (c, m) => Ci(26, 34, 14, '#8d6240', L) + Ci(94, 34, 14, '#8d6240', L) + Ci(26, 35, 7, '#4a3452') + Ci(94, 35, 7, '#4a3452') +
    P('M12 70Q12 34 60 34Q108 34 108 70Q106 108 60 108Q14 108 12 70Z', '#b98555', L) + P('M22 72Q28 56 48 62Q54 76 42 84Q26 88 22 72ZM98 72Q92 56 72 62Q66 76 78 84Q94 88 98 72Z', '#5a3d33') +
    El(60, 90, 21, 15, '#f6e3c5') + eyes(m, 72, 18, m === 'n' || !m ? '#1d1220' : '#fff') + El(60, 83, 7, 5, O) + mouth(m, 91) + cap(c),
  bear: (c, m) => Ci(24, 34, 15, '#6b4a3a', L) + Ci(96, 34, 15, '#6b4a3a', L) + Ci(24, 35, 7, '#d59a78') + Ci(96, 35, 7, '#d59a78') +
    P('M12 72Q10 34 60 34Q110 34 108 72Q108 110 60 110Q12 110 12 72Z', '#7f5a45', L) + El(60, 90, 24, 17, '#f0d6b8') + eyes(m, 69, 21) + El(60, 82, 8.5, 6, O) + mouth(m, 91) + blush(84, 36) + cap(c),
  rabbit: (c, m) => P('M34 44Q16 2 30 1Q46 2 48 40Z', '#fff', L) + P('M86 44Q104 2 90 1Q74 2 72 40Z', '#fff', L) + P('M35 36Q25 9 31 9Q39 10 42 36Z', '#ffb0c0') + P('M85 36Q95 9 89 9Q81 10 78 36Z', '#ffb0c0') +
    P('M14 72Q14 36 60 36Q106 36 106 72Q104 108 60 108Q16 108 14 72Z', '#fff', L) + eyes(m, 72, 20, '#7d2440') + P('M54 82Q60 78 66 82Q64 89 60 89Q56 89 54 82Z', '#ff8ba0', l) + mouth(m, 91) + blush(86, 33) + cap(c, 2, .92),
  frog: (c, m) => Ci(27, 38, 19, '#69bd5a', L) + Ci(93, 38, 19, '#69bd5a', L) + P('M10 74Q12 42 60 42Q108 42 110 74Q106 108 60 108Q14 108 10 74Z', '#69bd5a', L) + P('M18 84Q60 108 102 84Q96 106 60 106Q24 106 18 84Z', '#e9f3b8') +
    Ci(27, 37, 12, '#fff', l) + Ci(93, 37, 12, '#fff', l) + (m === 'happy' ? P('M19 39Q27 28 35 39M85 39Q93 28 101 39', 'none', L) : m === 'sad' ? P('M19 34Q27 43 35 34M85 34Q93 43 101 34', 'none', L) : Ci(29, 38, 6, O) + Ci(91, 38, 6, O) + Ci(31, 35, 2, '#fff') + Ci(93, 35, 2, '#fff')) +
    P(m === 'sad' ? 'M36 90Q60 76 84 90' : 'M28 78Q60 100 92 78', 'none', L) + Ci(54, 68, 1.8, O) + Ci(66, 68, 1.8, O) + blush(78, 40) + cap(c, 6, .62),
  cat: (c, m) => P('M18 56L16 12L48 34Z', '#fff', L) + P('M102 56L104 12L72 34Z', '#4a3d48', L) + P('M22 40L21 22L36 32Z', '#ffb0b8') + P('M98 40L99 22L84 32Z', '#ffb0b8') +
    P('M12 70Q12 34 60 34Q108 34 108 70Q106 108 60 108Q14 108 12 70Z', '#fff', L) + P('M66 35Q106 34 107 68Q92 76 80 62Q74 50 66 35Z', '#4a3d48') + P('M14 78Q24 74 32 84Q38 98 34 101Q18 94 14 78Z', '#eda14a') +
    El(43, 70, 5.4, 7, O) + (m === 'n' || !m ? El(77, 70, 7, 8.5, '#ffe27a') + El(77, 70, 4, 7, O) + Ci(45, 67.5, 2, '#fff') : '') + (m && m !== 'n' ? El(43, 70, 9, 10, '#fff') + El(77, 71, 10, 11, '#fff') + eyes(m) : '') +
    P('M55 81H65L60 87Z', '#ff8b95', l) + mouth(m, 89) + P('M8 78L26 81M8 90L26 89M112 78L94 81M112 90L94 89', 'none', l) + cap(c),
  crane: (c, m) => P('M36 74Q34 118 40 120H80Q86 118 84 74Z', '#3b3345', L) + P('M22 66Q22 32 60 32Q98 32 98 66Q98 96 60 96Q22 96 22 66Z', '#fff', L) + P('M34 44Q60 26 86 44Q80 56 60 54Q40 56 34 44Z', '#e23b3b') +
    eyes(m, 68, 22) + P('M50 74Q60 68 70 74Q68 92 60 112Q52 92 50 74Z', '#e8c35a', L) + P('M52 82Q60 86 68 82', 'none', l) + blush(80, 28) + cap(c, -3, .86),
  monkey: (c, m) => Ci(13, 68, 13, '#a8693c', L) + Ci(107, 68, 13, '#a8693c', L) + Ci(13, 68, 6, '#ffc9a0') + Ci(107, 68, 6, '#ffc9a0') + P('M16 70Q14 32 60 32Q106 32 104 70Q104 110 60 110Q16 110 16 70Z', '#b87443', L) +
    P('M26 70Q26 50 44 52Q54 53 60 60Q66 53 76 52Q94 50 94 70Q96 104 60 104Q24 104 26 70Z', '#ffd5ae') + eyes(m, 70, 16) + Ci(56.5, 82, 1.8, O) + Ci(63.5, 82, 1.8, O) + mouth(m, 90) + blush(84, 26) + cap(c),
};
export const face = (ch, seat = 0, mood = 'n') => svg(HEAD[CHARS[ch]?.id || 'fox'](SEAT_COLORS[seat] ?? '#e5352b', mood));

// 列車（海の上では船になる）
export function token(ch, seat, sea) {
  const c = SEAT_COLORS[seat], head = `<g transform="translate(26 0) scale(.62)">${HEAD[CHARS[ch].id](c, 'n')}</g>`;
  const body = sea
    ? P('M8 74H118L104 104Q100 110 92 110H32Q22 110 18 102Z', c, L) + P('M8 74H118L114 83H12Z', '#fff', L) + Ci(42, 95, 5, '#fff', l) + Ci(62, 95, 5, '#fff', l) + Ci(82, 95, 5, '#fff', l) + P('M2 112Q12 104 22 112T42 112T62 112T82 112T102 112T124 112', 'none', 'stroke="#fff" stroke-width="5" stroke-linecap="round"')
    : R(10, 68, 106, 36, c, 12, L) + R(10, 88, 106, 8, '#fff', 0) + R(18, 75, 16, 11, '#cdeefb', 3, l) + R(92, 75, 16, 11, '#cdeefb', 3, l) + P('M11 68Q62 60 115 68', 'none', L) + Ci(32, 106, 8.5, '#4a3452', L) + Ci(63, 106, 8.5, '#4a3452', L) + Ci(94, 106, 8.5, '#4a3452', L) + Ci(32, 106, 2.5, '#fff') + Ci(63, 106, 2.5, '#fff') + Ci(94, 106, 2.5, '#fff') + Ci(113, 92, 3.5, '#ffe27a', l);
  return svg(head + body, 126, 118);
}

// 台風小僧ビュー太
export function typhoon(lv, mood = 'n') {
  const A = ['', '#8fd3dd', '#6f8fd0', '#5a4a8c'][lv], B = ['', '#d9f3f4', '#b6c8f0', '#9a86d0'][lv];
  const body = P('M60 112Q50 104 56 96Q30 98 34 82Q10 80 14 58Q16 26 60 24Q104 26 106 58Q110 80 86 82Q90 98 64 96Q72 104 60 112Z', A, L) +
    P('M20 64Q40 78 84 70M38 86Q56 92 82 82M52 99Q62 101 70 96', 'none', `stroke="${B}" stroke-width="6" stroke-linecap="round"`) +
    P('M60 24Q48 8 66 4Q84 4 80 18Q76 26 68 20', 'none', `stroke="${O}" stroke-width="10" stroke-linecap="round"`) + P('M60 25Q48 8 66 4Q84 4 80 18Q76 26 68 20', 'none', `stroke="${A}" stroke-width="4.5" stroke-linecap="round"`);
  const band = P('M17 45Q60 30 103 45L104 54Q60 39 16 54Z', '#fff', l) + Ci(60, 43, 5, '#e5352b');
  const fc = mood === 'sleep' ? P('M36 62H50M70 62H84', 'none', L) + P('M54 74Q60 78 66 74', 'none', l)
    : lv === 3 ? P('M34 54L52 60M86 54L68 60', 'none', L) + Ci(45, 65, 5.5, '#ffe14a', l) + Ci(75, 65, 5.5, '#ffe14a', l) + P('M42 76Q60 70 78 76Q74 90 60 90Q46 90 42 76Z', '#8b1e3a', l) + P('M48 75L52 81L56 74M64 74L68 81L72 75', '#fff')
      : El(44, 62, 6, 8, O) + El(76, 62, 6, 8, O) + Ci(46, 59, 2.4, '#fff') + Ci(78, 59, 2.4, '#fff') + P('M48 73Q60 86 72 73Z', '#d4465a', l) + El(32, 72, 6, 4, '#ff9aa8', 'opacity=".7"') + El(88, 72, 6, 4, '#ff9aa8', 'opacity=".7"');
  const arms = P('M14 66Q0 62 4 50M106 66Q120 62 116 50', 'none', `stroke="${O}" stroke-width="10" stroke-linecap="round"`) + P('M14 66Q0 62 4 50M106 66Q120 62 116 50', 'none', `stroke="${A}" stroke-width="4" stroke-linecap="round"`);
  const bolt = lv === 3 ? P('M20 92L10 108H18L12 120L30 102H21L28 92Z', '#ffe14a', l) + P('M96 90L88 106H96L92 118L108 100H100L106 90Z', '#ffe14a', l) : '';
  return svg(arms + bolt + body + band + fc, 120, 122);
}

// 町の目印（48×48）
const q = `stroke="${O}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"`;
const hill = f => P('M2 40Q24 34 46 40V46H2Z', f);
const MARK = {
  tower: () => P('M24 3L29 20L35 44H29Q24 34 19 44H13L19 20Z', '#e8503a', q) + R(16, 20, 16, 5, '#fff', 1, q) + P('M18 33H30', '', q),
  castle: () => P('M8 44L12 34H36L40 44Z', '#a8a2ad', q) + R(14, 25, 20, 9, '#fff', 0, q) + P('M9 26Q24 19 39 26L34 18H14Z', '#4e6b8a', q) + R(18, 12, 12, 6, '#fff', 0, q) + P('M13 13Q24 6 35 13L28 5H20Z', '#4e6b8a', q) + R(22, 37, 5, 7, O),
  torii: () => R(11, 14, 5, 30, '#e5352b', 0, q) + R(32, 14, 5, 30, '#e5352b', 0, q) + P('M4 8Q24 13 44 8L42 15Q24 18 6 15Z', '#e5352b', q) + R(9, 21, 30, 4, '#e5352b', 0, q),
  temple: () => R(13, 32, 22, 12, '#f6ead2', 0, q) + P('M4 33Q24 26 44 33L36 22H12Z', '#6b5a68', q) + R(17, 16, 14, 6, '#f6ead2', 0, q) + P('M9 17Q24 10 39 17L30 7H18Z', '#6b5a68', q) + P('M24 7V2', '', q) + R(21, 36, 6, 8, '#c8593f', 0, q),
  palace: () => R(8, 31, 32, 12, '#d9644a', 0, q) + P('M2 31Q24 25 46 31L38 21H10Z', '#3e8a72', q) + R(14, 15, 20, 6, '#f2d277', 0, q) + P('M8 16Q24 9 40 16L31 7H17Z', '#3e8a72', q) + R(20, 34, 8, 9, O),
  mountain: () => P('M2 42L18 12L28 30L33 22L46 42Z', '#6f9f86', q) + P('M12 23L18 12L24 23L20 21L17 25Z', '#fff', q),
  fuji: () => P('M2 42Q16 34 20 10H28Q32 34 46 42Z', '#5b84c4', q) + P('M16.5 22L20 10H28L31.5 22L28 19L24 24L20 19Z', '#fff', q),
  volcano: () => P('M2 42Q16 34 18 18L24 22L30 18Q32 34 46 42Z', '#8a5d55', q) + P('M24 18Q16 10 23 3Q34 3 30 10Q36 14 24 18Z', '#d8cfd6', q) + P('M21 22L24 32L27 22L24 24Z', '#ff7a35'),
  windmill: () => P('M21 44L23 20H25L27 44Z', '#fff', q) + [0, 120, 240].map(a => P('M24 20Q21 10 24 2Q28 10 24 20Z', '#fff', q + ` transform="rotate(${a + 15} 24 20)"`)).join('') + Ci(24, 20, 2.5, '#e5352b', q),
  bear: () => Ci(12, 14, 6, '#7a5645', q) + Ci(36, 14, 6, '#7a5645', q) + Ci(24, 26, 17, '#7a5645', q) + El(24, 32, 8, 6, '#f0d6b8') + Ci(17, 24, 2, O) + Ci(31, 24, 2, O) + El(24, 29, 3, 2, O),
  ice: () => P('M3 34L12 24L20 30L28 18L38 28L46 34L38 42H10Z', '#dff4fb', q) + P('M12 24L15 36M28 18L27 36', '', `stroke="#8ec7de" stroke-width="2"`),
  crane: () => P('M16 44L20 30M24 44L24 30', '', q) + El(22, 26, 12, 7, '#fff', q) + P('M32 24Q38 14 30 7', 'none', `stroke="${O}" stroke-width="6" stroke-linecap="round"`) + P('M32 24Q38 14 30 7', 'none', `stroke="#fff" stroke-width="2.5"`) + P('M28 7L18 10L28 10Z', '#e8c35a', q) + Ci(30, 6, 3, '#e23b3b', q) + P('M10 26Q4 32 8 35L18 30Z', O),
  cow: () => P('M10 14L4 8M38 14L44 8', '', q) + R(9, 11, 30, 24, '#fff', 11, q) + P('M10 14Q20 10 20 22Q12 26 9 22Z', O) + Ci(18, 23, 2, '#fff') + Ci(31, 23, 2.2, O) + El(24, 34, 12, 7, '#ffbfc0', q) + Ci(20, 34, 1.6, O) + Ci(28, 34, 1.6, O),
  ship: () => P('M4 28H44L38 42H10Z', '#e5352b', q) + R(13, 18, 20, 10, '#fff', 1, q) + R(20, 8, 7, 10, '#ffc52e', 0, q) + Ci(17, 23, 1.8, '#4e8fc4') + Ci(24, 23, 1.8, '#4e8fc4') + P('M2 44Q8 40 14 44T26 44T38 44T48 44', 'none', 'stroke="#fff" stroke-width="3"'),
  apple: () => P('M24 14Q8 8 7 24Q8 42 19 43Q24 41 29 43Q40 42 41 24Q40 8 24 14Z', '#e23b3b', q) + P('M24 14Q24 8 27 5', 'none', q) + P('M26 9Q34 2 38 8Q32 13 26 9Z', '#5aa552', q) + El(15, 22, 2.5, 5, '#fff', 'opacity=".6"'),
  peach: () => P('M24 10Q6 14 8 28Q12 42 24 44Q36 42 40 28Q42 14 24 10Z', '#ffa3ae', q) + P('M24 10Q18 26 24 42', 'none', `stroke="#e06a80" stroke-width="2"`) + P('M24 12Q12 2 10 12Q16 16 24 12ZM24 12Q36 2 38 12Q32 16 24 12Z', '#6db45c', q),
  orange: () => Ci(24, 27, 17, '#ff9b2e', q) + P('M24 11Q32 2 40 8Q34 16 24 11Z', '#5aa552', q) + Ci(17, 24, 1.4, '#d97a14') + Ci(22, 34, 1.4, '#d97a14') + Ci(31, 30, 1.4, '#d97a14'),
  cherry: () => P('M15 30Q18 12 34 5Q32 18 33 28', 'none', q) + Ci(14, 34, 9, '#e02f4b', q) + Ci(33, 34, 9, '#e02f4b', q) + P('M34 5Q22 2 18 10Q28 14 34 5Z', '#5aa552', q) + Ci(11, 31, 2, '#fff') + Ci(30, 31, 2, '#fff'),
  plum: () => [0, 72, 144, 216, 288].map(a => Ci(24, 13, 8, '#ff9fb8', q + ` transform="rotate(${a} 24 24)"`)).join('') + Ci(24, 24, 5, '#ffe27a', q),
  rice: () => P('M24 46Q22 26 12 8M24 46Q26 26 36 8', 'none', `stroke="#a98a2c" stroke-width="2.5"`) + [[12, 8], [9, 15], [17, 15], [13, 22], [20, 23], [36, 8], [39, 15], [31, 15], [35, 22], [28, 23]].map(([x, y]) => El(x, y, 3.4, 5, '#f2c94a', q)).join(''),
  onsen: () => P('M4 30Q24 24 44 30Q42 44 24 44Q6 44 4 30Z', '#5fb6c9', q) + ['14', '24', '34'].map(x => P(`M${x} 26q-5-6 0-11q5-5 0-11`, 'none', `stroke="#e5352b" stroke-width="4" stroke-linecap="round"`)).join(''),
  clock: () => R(15, 10, 18, 34, '#7a5a48', 0, q) + P('M10 12L24 2L38 12Z', '#4e4a5e', q) + Ci(24, 20, 6, '#fff', q) + P('M24 16V20H27', 'none', q) + R(20, 32, 8, 12, O),
  lighthouse: () => P('M17 44L20 16H28L31 44Z', '#fff', q) + P('M18.5 32H29.5L30 38H18ZM19.6 21H28.4L28.8 26H19.2Z', '#e5352b') + R(18, 8, 12, 8, '#ffe27a', 0, q) + P('M16 8L24 2L32 8Z', '#e5352b', q),
  skyscraper: () => R(6, 20, 12, 24, '#7fb1d8', 0, q) + R(18, 5, 13, 39, '#4e7fb8', 0, q) + R(31, 16, 11, 28, '#9fc6e2', 0, q) + [10, 17, 24, 31].map(y => R(21, y, 3, 4, '#ffe27a') + R(26, y, 3, 4, '#ffe27a')).join('') + P('M9 25H15M9 31H15M9 37H15M34 22H39M34 28H39M34 34H39', '', `stroke="#fff" stroke-width="2"`),
  ferris: () => P('M24 22L14 45M24 22L34 45', '', q) + Ci(24, 21, 17, 'none', `stroke="${O}" stroke-width="3"`) + [0, 45, 90, 135, 180, 225, 270, 315].map((a, i) => `<g transform="rotate(${a} 24 21)">` + P('M24 21V4', '', `stroke="${O}" stroke-width="1.5"`) + Ci(24, 4, 3.6, ['#e5352b', '#ffc52e', '#2f9e57', '#2a86c8'][i % 4], q) + '</g>').join(''),
  dinosaur: () => P('M44 40Q36 30 34 24Q34 10 22 8Q8 6 6 15Q7 20 18 20Q20 24 14 30L18 32Q14 38 14 44H21L23 38H30L31 44H37V38Q40 40 44 40Z', '#69a96a', q) + Ci(16, 12, 2, O),
  house: () => R(12, 28, 24, 16, '#f2e2c4', 0, q) + P('M4 32L24 4L44 32L38 33L24 14L10 33Z', '#9a7448', q) + P('M24 14L36 31H12Z', '#c9a06a', q) + R(20, 34, 8, 10, '#6b4a3a', 0, q),
  deer: () => P('M16 12Q8 10 8 2M16 10L14 3M32 12Q40 10 40 2M32 10L34 3', 'none', `stroke="#7a5645" stroke-width="3" stroke-linecap="round"`) + P('M10 16L2 14Q4 22 12 22ZM38 16L46 14Q44 22 36 22Z', '#c98b52', q) + P('M12 18Q24 8 36 18Q36 32 28 42Q24 46 20 42Q12 32 12 18Z', '#c98b52', q) + Ci(18, 24, 2.2, O) + Ci(30, 24, 2.2, O) + El(24, 39, 4, 3, O),
  dune: () => P('M0 40Q12 18 22 28Q32 12 48 40V46H0Z', '#ecc777', q) + P('M22 28Q24 36 18 46', 'none', `stroke="#c79a45" stroke-width="2.5"`) + Ci(38, 9, 5, '#ff8a3a', q),
  dance: () => P('M8 22Q24 0 40 22Q24 16 8 22Z', '#f2d277', q) + Ci(24, 22, 7, '#ffd5ae', q) + P('M14 44L18 29H30L34 44Z', '#e8688a', q) + P('M18 31L6 22M30 31L42 22', '', `stroke="#e8688a" stroke-width="5" stroke-linecap="round"`),
  udon: () => P('M4 22H44Q43 42 24 43Q5 42 4 22Z', '#fff', q) + El(24, 22, 20, 7, '#f0cf8a', q) + P('M12 21q4-3 8 0t8 0t8 0M14 25q4-3 8 0t8 0', 'none', `stroke="#fff" stroke-width="3"`) + P('M7 31Q24 38 41 31', 'none', `stroke="#2a86c8" stroke-width="3"`) + P('M30 18L44 2M34 19L47 5', '', `stroke="#b5533c" stroke-width="2.5"`),
  whale: () => P('M4 28Q6 14 24 14Q38 14 40 26Q42 20 38 14Q44 16 45 11Q48 20 44 30Q38 42 22 42Q6 42 4 28Z', '#4e7fb8', q) + P('M6 32Q20 40 34 36Q26 42 18 41Q8 40 6 32Z', '#e4f1f8') + Ci(13, 27, 2, O) + P('M20 11Q18 4 12 5M22 11Q24 4 30 5', 'none', `stroke="#7cc9ea" stroke-width="3" stroke-linecap="round"`),
  church: () => R(12, 24, 24, 20, '#fff', 0, q) + P('M8 25L24 13L40 25Z', '#7d6aa8', q) + R(20, 10, 8, 14, '#fff', 0, q) + P('M18 11L24 4L30 11Z', '#7d6aa8', q) + P('M24 4V0M22 2H26', '', q) + P('M20 44V35Q24 30 28 35V44Z', '#c8593f', q) + Ci(24, 20, 2.2, '#ffc52e'),
  palm: () => P('M22 45Q20 30 25 16L29 17Q25 30 28 45Z', '#a87a4a', q) + P('M26 16Q14 6 4 16Q14 14 26 16ZM26 16Q38 6 47 17Q36 14 26 16ZM26 16Q14 14 10 28Q18 20 26 16ZM26 16Q38 16 40 28Q34 20 26 16ZM26 16Q22 4 30 1Q32 8 26 16Z', '#3fa35c', q),
  shisa: () => Ci(24, 24, 19, '#d9793a', q) + Ci(24, 25, 13, '#efa05a', q) + Ci(18, 21, 3.4, '#fff', q) + Ci(30, 21, 3.4, '#fff', q) + Ci(18, 21, 1.5, O) + Ci(30, 21, 1.5, O) + El(24, 26, 3.5, 2.5, O) + P('M15 30H33Q32 38 24 38Q16 38 15 30Z', '#b8323a', q) + P('M18 30V34M30 30V34', '', `stroke="#fff" stroke-width="3"`),
  seabird: () => P('M2 22Q12 8 24 22Q36 8 46 22Q36 18 26 30H22Q12 18 2 22Z', '#fff', q) + P('M22 29L24 36L26 29Z', '#f2b33a', q) + P('M4 42Q12 38 20 42T36 42T46 42', 'none', 'stroke="#fff" stroke-width="3"'),
  cat: () => P('M8 20L8 4L19 12H29L40 4L40 20Z', '#b98a55', q) + El(24, 25, 17, 15, '#b98a55', q) + P('M20 11V17M24 11V18M28 11V17', '', `stroke="#6b4a3a" stroke-width="2.5"`) + Ci(17, 24, 3, '#ffe27a', q) + Ci(31, 24, 3, '#ffe27a', q) + P('M22 30H26L24 32Z', '#e06a80', q) + P('M24 32Q20 36 17 34M24 32Q28 36 31 34', 'none', q),
  rocket: () => P('M18 34L10 42L12 28ZM30 34L38 42L36 28Z', '#e5352b', q) + P('M24 2Q35 14 32 36H16Q13 14 24 2Z', '#fff', q) + Ci(24, 18, 4, '#7cc9ea', q) + P('M19 36Q24 50 29 36Z', '#ffb02e', q),
  cedar: () => P('M20 45V26H28V45Z', '#8a5a3c', q) + P('M24 1L36 16H31L41 28H33L43 38H5L15 28H7L17 16H12Z', '#3a8a55', q),
  turtle: () => El(40, 26, 6, 5, '#86bf6a', q) + El(12, 38, 6, 4, '#86bf6a', q) + El(31, 38, 6, 4, '#86bf6a', q) + P('M5 33Q6 14 22 14Q37 14 37 33Q22 38 5 33Z', '#4f9a6a', q) + P('M13 20L21 17L29 21L27 30H15Z', '#8fcf8a', q) + Ci(42, 25, 1.4, O),
  horse: () => P('M12 45Q10 26 22 18L20 6L28 12Q40 14 44 26Q44 32 38 31Q32 26 30 28Q36 36 34 45Z', '#a8693c', q) + P('M20 6Q8 14 9 34L15 30Q14 20 24 14Z', '#4a3040', q) + Ci(31, 19, 2, O),
  sugarcane: () => [[12, 6], [22, 2], [32, 7]].map(([x, y]) => R(x, y, 6, 42 - y + 3, '#a9cf5a', 2, q) + P(`M${x} ${y + 12}h6M${x} ${y + 23}h6`, '', q)).join('') + P('M25 6Q36 -2 44 8Q34 6 27 10ZM15 9Q6 2 2 12Q10 9 14 13Z', '#5aa552', q),
  coffee: () => P('M8 18H34V32Q34 42 21 42Q8 42 8 32Z', '#fff', q) + P('M34 22Q44 20 43 28Q42 34 34 34', 'none', `stroke="${O}" stroke-width="3"`) + El(21, 19, 12, 3.5, '#7a4a30', q) + P('M16 12q-3-4 0-8M25 12q-3-4 0-8', 'none', `stroke="#b9a7a0" stroke-width="3" stroke-linecap="round"`),
  rainbow: () => ['#e5352b', '#ffc52e', '#2f9e57', '#2a86c8'].map((c, i) => P(`M${4 + i * 4} 38A${20 - i * 4} ${22 - i * 4} 0 0 1 ${44 - i * 4} 38`, 'none', `stroke="${c}" stroke-width="4.5"`)).join('') + El(8, 40, 8, 5, '#fff', q) + El(40, 40, 8, 5, '#fff', q),
};
export const mark = n => svg((MARK[n] || MARK.house)(), 48);

// 駅のしるし
const NODE_ICON = {
  gain: P('M24 38V20', '', 'stroke="#fff" stroke-width="4" stroke-linecap="round"') + [[24, 11], [16, 18], [32, 18], [16, 27], [32, 27]].map(([x, y], i) => El(x, y, 4, 6, '#fff', `transform="rotate(${[0, -30, 30, -30, 30][i]} ${x} ${y})"`)).join(''),
  loss: P('M28 6L12 27H22L18 43L36 20H26Z', '#ffe14a'),
  ticket: P('M8 15H40V21Q36 24 40 27V33H8V27Q12 24 8 21Z', '#fff') + P('M18 18V30', '', 'stroke="#d98f00" stroke-width="2.5" stroke-dasharray="3 3"') + P('M24 21H35M24 27H32', '', 'stroke="#d98f00" stroke-width="2.5"'),
  onsen: P('M9 28Q24 23 39 28Q37 38 24 38Q11 38 9 28Z', '#fff') + ['17', '24', '31'].map(x => P(`M${x} 24q-4-4 0-8q4-4 0-8`, 'none', `stroke="#fff" stroke-width="3.5" stroke-linecap="round"`)).join(''),
  event: `<text x="24" y="36" text-anchor="middle" font-size="33" font-weight="900" font-family="Arial Black,Arial,sans-serif" fill="#fff">?</text>`,
};
export const nodeIcon = (type, sea) => svg(Ci(24, 27, 20, '#2a1c33', 'opacity=".45"') + Ci(24, 23, 20, sea ? '#e6fbff' : '#fff') + Ci(24, 23, 16.5, SPACE[type].color) + `<g transform="translate(3.6 2.6) scale(.85)">${NODE_ICON[type]}</g>`, 48);

// 季節の木など（かざり）
export const DECO = {
  tree: [['#f7a8c0', '#ffd0dd'], ['#3f9a58', '#6fbd6a'], ['#e07b32', '#f2ad45'], ['#dfe9ee', '#ffffff']].map(([a, b]) => svg(R(21, 30, 6, 14, '#7a5645') + Ci(24, 20, 15, a) + Ci(19, 15, 8, b), 48)),
  pine: ['#4f9a68', '#2f7f50', '#4c8a50', '#c9dbe2'].map((a, i) => svg(R(21, 36, 6, 9, '#7a5645') + P('M24 2L36 20H30L40 37H8L18 20H12Z', a) + (i === 3 ? P('M24 2L31 13L24 11L17 13ZM30 20L35 29L26 25Z', '#fff') : ''), 48)),
  peak: ['#86b592', '#6ea47c', '#c08a5a', '#a9bccb'].map((a, i) => svg(P('M1 44L22 8L32 26L37 19L47 44Z', a) + P('M22 8L31 24L24 30L22 44H1Z', '#fff', 'opacity=".22"') + (i !== 1 ? P('M16 18L22 8L28 18L24 16L21 21Z', '#fff') : ''), 48)),
};

// 飾り屋台（お祭りの町）
export const FEST = svg(P('M10 40L60 8L110 40Z', '#e5352b', L) + P('M10 40L60 8L110 40L98 40L60 17L22 40Z', '#fff', 'opacity=".25"') + R(22, 40, 76, 12, '#ffc52e', 2, L) + R(28, 52, 8, 44, '#8a4a30', 0, L) + R(84, 52, 8, 44, '#8a4a30', 0, L) + R(18, 86, 84, 14, '#8a4a30', 4, L) +
  Ci(60, 70, 15, '#fff', L) + Ci(60, 70, 8, '#e5352b') + [[24, 60], [96, 60]].map(([x, y]) => El(x, y, 9, 12, '#ff5a3c', L) + P(`M${x - 8} ${y - 3}H${x + 8}M${x - 8} ${y + 4}H${x + 8}`, '', 'stroke="#ffd0a8" stroke-width="2"') + R(x - 4, y - 15, 8, 4, O) + R(x - 4, y + 11, 8, 4, O)).join('') + P('M4 104H116', '', `stroke="${O}" stroke-width="7" stroke-linecap="round"`), 120, 112);

export const COIN = svg(Ci(24, 24, 20, '#ffc52e', q) + Ci(24, 24, 14.5, '#ffdf7a', `stroke="#d99a10" stroke-width="2"`) + R(19, 19, 10, 10, '#d99a10', 1), 48);

// アプリのアイコン
export const appIcon = () => `<svg ${NS} viewBox="0 0 512 512">` + R(0, 0, 512, 512, '#19a3b0') + P('M0 330Q130 250 256 320T512 300V512H0Z', '#7cc36a') + P('M0 330Q130 250 256 320T512 300V322Q390 276 256 342T0 352Z', '#fff', 'opacity=".45"') + Ci(404, 104, 58, '#e5352b') +
  R(0, 440, 512, 16, '#4a3452') + [20, 90, 160, 230, 300, 370, 440].map(x => R(x, 456, 34, 20, '#8a5a3c', 3)).join('') +
  `<g transform="translate(46 44) scale(3.35)">${token(0, 0, false).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g></svg>`;

// SVG文字列 → 画像（canvas用）
export function sprite(s, w, h = w) {
  const im = new Image();
  im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s.replace('<svg ', `<svg width="${w}" height="${h}" `));
  return im;
}
