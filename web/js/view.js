// 地図をえがく（canvas）。指で動かす・つまんで拡大・駅をタップ
import { TOWNS, SEAT_COLORS } from './data.js';
import { NODES, EDGES, LANDS, WORLD } from './geo.js';
import { face, token, typhoon, mark, nodeIcon, DECO, FEST, sprite } from './art.js';
import { townOwner, seasonOf } from './engine.js';

const FONT = '"Hiragino Maru Gothic ProN","BIZ UDPGothic","Noto Sans CJK JP","Noto Sans JP",sans-serif';
const INK = '#2f2138';
const SEA = [['#35b3c4', '#58c8d2'], ['#1b9fc4', '#3fbad6'], ['#2f93ad', '#55adbd'], ['#5a94b4', '#7fb1c9']];
const LAND = [['#a9d67a', '#6fa854'], ['#79c25c', '#4b9145'], ['#dcb25c', '#a97c3a'], ['#eef3f5', '#a9bcc8']];
const FAR = [['#c3d5b0', '#94aa87'], ['#b3cfa4', '#86a57e'], ['#d3c7a2', '#a69a78'], ['#dfe6ea', '#aebcc6']];

function smooth(pts) {
  const p = new Path2D(), n = pts.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  let m = mid(pts[n - 1], pts[0]); p.moveTo(...m);
  for (let i = 0; i < n; i++) { m = mid(pts[i], pts[(i + 1) % n]); p.quadraticCurveTo(...pts[i], ...m); }
  p.closePath(); return p;
}
const inside = (pts, x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[i], [d, e] = pts[j]; if (b > y !== e > y && x < (d - a) * (y - b) / (e - b) + a) c = !c; } return c; };
const segDist = (x, y, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - a.x - dx * t, y - a.y - dy * t); };
const ease = t => t < .5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;

export class MapView {
  constructor(cv) {
    this.cv = cv; this.g = cv.getContext('2d'); this.on = false; this.s = null;
    this.cam = { x: 3000, y: 3000, z: .7 }; this.goal = { x: 3000, y: 3000, z: .7 }; this.free = false;
    this.inset = { t: 110, b: 190, l: 0, r: 0 }; this.tok = []; this.ty = { x: 0, y: 0, show: false }; this.hi = null; this.sel = -1; this.season = 0; this.parts = []; this.anims = new Set(); this.onTap = null; this.fest = -1; this.shake = 0;
    this.lands = LANDS.map(l => ({ ...l, path: smooth(l.pts) }));
    this.makeDeco(); this.sp = {}; this.input(); this.resize();
    addEventListener('resize', () => this.resize()); this.t0 = performance.now(); this.last = 0;
    requestAnimationFrame(t => this.loop(t));
  }
  spr(k, make, w, h = w) {
    let c = this.sp[k]; if (c) return c;
    c = this.sp[k] = document.createElement('canvas'); c.width = w; c.height = h;
    const im = sprite(make(), w, h); im.onload = () => c.getContext('2d').drawImage(im, 0, 0, w, h); return c;
  }
  makeDeco() {
    let sd = 77; const r = () => { sd = (sd + 0x6D2B79F5) | 0; let t = Math.imul(sd ^ (sd >>> 15), sd | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    this.deco = [];
    for (const l of LANDS) {
      if (l.group === 'far' || l.id === 'dot') continue;
      const [a, b, c, d] = l.box, tries = Math.min(1600, (c - a) * (d - b) / 900);
      for (let k = 0; k < tries; k++) {
        const x = a + r() * (c - a), y = b + r() * (d - b); if (!inside(l.pts, x, y) || !inside(l.pts, x, y + 16)) continue;
        if (NODES.some(n => Math.hypot(n.x - x, n.y - y) < 62) || this.deco.some(q => Math.abs(q.x - x) < 34 && Math.abs(q.y - y) < 26) || EDGES.some(e => !e.sea && segDist(x, y, NODES[e.a], NODES[e.b]) < 30)) continue;
        const v = r(); this.deco.push({ x, y, k: v < .34 ? 'peak' : v < .66 ? 'pine' : 'tree', s: 34 + r() * 16 + (v < .34 ? 12 : 0), abroad: l.group !== 'japan' });
      }
    }
    this.deco.sort((p, q) => p.y - q.y);
  }
  resize() {
    const d = Math.min(2.5, devicePixelRatio || 1); this.w = innerWidth; this.h = innerHeight; this.dpr = d;
    this.cv.width = this.w * d; this.cv.height = this.h * d; this.base = Math.max(.62, Math.min(1.2, Math.min(this.w, this.h) / 540)); if (!this.free) this.goal.z = this.base;
  }
  get cx() { return this.inset.l + (this.w - this.inset.l - this.inset.r) / 2; }
  get cy() { return this.inset.t + (this.h - this.inset.t - this.inset.b) / 2; }
  toWorld(px, py) { return [(px - this.cx) / this.cam.z + this.cam.x, (py - this.cy) / this.cam.z + this.cam.y]; }
  toScreen(x, y) { return [(x - this.cam.x) * this.cam.z + this.cx, (y - this.cam.y) * this.cam.z + this.cy]; }

  // ---- 状態の反映 ----
  sync(s) {
    this.s = s; this.season = seasonOf(s.month); this.fest = s.fest;
    this.tok = s.players.map((p, i) => { const n = NODES[p.pos], o = this.tok[i]; return { x: n.x, y: n.y, hop: 0, sc: 1, flip: o?.flip || 1, sea: this.isSea(p.pos) }; });
    this.syncTy(s);
  }
  syncTy(s) { this.ty.show = s.cfg.typhoon && s.ty.pos >= 0; if (this.ty.show) { const n = NODES[s.ty.pos]; this.ty.x = n.x; this.ty.y = n.y; } }
  isSea(i) { return !!NODES[i].sea; }
  look(x, y, z = this.base, snap = false) { this.free = false; Object.assign(this.goal, { x, y, z }); if (snap) Object.assign(this.cam, this.goal); }
  lookNode(i, z, snap) { this.look(NODES[i].x, NODES[i].y, z, snap); }
  overview(world) { // 地図ぜんたい
    const ns = NODES.filter(n => world || !n.abroad), xs = ns.map(n => n.x), ys = ns.map(n => n.y), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...ys), d = Math.max(...ys);
    this.look((a + b) / 2, (c + d) / 2, Math.min((this.w - this.inset.l - this.inset.r) / (b - a + 200), (this.h - this.inset.t - this.inset.b) / (d - c + 200)));
  }
  frame(nodes) { // 指定の駅がぜんぶ入るように
    const xs = nodes.map(i => NODES[i].x), ys = nodes.map(i => NODES[i].y), a = Math.min(...xs), b = Math.max(...xs), c = Math.min(...ys), d = Math.max(...ys);
    this.look((a + b) / 2, (c + d) / 2, Math.min(this.base, (this.w - this.inset.l - this.inset.r) / (b - a + 190), (this.h - this.inset.t - this.inset.b) / (d - c + 210)));
  }
  anim(ms, f) { return new Promise(r => { const a = { t: performance.now(), ms: Math.max(1, ms), f, r }; this.anims.add(a); }); }
  async moveAlong(i, path, ms, onStep, withTy) {
    const T = this.tok[i];
    for (let k = 1; k < path.length; k++) {
      const a = NODES[path[k - 1]], b = NODES[path[k]]; T.sea = !!(b.sea || a.sea) && !(a.type === 'town' && !b.sea); onStep?.(T.sea);
      if (Math.abs(b.x - a.x) > 8) T.flip = b.x > a.x ? 1 : -1;
      await this.anim(ms, t => { const e = ease(t); T.x = a.x + (b.x - a.x) * e; T.y = a.y + (b.y - a.y) * e; T.hop = Math.abs(Math.sin(t * Math.PI * 2)) * 5; this.goal.x = T.x; this.goal.y = T.y; if (withTy) { this.ty.x = T.x; this.ty.y = T.y; } });
    }
    T.hop = 0; T.sea = this.isSea(path.at(-1));
  }
  async jump(i, to, ms) {
    const T = this.tok[i], a = { x: T.x, y: T.y }, b = NODES[to]; this.lookNode(to, this.base);
    await this.anim(ms, t => { const e = ease(t); T.x = a.x + (b.x - a.x) * e; T.y = a.y + (b.y - a.y) * e; T.hop = Math.sin(t * Math.PI) * 260; T.sc = 1 + Math.sin(t * Math.PI) * .5; }); T.hop = 0; T.sc = 1; T.sea = this.isSea(to);
  }
  async tyMove(path, ms) { for (let k = 1; k < path.length; k++) { const a = NODES[path[k - 1]], b = NODES[path[k]]; await this.anim(ms, t => { const e = ease(t); this.ty.x = a.x + (b.x - a.x) * e; this.ty.y = a.y + (b.y - a.y) * e; }); } }

  // ---- 指の操作 ----
  input() {
    const pts = new Map(); let moved = 0, pin = 0, start = null; const c = this.cv;
    c.addEventListener('pointerdown', e => { c.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.clientX, e.clientY]); moved = pts.size > 1 ? 99 : 0; pin = 0; start = [e.clientX, e.clientY]; });
    c.addEventListener('pointermove', e => {
      const o = pts.get(e.pointerId); if (!o) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; moved = Math.max(moved, Math.hypot(e.clientX - start[0], e.clientY - start[1])); pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (moved < 9) return; this.free = true; this.onFree?.();
      if (pts.size === 1) { this.cam.x -= dx / this.cam.z; this.cam.y -= dy / this.cam.z; }
      else { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; if (pin) this.zoomAt(mx, my, d / pin); this.cam.x -= dx / 2 / this.cam.z; this.cam.y -= dy / 2 / this.cam.z; pin = d; }
      this.clampCam();
    });
    const up = e => { if (!pts.delete(e.pointerId)) return; pin = 0; if (e.type === 'pointerup' && moved < 9 && !pts.size) this.tap(e.clientX, e.clientY); };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', e => { e.preventDefault(); this.free = true; this.onFree?.(); this.zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * .0014)); this.clampCam(); }, { passive: false });
  }
  zoomAt(px, py, k) { const [x, y] = this.toWorld(px, py); this.cam.z = Math.max(.07, Math.min(2, this.cam.z * k)); this.cam.x = x - (px - this.cx) / this.cam.z; this.cam.y = y - (py - this.cy) / this.cam.z; }
  clampCam() { this.cam.x = Math.max(0, Math.min(WORLD.w, this.cam.x)); this.cam.y = Math.max(0, Math.min(WORLD.h, this.cam.y)); Object.assign(this.goal, this.cam); }
  tap(px, py) {
    if (!this.s) return; const [x, y] = this.toWorld(px, py); let best = -1, bd = Math.max(46, 30 / this.cam.z);
    for (const n of NODES) { if (n.abroad && !this.s.cfg.world) continue; const h = this.hi?.has(n.i), d = Math.hypot(n.x - x, n.y - (n.town >= 0 ? 8 : 0) - y) - (h ? 26 : 0); if (d < bd && (!this.hi || h || n.town >= 0)) { bd = d; best = n.i; } }
    if (best >= 0) this.onTap?.(best);
  }

  // ---- 描画 ----
  loop(t) {
    requestAnimationFrame(t => this.loop(t));
    for (const a of [...this.anims]) { const k = Math.min(1, (performance.now() - a.t) / a.ms); a.f(k); if (k >= 1) { this.anims.delete(a); a.r(); } }
    if (!this.on || !this.s || document.hidden) return;
    const dt = t - this.last, still = !this.demo && !this.anims.size && !this.free && Math.abs(this.cam.x - this.goal.x) + Math.abs(this.cam.y - this.goal.y) < 1; if (still && dt < 31) return; this.last = t;
    if (!this.free) { const k = 1 - Math.exp(-Math.min(80, dt) / 130); for (const a of ['x', 'y']) this.cam[a] += (this.goal[a] - this.cam[a]) * k; this.cam.z *= (this.goal.z / this.cam.z) ** k; }
    this.draw(t / 1000, Math.min(80, dt) / 1000);
  }
  draw(t, dt) {
    const g = this.g, { z } = this.cam, se = this.season, W = this.s.cfg.world, d = this.dpr, lod = z < .32;
    g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = SEA[se][0]; g.fillRect(0, 0, this.w, this.h);
    if (this.shake > 0) { this.shake -= dt; g.translate(Math.sin(t * 70) * 5, Math.cos(t * 60) * 4); }
    g.translate(this.cx, this.cy); g.scale(z, z); g.translate(-this.cam.x, -this.cam.y);
    const [x0, y0] = this.toWorld(-60, -60), [x1, y1] = this.toWorld(this.w + 60, this.h + 60), vis = (x, y, m = 80) => x > x0 - m && x < x1 + m && y > y0 - m && y < y1 + m;
    // 波
    if (!lod) { g.strokeStyle = SEA[se][1]; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); for (let y = Math.floor(y0 / 120) * 120; y < y1; y += 120) for (let x = Math.floor(x0 / 210) * 210 + (y / 120 % 2) * 105; x < x1; x += 210) { const o = Math.sin(t * .9 + x * .01 + y * .02) * 10; g.moveTo(x + o, y); g.quadraticCurveTo(x + 13 + o, y - 10, x + 26 + o, y); g.quadraticCurveTo(x + 39 + o, y - 10, x + 52 + o, y); } g.stroke(); }
    const ls = this.lands.filter(l => l.box[0] < x1 + 60 && l.box[2] > x0 - 60 && l.box[1] < y1 + 60 && l.box[3] > y0 - 60);
    g.lineJoin = 'round'; g.strokeStyle = SEA[se][1]; g.lineWidth = 62; for (const l of ls) g.stroke(l.path); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 17; for (const l of ls) g.stroke(l.path);
    for (const l of ls) { const far = l.group === 'far' || (l.group !== 'japan' && !W), c = (far ? FAR : LAND)[se]; g.save(); g.translate(0, 9); g.fillStyle = c[1]; g.fill(l.path); g.restore(); g.fillStyle = c[0]; g.fill(l.path); }
    // 木や山
    if (!lod) for (const q of this.deco) if (vis(q.x, q.y) && (W || !q.abroad)) g.drawImage(this.spr(q.k + se, () => DECO[q.k][se], 96), q.x - q.s / 2, q.y - q.s * .8, q.s, q.s);
    // 線路と航路
    const rails = new Path2D(), seas = new Path2D();
    for (const e of EDGES) { if (e.abroad && !W) continue; const a = NODES[e.a], b = NODES[e.b]; if (Math.max(a.x, b.x) < x0 || Math.min(a.x, b.x) > x1 || Math.max(a.y, b.y) < y0 || Math.min(a.y, b.y) > y1) continue; const p = e.sea ? seas : rails; p.moveTo(a.x, a.y); p.lineTo(b.x, b.y); }
    const u = lod ? .35 / Math.max(z, .1) : 1; g.lineCap = 'butt'; g.strokeStyle = INK; g.lineWidth = 13 * u; g.stroke(rails); g.strokeStyle = '#fff'; g.lineWidth = 7.5 * u; g.setLineDash([15 * u, 13 * u]); g.stroke(rails); g.lineCap = 'round'; g.lineWidth = 6 * u; g.setLineDash([.1, 16 * u]); g.stroke(seas); g.setLineDash([]);
    if (lod) this.drawFar(g, z, vis, W); else this.drawNodes(g, t, vis, W);
    this.drawHi(g, t, z); this.drawTokens(g, t, z, lod); this.layPins(z);
    g.setTransform(d, 0, 0, d, 0, 0); this.drawMarks(g, z, n => [(n.x - this.cam.x) * z + this.cx, (n.y - this.cam.y) * z + this.cy]); this.drawArrow(g, t); this.drawPins(g, t); if (!lod) this.weather(g, dt, t);
  }
  drawFar(g, z, vis, W) {
    const k = 1 / z; for (const n of NODES) if (n.town >= 0 && (W || !n.abroad) && vis(n.x, n.y)) { const o = townOwner(this.s, n.town); g.beginPath(); g.arc(n.x, n.y, 4.5 * k, 0, 7); g.fillStyle = o >= 0 ? SEAT_COLORS[o] : '#fff'; g.fill(); g.lineWidth = 1.8 * k; g.strokeStyle = INK; g.stroke(); }
    if (z > .16) { g.font = `800 ${10 * k}px ${FONT}`; g.textAlign = 'center'; g.lineJoin = 'round'; for (const n of NODES) if (n.town >= 0 && (W || !n.abroad) && vis(n.x, n.y)) this.label(g, TOWNS[n.town].name, n.x, n.y + 15 * k, '#fff', INK, 3 * k); }
    this.festMark(g, k * .42);
  }
  label(g, s, x, y, fill, line, w) { g.lineWidth = w; g.strokeStyle = line; g.strokeText(s, x, y); g.fillStyle = fill; g.fillText(s, x, y); }
  drawNodes(g, t, vis, W) {
    const s = this.s; g.textAlign = 'center'; g.lineJoin = 'round';
    for (const n of NODES) if (n.town < 0 && (W || !n.abroad) && vis(n.x, n.y)) g.drawImage(this.spr('n' + n.type + !!n.sea, () => nodeIcon(n.type, n.sea), 120), n.x - 25, n.y - 24, 50, 50);
    for (const n of NODES) {
      if (n.town < 0 || (!W && n.abroad) || !vis(n.x, n.y, 120)) continue; const T = TOWNS[n.town], o = townOwner(s, n.town), c = o >= 0 ? SEAT_COLORS[o] : '#fff';
      g.fillStyle = 'rgba(42,28,51,.35)'; g.beginPath(); g.ellipse(n.x, n.y + 9, 41, 34, 0, 0, 7); g.fill();
      g.fillStyle = INK; g.beginPath(); g.ellipse(n.x, n.y + 2, 40, 33, 0, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.ellipse(n.x, n.y - 1, 36.5, 29.5, 0, 0, 7); g.fill(); if (o >= 0) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(n.x, n.y - 1, 28, 22, 0, 0, 7); g.fill(); }
      g.drawImage(this.spr('m' + T.mark, () => mark(T.mark), 144), n.x - 30, n.y - 42, 60, 60);
      g.font = `800 19px ${FONT}`; const w = g.measureText(T.name).width + 18; g.fillStyle = n.town === s.fest ? '#e5352b' : INK; g.beginPath(); g.roundRect(n.x - w / 2, n.y + 22, w, 25, 7); g.fill(); g.fillStyle = '#fff'; g.fillText(T.name, n.x, n.y + 41);
      const k = T.shops.length, sx = n.x - (k * 11 - 2) / 2; T.shops.forEach((i, j) => { const q = s.own[i]; g.fillStyle = INK; g.fillRect(sx + j * 11 - 1.5, n.y + 48.5, 12, 11); g.fillStyle = q >= 0 ? SEAT_COLORS[q] : '#f4efe6'; g.fillRect(sx + j * 11, n.y + 50, 9, 8); });
    }
    if (s.fest >= 0) this.festMark(g, 1, t);
  }
  festMark(g, k, t = 0) {
    if (this.fest < 0) return; const n = NODES[this.fest], b = Math.abs(Math.sin(t * 2.6)) * 9 * k, r = (t * .8) % 1;
    if (t) { g.globalAlpha = 1 - r; g.strokeStyle = '#ffe14a'; g.lineWidth = 7; g.beginPath(); g.ellipse(n.x, n.y, 44 + r * 60, 36 + r * 50, 0, 0, 7); g.stroke(); g.globalAlpha = 1; }
    g.drawImage(this.spr('fest', () => FEST, 240, 224), n.x - 46 * k, n.y - (k < 1 || t === 0 ? 86 : 122) * k - b, 92 * k, 86 * k);
  }
  drawHi(g, t, z) {
    if (!this.hi) return; const k = Math.max(1, .5 / z), p = 1 + Math.sin(t * 6) * .07;
    for (const [i, dist] of this.hi) {
      const n = NODES[i], sel = i === this.sel, r = (n.town >= 0 ? 46 : 32) * p * k; g.lineWidth = (sel ? 11 : 8) * k; g.strokeStyle = INK; g.beginPath(); g.arc(n.x, n.y, r, 0, 7); g.stroke(); g.lineWidth = (sel ? 7 : 4.5) * k; g.strokeStyle = sel ? '#fff' : '#ffe14a'; g.stroke();
      const y = n.y - (n.town >= 0 ? 58 : 40) * k, s = i === this.fest ? '到着！' : `あと${dist}`; g.font = `900 ${17 * k}px ${FONT}`; g.textAlign = 'center'; const w = g.measureText(s).width + 16 * k; g.fillStyle = INK; g.beginPath(); g.roundRect(n.x - w / 2, y - 19 * k, w, 25 * k, 12 * k); g.fill(); g.fillStyle = i === this.fest ? '#ff8f7a' : '#ffe14a'; g.fillText(s, n.x, y);
    }
  }
  drawTokens(g, t, z, lod) {
    const s = this.s, at = {}, k = lod ? .34 / z : 1; s.players.forEach((p, i) => { const T = this.tok[i], key = Math.round(T.x) + ',' + Math.round(T.y); (at[key] ||= []).push(i); });
    const order = Object.values(at).flatMap(a => a.sort((x, y) => (x === s.pi) - (y === s.pi)).map((i, j) => [i, j, a.length])).sort((a, b) => (a[0] === s.pi) - (b[0] === s.pi) || this.tok[a[0]].y - this.tok[b[0]].y);
    if (this.ty.show && s.ty.on < 0) this.drawTy(g, t, this.ty.x, this.ty.y - 34 * k, 78 * k);
    for (const [i, j, n] of order) {
      const p = s.players[i], T = this.tok[i], off = (j - (n - 1) / 2) * 44 * k, sz = 86 * k * T.sc * (i === s.pi ? 1.08 : 1), x = T.x + off, y = T.y - T.hop - 24 * k;
      g.fillStyle = 'rgba(42,28,51,.3)'; g.beginPath(); g.ellipse(x, T.y + 16 * k, 34 * k, 10 * k, 0, 0, 7); g.fill();
      g.save(); g.translate(x, y); g.scale(T.flip, 1); g.rotate(Math.sin(t * 3 + i) * .025); g.drawImage(this.spr(`t${p.ch}${i}${T.sea}`, () => token(p.ch, i, T.sea), 252, 236), -sz / 2, -sz * .5, sz, sz * .937); g.restore();
      if (s.ty.on === i) this.drawTy(g, t, x + 34 * k, y - 48 * k, 62 * k);
      if (i === s.pi && !lod) { const by = y - 62 - Math.abs(Math.sin(t * 4)) * 8 - (s.ty.on === i ? 14 : 0); g.fillStyle = INK; g.beginPath(); g.moveTo(x - 15, by - 13); g.lineTo(x + 15, by - 13); g.lineTo(x, by + 9); g.fill(); g.fillStyle = SEAT_COLORS[i]; g.beginPath(); g.moveTo(x - 9, by - 10); g.lineTo(x + 9, by - 10); g.lineTo(x, by + 3); g.fill(); }
    }
  }
  // 縮尺が小さいとき: 社長の顔と名前の目印。重なったら横や上へよけ、線で本当の場所を指す
  // まだスタンプのない町の印（赤い丸）。at は町の場所から画面の場所への変換
  drawMarks(g, z, at) {
    const m = this.marksOf?.(); if (!m) return; const r = Math.max(3.6, Math.min(9, 3 + z * 14));
    for (const i of m) { const [x, y0] = at(NODES[i]), y = z > .1 ? y0 - r - 3 : y0; /* 町の名前にかぶせない */ if (x < -12 || y < -12 || x > this.w + 12 || y > this.h + 12) continue; g.beginPath(); g.arc(x, y, r + 2.6, 0, 7); g.fillStyle = INK; g.fill(); g.beginPath(); g.arc(x, y, r + 1.4, 0, 7); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = '#e5352b'; g.fill(); }
  }
  layPins(z) {
    const s = this.s; if (!s || this.demo || z >= (this.hi ? .3 : .5)) return this.pins = [];
    const L = this.inset.l + 6, R = this.w - this.inset.r - 6, U = this.inset.t + 6, B = this.h - this.inset.b - 6;
    const a = s.players.map((p, i) => { const T = this.tok[i], [ax, ay] = this.toScreen(T.x, T.y), me = i === s.pi, r = me ? 25 : 19, f = me ? 12.5 : 11; this.g.font = `800 ${f}px ${FONT}`; const w = Math.max(r * 2, this.g.measureText(p.name).width + 12) + 5, h = r * 2 + 15; return { i, me, r, f, w, h, ax, ay, name: p.name, ch: p.ch }; }).filter(q => q.ax > -20 && q.ax < this.w + 20 && q.ay > -20 && q.ay < this.h + 20);
    // 近くの人どうしは1列にまとめて上（上がせまければ下）に並べる。左右の順は実際の場所と同じ
    const gs = [], no = this.avoid?.() || []; for (const q of a) { const near = gs.filter(l => l.some(o => Math.abs(o.ax - q.ax) < 52 && Math.abs(o.ay - q.ay) < 62)); gs.push([...near.flat(), q]); for (const l of near) gs.splice(gs.indexOf(l), 1); }
    for (const l of gs) { l.sort((p, q) => p.ax - q.ax || p.i - q.i); const W = l.reduce((n, q) => n + q.w, 0), h = Math.max(...l.map(q => q.h)), top = Math.min(...l.map(q => q.ay)); let x = Math.max(L, Math.min(R - W, l.reduce((n, q) => n + q.ax, 0) / l.length - W / 2)); const up = top - h - 14 >= U && !no.some(o => o.x - o.w / 2 < x + W && o.x + o.w / 2 > x && o.y - o.h / 2 < top - 14 && o.y + o.h / 2 > top - h - 14); for (const q of l) { q.x = x + q.w / 2; q.y = up ? top - q.h / 2 - 14 : Math.max(...l.map(q => q.ay)) + q.h / 2 + 14; x += q.w; } }
    const fix = [...a.map(q => ({ x: q.ax, y: q.ay, w: 16, h: 16 })), ...no];
    for (let n = 0; n < 40; n++) { let hit = false;
      for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) { const p = a[i], q = a[j], dx = q.x - p.x, dy = q.y - p.y, ox = (p.w + q.w) / 2 - Math.abs(dx), oy = (p.h + q.h) / 2 - Math.abs(dy); if (ox <= .5 || oy <= .5) continue; hit = true; if (ox < oy) { const v = (dx < 0 ? -1 : 1) * ox / 2; p.x -= v; q.x += v; } else { const v = (dy < 0 ? -1 : 1) * oy / 2; p.y -= v; q.y += v; } }
      for (const q of a) for (const o of fix) { const dx = q.x - o.x, dy = q.y - o.y, ox = (q.w + o.w) / 2 - Math.abs(dx), oy = (q.h + o.h) / 2 - Math.abs(dy); if (ox <= .5 || oy <= .5) continue; hit = true; if (ox < oy) q.x += (dx < 0 ? -1 : 1) * ox; else q.y += (dy < 0 ? -1 : 1) * oy; }
      for (const q of a) { q.x = Math.max(L + q.w / 2, Math.min(R - q.w / 2, q.x)); q.y = Math.max(U + q.h / 2, Math.min(B - q.h / 2, q.y)); } if (!hit) break; }
    return this.pins = a.sort((p, q) => p.me - q.me || p.y - q.y);
  }
  drawPins(g, t) {
    const a = this.pins || []; g.lineCap = 'round';
    for (const q of a) { const c = SEAT_COLORS[q.i]; for (const [w, k] of [[7, INK], [3.5, c]]) { g.strokeStyle = k; g.lineWidth = w; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(q.ax, q.ay); g.stroke(); } if (q.me) { const u = t * .9 % 1; g.globalAlpha = 1 - u; g.strokeStyle = '#fff'; g.lineWidth = 3; g.beginPath(); g.arc(q.ax, q.ay, 7 + u * 20, 0, 7); g.stroke(); g.globalAlpha = 1; } for (const [r, k] of [[8, INK], [6, '#fff'], [4, c]]) { g.fillStyle = k; g.beginPath(); g.arc(q.ax, q.ay, r, 0, 7); g.fill(); } }
    g.textAlign = 'center'; for (const q of a) { const c = SEAT_COLORS[q.i], y = q.y - 7 - (q.me ? Math.abs(Math.sin(t * 3)) * 3 : 0), r = q.r; for (const [k, v] of [[r + 1.5, INK], [r - .5, q.me ? '#ffe14a' : c], [r - 3.5, '#fff']]) { g.fillStyle = v; g.beginPath(); g.arc(q.x, y, k, 0, 7); g.fill(); } const z = r * 1.72; g.drawImage(this.spr(`f${q.ch}${q.i}`, () => face(q.ch, q.i), 144), q.x - z / 2, y - z / 2, z, z);
      g.font = `800 ${q.f}px ${FONT}`; const w = q.w - 5, h = q.f + 5, by = y + r - 4; g.fillStyle = INK; g.beginPath(); g.roundRect(q.x - w / 2 - 1.5, by - 1.5, w + 3, h + 3, 9); g.fill(); g.fillStyle = c; g.beginPath(); g.roundRect(q.x - w / 2, by, w, h, 8); g.fill(); g.fillStyle = '#fff'; g.fillText(q.name, q.x, by + q.f + .5); }
  }
  drawTy(g, t, x, y, sz) { const lv = this.s.ty.lv, k = sz * (1 + (lv - 1) * .22); g.save(); g.translate(x + Math.sin(t * 2.3) * 6, y + Math.sin(t * 3.1) * 5); g.rotate(Math.sin(t * 5) * .1); g.drawImage(this.spr('ty' + lv, () => typhoon(lv), 240, 244), -k / 2, -k / 2, k, k); g.restore(); }
  drawArrow(g, t) {
    if (this.fest < 0 || this.hideArrow) return; const n = NODES[this.fest], [x, y] = this.toScreen(n.x, n.y), m = 40, l = this.inset.l + m, r = this.w - this.inset.r - m, u = this.inset.t + m, b = this.h - this.inset.b - m;
    if (x > l - 20 && x < r + 20 && y > u - 20 && y < b + 20) return; const a = Math.atan2(y - this.cy, x - this.cx), c = Math.cos(a), s = Math.sin(a), k = Math.min(Math.abs(((c > 0 ? r : l) - this.cx) / (c || 1e-6)), Math.abs(((s > 0 ? b : u) - this.cy) / (s || 1e-6))), px = this.cx + c * k, py = this.cy + s * k, q = Math.sin(t * 5) * 3;
    g.save(); g.translate(px + c * q, py + s * q); g.fillStyle = INK; g.beginPath(); g.arc(0, 0, 27, 0, 7); g.fill(); g.rotate(a); g.beginPath(); g.moveTo(42, 0); g.lineTo(20, -17); g.lineTo(20, 17); g.fill(); g.fillStyle = '#e5352b'; g.beginPath(); g.moveTo(36, 0); g.lineTo(20, -11); g.lineTo(20, 11); g.fill(); g.rotate(-a); g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, 23, 0, 7); g.fill(); g.drawImage(this.spr('fest', () => FEST, 240, 224), -18, -18, 36, 34); g.restore();
  }
  weather(g, dt, t) {
    const se = this.season; if (se === 1) { this.parts.length = 0; return; } const N = Math.min(46, this.w * this.h / 14000);
    while (this.parts.length < N) this.parts.push({ x: Math.random() * this.w, y: Math.random() * this.h, v: 18 + Math.random() * 30, a: Math.random() * 7, s: 3 + Math.random() * 4 });
    g.fillStyle = ['#ffc4d6', '', '#e8762c', '#fff'][se]; for (const p of this.parts) { p.y += p.v * dt; p.x += Math.sin(t + p.a) * 14 * dt - 9 * dt; if (p.y > this.h) { p.y = -8; p.x = Math.random() * this.w; } if (p.x < -8) p.x = this.w; g.globalAlpha = .85; g.beginPath(); if (se === 3) g.arc(p.x, p.y, p.s * .7, 0, 7); else g.ellipse(p.x, p.y, p.s, p.s * .55, p.a + t, 0, 7); g.fill(); } g.globalAlpha = 1;
  }
}
