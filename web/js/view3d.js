// 3Dの地図。2D版（view.js）と同じ使い方ができる
import * as THREE from '../vendor/three.module.js';
import { MapView } from './view.js';
import { TOWNS, SHOPS, SEAT_COLORS, SPACE } from './data.js';
import { NODES, EDGES, LANDS, WORLD } from './geo.js';
import { townOwner, seasonOf } from './engine.js';
import { FEST } from './art.js';
import * as MD from './models.js';

const U = .1, LH = 2.4, FOV = 34, INK = '#2f2138', FONT = '"Hiragino Maru Gothic ProN","BIZ UDPGothic","Noto Sans CJK JP","Noto Sans JP",sans-serif';
const SEASON = [
  { deep: '#1f9fb8', shal: '#7fe0dc', land: '#a5d86c', side: '#c48a52', far: '#bccfa4', tree: '#ffa9c4', pine: '#4f9f62', peak: '#86b592', snow: 1, sun: '#fff3df', sky: '#bfeaf5', dirt: '#8bc255' },
  { deep: '#0f86bd', shal: '#5fdbe0', land: '#7ccb52', side: '#b57d48', far: '#a9c795', tree: '#3fa04e', pine: '#2c7f49', peak: '#5f9c70', snow: 0, sun: '#ffffff', sky: '#a9e2fa', dirt: '#62b142' },
  { deep: '#2a86a5', shal: '#86d0cb', land: '#e2b75a', side: '#a9713e', far: '#cdbf95', tree: '#e4682a', pine: '#5f8d47', peak: '#b9835a', snow: 1, sun: '#ffe2ba', sky: '#fbe0bd', dirt: '#cf9a42' },
  { deep: '#4a86ad', shal: '#a9d6e4', land: '#f3f7fa', side: '#9d8f94', far: '#dfe6ea', tree: '#ffffff', pine: '#a9c9c4', peak: '#a5b8c8', snow: 1, sun: '#f2f6ff', sky: '#dbe9f3', dirt: '#dbe6ee' },
];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const angD = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const inside = (pts, x, y) => { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [a, b] = pts[i], [d, e] = pts[j]; if (b > y !== e > y && x < (d - a) * (y - b) / (e - b) + a) c = !c; } return c; };

export class Map3D extends MapView {
  constructor(cv) { super(cv); }
  // MapView の初期化の途中で呼ばれる（かざりの配置に名所の場所が必要なため、先に決める）
  makeDeco() {
    this.site = TOWNS.map(t => { // 名所を置く向き: 線路とぶつからず、できれば奥（北）側
      const n = NODES[t.i], ed = n.next.map(m => Math.atan2(NODES[m].y - n.y, NODES[m].x - n.x)); let best = -1e9, ba = -1.57;
      for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, x = n.x + Math.cos(a) * 58, y = n.y + Math.sin(a) * 58, gap = Math.min(...ed.map(e => angD(a, e))); const near = Math.min(...NODES.map(q => q === n ? 999 : Math.hypot(q.x - x, q.y - y))); const v = Math.min(gap, 1) * 3 - Math.sin(a) * 1.1 + (LANDS.some(l => inside(l.pts, x, y)) ? 1.2 : 0) + Math.min(near, 80) / 40; if (v > best) { best = v; ba = a; } }
      return { x: n.x + Math.cos(ba) * 56, y: n.y + Math.sin(ba) * 56, a: ba };
    });
    super.makeDeco();
    this.deco = this.deco.filter(q => !this.site.some(s => Math.hypot(s.x - q.x, s.y - q.y) < 68));
    this.init3();
  }
  init3() {
    const old = this.cv, ov = this.ov = document.createElement('canvas'); ov.id = 'ov'; old.after(ov); ov.style.pointerEvents = 'none';
    const gl = document.createElement('canvas'); gl.id = 'map'; gl.setAttribute('aria-label', 'ゲームの地図（3D）'); old.replaceWith(gl); this.cv = gl; this.g = ov.getContext('2d');
    const R = this.R = new THREE.WebGLRenderer({ canvas: gl, antialias: true, powerPreference: 'high-performance' }); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
    const S = this.scene = new THREE.Scene(); S.fog = new THREE.Fog('#bfeaf5', 200, 900); this.camera = new THREE.PerspectiveCamera(FOV, 1, 2, 2500);
    this.yaw = 0; this.yawGoal = 0; this.pitch = .86; this.demo = null; this.q = 0; this.fixedQ = location.hash === '#hq';
    this.hemi = new THREE.HemisphereLight('#ffffff', '#b99f86', 1.75); this.sun = new THREE.DirectionalLight('#fff', 2.1); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .12; S.add(this.hemi, this.sun, this.sun.target);
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    this.makeSea(); this.makeLand(); this.makeDecoMesh(); this.makeRails(); this.makeStations(); this.makeTowns(); this.makeActors();
    gl.addEventListener('webglcontextlost', e => e.preventDefault());
  }
  mesh(g, m = this.mat, cast = true, recv = true) { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = recv; return o; }
  inst(g, m, list, cast = true, recv = true) { // list: {x,y,z,ry,s|sx,sy,sz,c}。区画ごとに分けて、見えている所だけ描く
    const G = new THREE.Group(), cell = new Map(), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
    for (const p of list) { const k = Math.floor(p.x / 110) + ',' + Math.floor(p.z / 110); cell.has(k) ? cell.get(k).push(p) : cell.set(k, [p]); }
    for (const a of cell.values()) { const o = new THREE.InstancedMesh(g, m, a.length); o.userData.list = a;
      a.forEach((p, i) => { M.compose(V(p.x, p.y, p.z), q.setFromEuler(e.set(p.rx || 0, p.ry || 0, p.rz || 0, 'YXZ')), V(p.sx ?? p.s ?? 1, p.sy ?? p.s ?? 1, p.sz ?? p.s ?? 1)); o.setMatrixAt(i, M); if (p.c) o.setColorAt(i, c.set(p.c)); });
      o.computeBoundingSphere(); o.castShadow = cast; o.receiveShadow = recv; G.add(o); }
    this.scene.add(G); return G;
  }
  makeSea() {
    const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, N, N); const m = 300; g.scale(N / (WORLD.w + m * 2), N / (WORLD.h + m * 2)); g.translate(m, m); g.lineJoin = 'round';
    for (let i = 0; i < 26; i++) { const v = Math.round((i + 1) / 26 * 255); g.strokeStyle = `rgb(${v},${v},${v})`; g.lineWidth = 270 - i * 10; for (const l of this.lands) g.stroke(l.path); } g.fillStyle = '#fff'; for (const l of this.lands) g.fill(l.path);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.NoColorSpace; this.seaU = { map: { value: tx }, t: { value: 0 }, deep: { value: new THREE.Color() }, shal: { value: new THREE.Color() }, fogC: { value: new THREE.Color() }, fogR: { value: new THREE.Vector2(200, 900) } };
    const mt = new THREE.ShaderMaterial({ uniforms: this.seaU, vertexShader: 'varying vec2 vU;varying vec3 vP;varying float vD;void main(){vP=position;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vec4 p=viewMatrix*w;vD=-p.z;gl_Position=projectionMatrix*p;}'.replace('varying vec2 vU;', ''), fragmentShader: `uniform sampler2D map;uniform float t;uniform vec3 deep,shal,fogC;uniform vec2 fogR;varying vec3 vP;varying float vD;
      void main(){vec2 u=vec2((vP.x/${U.toFixed(2)}+${m}.)/${(WORLD.w + m * 2).toFixed(1)},1.-(vP.z/${U.toFixed(2)}+${m}.)/${(WORLD.h + m * 2).toFixed(1)});float d=0.;if(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.)d=texture2D(map,u).r;vec2 p=vP.xz;
      float n=sin(p.x*.55+sin(p.y*.37+t*.6)*1.7)*sin(p.y*.62-t*.5+sin(p.x*.29)*1.3);float n2=sin(p.x*1.7-t*.9+n*2.)*sin(p.y*1.9+t*.7);
      vec3 c=mix(deep,shal,smoothstep(.05,.95,d)*.85);c+=vec3(.05)*n*smoothstep(330.,120.,vD);float near=smoothstep(180.,60.,vD);c=mix(c,vec3(1.),smoothstep(.8,1.,n2)*.3*near);
      float f=sin(d*30.-t*1.5+n*.9*smoothstep(330.,120.,vD));c=mix(c,vec3(1.),smoothstep(.72,.98,f)*smoothstep(.5,.92,d)*.75);c=mix(c,vec3(1.),smoothstep(.93,.99,d)*.8);
      c=mix(c,fogC,smoothstep(fogR.x,fogR.y,vD));gl_FragColor=vec4(c,1.);#include <colorspace_fragment>
      }`.replace('gl_FragColor=vec4(c,1.);#include', 'gl_FragColor=vec4(c,1.);\n#include') });
    const p = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), mt); p.position.set(WORLD.w * U / 2, 0, WORLD.h * U / 2); this.scene.add(p);
  }
  makeLand() {
    const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, N, N); let sd = 5; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 70; i++) { const x = r() * N, y = r() * N, a = 8 + r() * 26; g.fillStyle = i % 2 ? 'rgba(90,120,60,.09)' : 'rgba(255,255,255,.35)'; for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) { g.beginPath(); g.ellipse(x + ox, y + oy, a, a * .6, r(), 0, 7); g.fill(); } }
    const tx = new THREE.CanvasTexture(c); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.repeat.set(1 / 26, 1 / 26); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
    this.topM = new THREE.MeshLambertMaterial({ map: tx }); this.sideM = new THREE.MeshLambertMaterial(); this.farM = new THREE.MeshLambertMaterial({ map: tx }); this.farS = new THREE.MeshLambertMaterial({ color: '#b3a48f' }); this.landMs = [];
    for (const l of this.lands) {
      const P = l.pts, n = P.length, sh = new THREE.Shape(), mid = (a, b) => [(a[0] + b[0]) / 2 * U, (a[1] + b[1]) / 2 * U]; let m = mid(P[n - 1], P[0]); sh.moveTo(...m); for (let i = 0; i < n; i++) { m = mid(P[i], P[(i + 1) % n]); sh.quadraticCurveTo(P[i][0] * U, P[i][1] * U, ...m); }
      const ge = new THREE.ExtrudeGeometry(sh, { depth: LH - .5, curveSegments: 5, bevelEnabled: true, bevelSize: .45, bevelThickness: .4, bevelSegments: 2, bevelOffset: -.1 }); ge.rotateX(Math.PI / 2); ge.translate(0, LH - .4, 0);
      const o = this.mesh(ge, [this.topM, this.sideM], false); o.userData.g = l.group; this.scene.add(o); this.landMs.push(o);
    }
  }
  makeDecoMesh() {
    const D = MD.decoGeo, w = () => new THREE.MeshLambertMaterial({ vertexColors: true }), f = (k, y = 0) => this.deco.filter(q => q.k === k).map((q, i) => ({ x: q.x * U, y: LH + y, z: q.y * U, ry: q.x * 1.7 % 6.28, s: q.s / 42, c: ['#ffffff', '#ececec', '#f8f8f8'][i % 3], ab: q.abroad }));
    this.dm = { crown: w(), pine: w(), peak: w(), snow: w() }; const t = f('tree'), p = f('pine'), k = f('peak');
    this.decoMs = [this.inst(D.trunk(), this.mat, t), this.inst(D.crown(), this.dm.crown, t), this.inst(D.trunk(), this.mat, p), this.inst(D.pine(), this.dm.pine, p), this.inst(D.peak(), this.dm.peak, k), this.snowM = this.inst(D.snow(), this.dm.snow, k)];
  }
  ny(i) { return NODES[i].sea ? .55 : LH; }
  makeRails() {
    const M = c => new THREE.MeshLambertMaterial({ color: c }), box = new THREE.BoxGeometry(1, 1, 1), bed = [], rail = [], tie = [], buoy = [], pier = []; this.railG = { jp: [], ab: [] };
    const make = ab => { bed.length = rail.length = tie.length = buoy.length = pier.length = 0;
      for (const e of EDGES) {
        if (!!e.abroad !== ab) continue; const a = NODES[e.a], b = NODES[e.b], ax = a.x * U, az = a.y * U, bx = b.x * U, bz = b.y * U, ya = this.ny(e.a), yb = this.ny(e.b), L = Math.hypot(bx - ax, bz - az), ry = -Math.atan2(bz - az, bx - ax), mx = (ax + bx) / 2, mz = (az + bz) / 2, nx = -(bz - az) / L, nz = (bx - ax) / L;
        if (e.sea) { for (let s = 2.2; s < L - 2; s += 1.7) buoy.push({ x: ax + (bx - ax) * s / L, y: .22, z: az + (bz - az) * s / L, s: .3 }); continue; }
        bed.push({ x: mx, y: LH + .08, z: mz, ry, sx: L, sy: .16, sz: 2.3 }); for (const q of [-.62, .62]) rail.push({ x: mx + nx * q, y: LH + .36, z: mz + nz * q, ry, sx: L, sy: .16, sz: .17 });
        for (let s = .7; s < L; s += 1.05) tie.push({ x: ax + (bx - ax) * s / L, y: LH + .22, z: az + (bz - az) * s / L, ry, sx: .42, sy: .14, sz: 2 });
        for (let s = 1.5; s < L; s += 3) { const x = ax + (bx - ax) * s / L, z = az + (bz - az) * s / L; if (!LANDS.some(l => x / U > l.box[0] && x / U < l.box[2] && z / U > l.box[1] && z / U < l.box[3] && inside(l.pts, x / U, z / U))) pier.push({ x, y: LH / 2, z, ry, sx: .6, sy: LH, sz: 1.9 }); }
      }
      return [this.inst(box, this.bedM ||= M('#c9b08f'), bed, false), this.inst(box, this.tieM ||= M('#8a5a3c'), tie, false), this.inst(box, this.railM ||= M('#5b5563'), rail), this.inst(new THREE.SphereGeometry(1, 10, 8), this.buoyM ||= M('#ffffff'), buoy, false), this.inst(box, this.pierM ||= M('#e5352b'), pier)];
    };
    this.rails = { jp: make(false), ab: make(true) };
  }
  makeStations() {
    const cyl = new THREE.CylinderGeometry(2.3, 2.5, .55, 22), top = new THREE.CylinderGeometry(1.95, 1.95, .16, 22); this.st = { jp: [], ab: [] }; this.signs = [];
    for (const ab of [false, true]) for (const type of ['gain', 'loss', 'ticket', 'onsen', 'event']) {
      const ns = NODES.filter(n => n.town < 0 && n.type === type && !!n.abroad === ab), G = this.st[ab ? 'ab' : 'jp'], P = (y, o = {}) => ns.map(n => ({ x: n.x * U, y: this.ny(n.i) + y, z: n.y * U, ...o }));
      G.push(this.inst(cyl, this.whiteM ||= new THREE.MeshLambertMaterial({ color: '#fff' }), ns.map(n => ({ x: n.x * U, y: this.ny(n.i) + .3, z: n.y * U, c: n.sea ? '#ffe9a8' : '#ffffff' })))); G.push(this.inst(top, new THREE.MeshLambertMaterial({ color: SPACE[type].color }), P(.62), false));
      const sg = this.inst(MD.signGeo(type), this.mat, P(.75, { s: 1.12 })); G.push(sg); this.signs.push(sg);
    }
  }
  makeTowns() {
    this.towns = []; const disc = new THREE.CylinderGeometry(3.3, 3.6, .7, 28), ring = new THREE.CylinderGeometry(3, 3, .16, 28), in2 = new THREE.CylinderGeometry(2.25, 2.25, .2, 28), base = new THREE.CylinderGeometry(3.4, 3.7, .5, 24), slab = new THREE.BoxGeometry(1.7, .16, 1.5), wm = new THREE.MeshLambertMaterial({ color: '#fff' }), lot = new THREE.MeshLambertMaterial({ color: '#d9cdbb' }), plaza = this.plazaM = new THREE.MeshLambertMaterial({ color: '#efe3cd' });
    for (const t of TOWNS) {
      const n = NODES[t.i], G = new THREE.Group(), s = this.site[t.i], onLand = LANDS.some(l => inside(l.pts, s.x, s.y)); G.position.set(n.x * U, LH, n.y * U); const rm = new THREE.MeshLambertMaterial({ color: '#fff' }), d0 = this.mesh(disc, new THREE.MeshLambertMaterial({ color: '#4a3a55' })), r = this.mesh(ring, rm, false), i2 = this.mesh(in2, wm, false); d0.position.y = .3; r.position.y = .68; i2.position.y = .72; G.add(d0, r, i2);
      const sx = (s.x - n.x) * U, sz = (s.y - n.y) * U, bs = this.mesh(base, plaza); bs.position.set(sx, onLand ? .2 : .05, sz); G.add(bs); const mk = this.mesh(MD.markGeo(t.mark)); mk.position.set(sx, .45, sz); mk.scale.setScalar(1.12); G.add(mk);
      const hs = t.shops.map((x, j) => { const k = t.shops.length, a = s.a + (k === 1 ? 0 : (j / (k - 1) - .5) * 3.5), px = sx + Math.cos(a) * 4.7, pz = sz + Math.sin(a) * 4.7, g = new THREE.Group(); g.position.set(px, 0, pz); const lb = this.mesh(slab, lot, false); lb.position.y = .06; const bo = this.mesh(MD.houseGeo.body()), ro = this.mesh(MD.houseGeo.roof(), new THREE.MeshLambertMaterial({ color: '#fff' })); bo.visible = ro.visible = false; g.add(lb, bo, ro); G.add(g); return { x, lb, bo, ro, sc: 0, big: Math.min(1.35, .82 + Math.log10(SHOPS[x].price / 1000) * .2) }; });
      this.scene.add(G); this.towns.push({ G, rm, hs, mk, t });
    }
  }
  makeActors() {
    this.tk = []; this.fg = new THREE.Group(); const f = this.mesh(MD.festGeo()); f.scale.setScalar(1.05); this.fg.add(f); this.halo = new THREE.Mesh(new THREE.TorusGeometry(4, .22, 8, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe14a', transparent: true })); this.fg.add(this.halo); this.scene.add(this.fg);
    this.beam = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.4, 40, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#fff2a0', transparent: true, opacity: .16, side: THREE.DoubleSide, depthWrite: false })); this.beam.position.y = 20; this.fg.add(this.beam);
    this.tyG = new THREE.Group(); this.tyB = this.mesh(MD.tyBody(1)); this.tyS = this.mesh(MD.tySwirl(1)); this.tyG.add(this.tyB, this.tyS); this.scene.add(this.tyG); this.tyLv = 1;
    this.rings = [];
    const ring = new THREE.TorusGeometry(3, .32, 8, 32).rotateX(Math.PI / 2);
    const beam = new THREE.CylinderGeometry(2.6, 2.6, 7, 20, 1, true);
    this.addRing = () => {
      const m = new THREE.Mesh(ring, new THREE.MeshBasicMaterial({ color: '#ffe14a' }));
      const b = new THREE.Mesh(beam, new THREE.MeshBasicMaterial({ color: '#ffe14a', transparent: true, opacity: .22, side: THREE.DoubleSide, depthWrite: false }));
      b.position.y = 3.5; m.add(b); this.scene.add(m); this.rings.push(m);
    };
    this.puffs = Array.from({ length: 22 }, () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(.6, 1), new THREE.MeshLambertMaterial({ color: '#fff', transparent: true })); m.visible = false; this.scene.add(m); return { m, l: 0 }; }); this.puffT = 0;
    this.cur = this.mesh(new THREE.ConeGeometry(.8, 1.5, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: RED0 }), false, false); this.scene.add(this.cur);
    this.clouds = Array.from({ length: 9 }, (_, i) => { const g = new THREE.Group(), m = new THREE.MeshLambertMaterial({ color: '#fff', transparent: true, opacity: .93 }); for (const [x, y, z, r] of [[0, 0, 0, 5], [5, -.8, .8, 3.8], [-5, -.7, 0, 3.6], [1.5, 1.8, -1.6, 3.8]]) { const q = new THREE.Mesh(new THREE.IcosahedronGeometry(r, 1), m); q.scale.y = .62; q.position.set(x, y, z); g.add(q); } g.userData = { x: (i * 97) % 660, z: (i * 173 + 60) % 640, v: 1.4 + i % 3 }; this.scene.add(g); return g; });
  }
  resize() {
    super.resize(); if (!this.R) return; this.setQ(); this.ov.width = this.w * this.dpr; this.ov.height = this.h * this.dpr; this.camera.aspect = this.w / this.h; this.camera.updateProjectionMatrix();
  }
  setSeason(i) {
    if (this.seaNow === i) return; this.seaNow = i; const s = SEASON[i]; this.topM.color.set(s.land); this.sideM.color.set(s.side); this.farM.color.set(s.far); this.dm.crown.color.set(s.tree); this.dm.pine.color.set(s.pine); this.dm.peak.color.set(s.peak); this.snowM.visible = !!s.snow; this.sun.color.set(s.sun); this.scene.background = new THREE.Color(s.sky); this.scene.fog.color.set(s.sky); this.seaU.deep.value.set(s.deep); this.seaU.shal.value.set(s.shal); this.seaU.fogC.value.set(s.sky); this.plazaM.color.set(i === 3 ? '#e9eef2' : '#efe3cd');
  }
  sync(s) {
    super.sync(s); const W = s.cfg.world; this.landMs.forEach(o => { const far = o.userData.g === 'far' || (o.userData.g !== 'japan' && !W); o.material = far ? [this.farM, this.farS] : [this.topM, this.sideM]; });
    for (const o of [...this.rails.ab, ...this.st.ab]) o.visible = W; this.towns.forEach(q => { q.G.visible = W || !q.t.abroad; });
    this.tk.forEach(t => this.scene.remove(t.G)); this.tk = s.players.map((p, i) => { const G = new THREE.Group(), tr = this.mesh(MD.trainGeo(i)), bo = this.mesh(MD.boatGeo(i)), hd = this.mesh(MD.headGeo(p.ch, i)); hd.scale.setScalar(1.08); G.add(tr, bo, hd); this.scene.add(G); return { G, tr, bo, hd, ry: 0 }; });
    this.yawGoal = 0;
  }
  overview(w) { super.overview(w); this.goal.z *= .9; }
  look(...a) { super.look(...a); this.yawGoal = 0; }
  groundY(x, y) { return LH; }

  // 指のひねりで回転（2本指）。1本指は移動、つまむと拡大縮小
  input() {
    super.input(); const c = this.cv, P = new Map(); let ang = null;
    c.addEventListener('pointerdown', e => P.set(e.pointerId, [e.clientX, e.clientY])); const up = e => { P.delete(e.pointerId); ang = null; }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('pointermove', e => { if (!P.has(e.pointerId)) return; const o = P.get(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 2) { const [a, b] = [...P.values()], t = Math.atan2(b[1] - a[1], b[0] - a[0]); if (ang != null) this.yaw = this.yawGoal = this.yaw + Math.atan2(Math.sin(t - ang), Math.cos(t - ang)); ang = t; } else if (e.buttons === 2) { this.yaw = this.yawGoal = this.yaw - (e.clientX - o[0]) * .006; } });
    c.addEventListener('contextmenu', e => e.preventDefault());
  }
  toWorld(px, py) {
    if (!this.R) return super.toWorld(px, py); this.placeCam(); const r = this.ray ||= new THREE.Raycaster(); r.setFromCamera(new THREE.Vector2(px / this.w * 2 - 1, 1 - py / this.h * 2), this.camera); const o = r.ray.origin, d = r.ray.direction, t = (LH - o.y) / Math.min(-.05, d.y); return [(o.x + d.x * t) / U, (o.z + d.z * t) / U];
  }
  toScreen(x, y, h = LH) { const v = (this.tv ||= V()).set(x * U, h, y * U).project(this.camera); return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.h, v.z]; }
  zoomAt(px, py, k) { const a = this.toWorld(px, py); this.cam.z = Math.max(.07, Math.min(2.2, this.cam.z * k)); const b = this.toWorld(px, py); this.cam.x += a[0] - b[0]; this.cam.y += a[1] - b[1]; }
  tap(px, py) {
    if (!this.s || this.demo) return; let best = -1, bd = 44; for (const n of NODES) { if (n.abroad && !this.s.cfg.world) continue; const h = this.hi?.has(n.i); if (this.hi && !h && n.town < 0) continue; const [x, y] = this.toScreen(n.x, n.y, this.ny(n.i) + .8); let d = Math.hypot(x - px, y - py) - (h ? 16 : 0); if (n.town >= 0) { const [a, b] = this.toScreen(this.site[n.town].x, this.site[n.town].y, LH + 3); d = Math.min(d, Math.hypot(a - px, b - py) + 4); } if (d < bd) { bd = d; best = n.i; } } if (best >= 0) this.onTap?.(best);
  }
  placeCam() {
    const { x, y, z } = this.cam, c = this.camera, dist = this.h / (2 * Math.tan(FOV * Math.PI / 360) * z / U), far = Math.max(0, Math.min(1, (.42 - z) / .26)), p = this.demo ? this.demo.pitch : this.pitch + far * .52, tx = x * U, tz = y * U; this.dist = dist;
    c.position.set(tx + Math.sin(this.yaw) * Math.cos(p) * dist, LH + Math.sin(p) * dist, tz + Math.cos(this.yaw) * Math.cos(p) * dist); c.lookAt(tx, LH, tz); c.near = Math.max(1, dist * .06); c.far = dist * 4 + 300; c.setViewOffset(this.w, this.h, this.w / 2 - this.cx, this.h / 2 - this.cy, this.w, this.h); c.updateMatrixWorld();
  }
  // タイトル画面: 富士山のふもとを列車が走る
  startDemo() {
    const id = n => TOWNS.find(t => t.name === n).i, route = ['静岡', '横浜', '東京', '甲府', '静岡'].map(id), path = [route[0]]; for (let i = 1; i < route.length; i++) { const q = [[path.at(-1)]], seen = new Set(q[0]); while (q.length) { const p = q.shift(); if (p.at(-1) === route[i]) { path.push(...p.slice(1)); break; } for (const m of NODES[p.at(-1)].next) if (!seen.has(m)) { seen.add(m); q.push([...p, m]); } } }
    const seg = []; let L = 0; for (let i = 1; i < path.length; i++) { const a = NODES[path[i - 1]], b = NODES[path[i]], l = Math.hypot(a.x - b.x, a.y - b.y); seg.push({ a, b, l, s: L }); L += l; } this.demo = { seg, L, pitch: .5, t: 0 };
  }
  stopDemo() { this.demo = null; }
  demoStep(dt) {
    const D = this.demo; D.t += dt * 62; const at = d => { d = (d % D.L + D.L) % D.L; const s = D.seg.find(q => d < q.s + q.l) || D.seg.at(-1), k = (d - s.s) / s.l; return [s.a.x + (s.b.x - s.a.x) * k, s.a.y + (s.b.y - s.a.y) * k, s.b.x - s.a.x, s.b.y - s.a.y]; };
    this.tok.forEach((T, i) => { const [x, y, dx, dy] = at(D.t - i * 64); T.x = x; T.y = y; T.hop = 0; T.dir = -Math.atan2(dy, dx); T.sea = false; }); const [x, y] = at(D.t - 96); const k = D.on ? Math.min(1, dt * 1.6) : 1; D.on = 1; this.cam.x += (x - this.cam.x) * k; this.cam.y += (y - this.cam.y) * k; this.cam.z = Math.max(.95, Math.min(1.7, Math.min(this.w, this.h) / 330)); Object.assign(this.goal, this.cam); this.yaw = Math.sin(performance.now() / 9000) * .7;
  }

  draw(t, dt) {
    this.adapt(); const s = this.s, z = this.cam.z, lod = z < .3; if (this.demo) this.demoStep(dt); this.setSeason(this.season); this.seaU.t.value = t; this.yaw += (this.yawGoal - this.yaw) * (this.demo ? 0 : Math.min(1, dt * 5)); this.placeCam();
    if (this.shake > 0) { this.shake -= dt; this.camera.position.x += Math.sin(t * 70) * .5; this.camera.position.y += Math.cos(t * 61) * .4; this.camera.updateMatrixWorld(); }
    const tx = this.cam.x * U, tz = this.cam.y * U, D = this.dist; this.scene.fog.near = D * 1.5 + 30; this.scene.fog.far = D * 3.6 + 160; this.seaU.fogR.value.set(D * 1.5 + 30, D * 3.6 + 160);
    const sh = this.sun.shadow.camera, half = Math.min(150, Math.max(26, D * .62)); if (Math.abs(sh.right - half) > half * .06) { sh.left = sh.bottom = -half; sh.right = sh.top = half; sh.near = 10; sh.far = 420; sh.updateProjectionMatrix(); } const q = half / 512, sx = Math.round(tx / q) * q, sz = Math.round(tz / q) * q; this.sun.position.set(sx - 70, 150, sz + 55); this.sun.target.position.set(sx, 0, sz); this.sun.castShadow = !lod && this.q < 2;
    for (const o of this.decoMs) if (o !== this.snowM) o.visible = z > .13; for (const k of ['jp', 'ab']) this.rails[k][1].visible = !lod && (k === 'jp' || s.cfg.world);
    this.updTowns(s, dt, lod); this.updSigns(t); this.updFest(t, z, lod); this.updTokens(t, dt, z, lod); this.updTy(t, z, lod); this.updHi(t, z);
    for (const c of this.clouds) { const u = c.userData; u.x = (u.x + u.v * dt) % 700; c.position.set(u.x - 20, this.demo ? 26 : 34, u.z); const near = Math.hypot(c.position.x - tx, c.position.z - tz) < D * .45; c.visible = this.demo ? c.position.z < tz - 14 : lod || !near; }
    this.R.render(this.scene, this.camera); this.overlay(t, dt, z, lod);
  }
  adapt() { // 1.5秒ごとの平均が遅ければ、画面のきめ細かさ→影の順に下げる（一度下げたら戻さない）
    const n = performance.now(); if (this.fixedQ || document.hidden) { this.fa = 0; return; } if (!this.fa || n - this.fl > 400) { this.fa = this.fl = n; this.fc = 0; return; } this.fl = n; this.fc++; if (n - this.fa < 1500) return;
    const ms = (n - this.fa) / this.fc; this.fa = n; this.fc = 0; if (ms > 42 && this.q < 3 && n - this.t0 > 3500) { this.q++; this.setQ(); }
  }
  setQ() { this.R.setPixelRatio(Math.min([2, 1.4, 1.4, 1][this.q], devicePixelRatio || 1)); this.R.setSize(this.w, this.h, false); }
  updTowns(s, dt, lod) {
    for (const q of this.towns) { if (!q.G.visible) continue; const o = townOwner(s, q.t.i); q.rm.color.set(o >= 0 ? SEAT_COLORS[o] : '#ffffff'); const k = lod ? Math.min(2.6, .3 / this.cam.z) : 1; q.mk.scale.setScalar(1.12 * k); for (const h of q.hs) { const w = s.own[h.x], g = w >= 0 ? h.big * (1 + s.lv[h.x] * .22) : 0; h.sc += (g - h.sc) * Math.min(1, dt * 7); const v = h.sc > .03; h.bo.visible = h.ro.visible = v; if (v) { h.bo.scale.set(h.sc, h.sc * (1 + s.lv[h.x] * .55), h.sc); h.ro.scale.set(h.sc, h.sc, h.sc); h.ro.position.y = h.sc * (1 + s.lv[h.x] * .55) - h.sc; if (w >= 0) h.ro.material.color.set(SEAT_COLORS[w]); } } }
  }
  updSigns(t) { if (Math.abs(this.yaw - (this.lastYaw ?? 9)) < .02) return; this.lastYaw = this.yaw; const M = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), this.yaw), sc = V(1.12, 1.12, 1.12); for (const G of this.signs) for (const g of G.children) { g.userData.list.forEach((n, i) => g.setMatrixAt(i, M.compose(V(n.x, n.y, n.z), q, sc))); g.instanceMatrix.needsUpdate = true; } }
  updFest(t, z, lod) { const on = this.fest >= 0 && !this.demo; this.fg.visible = on; if (!on) return; const n = NODES[this.fest], s = this.site[this.fest], k = lod ? .3 / z : 1, a = s.a; // 名所と反対がわの空きへ
    const ox = Math.cos(a + 1.15) * 6.4, oz = Math.sin(a + 1.15) * 6.4; this.fg.position.set(n.x * U, LH + .1, n.y * U); const f = this.fg.children[0]; f.position.set(ox * Math.min(1, 1 / k), 0, oz * Math.min(1, 1 / k)); f.scale.setScalar(1.05 * k * (1 + Math.sin(t * 5) * .02)); f.rotation.y = this.yaw; const r = (t * .7) % 1; this.halo.scale.setScalar((1 + r * 1.1) * k); this.halo.position.y = .8; this.halo.material.opacity = 1 - r; this.beam.scale.set(k, 1, k); this.beam.material.opacity = .13 + Math.sin(t * 3) * .05; }
  updTokens(t, dt, z, lod) {
    const s = this.s, at = {}, k = lod ? .34 / z : 1; this.tok.forEach((T, i) => { (at[Math.round(T.x / 6) + ',' + Math.round(T.y / 6)] ||= []).push(i); }); let moving = false; this.head ||= [];
    for (const a of Object.values(at)) a.forEach((i, j) => {
      const T = this.tok[i], m = this.tk[i], n = a.length, off = this.demo ? 0 : (j - (n - 1) / 2) * 4.7 * k, dx = T.x - (T.px ?? T.x), dy = T.y - (T.py ?? T.y); if (Math.hypot(dx, dy) > .15 && T.hop < 40) { T.dir = -Math.atan2(dy, dx); if (i === s.pi || this.demo) moving = true; } T.px = T.x; T.py = T.y;
      const want = T.dir ?? 0, still = !this.demo && Math.hypot(dx, dy) < .15, go = still && n > 1 ? this.yaw : want; let d = Math.atan2(Math.sin(go - m.ry), Math.cos(go - m.ry)); m.ry += d * Math.min(1, dt * 10); const sea = T.sea, y = (sea ? .2 + Math.sin(t * 2 + i) * .12 : LH + (this.onTown(T) ? .82 : .46)) + T.hop * U * (T.hop > 40 ? 1 : .35);
      m.o = (m.o ?? off) + (off - (m.o ?? off)) * Math.min(1, dt * 9); m.G.position.set(T.x * U + Math.cos(this.yaw) * m.o, y, T.y * U - Math.sin(this.yaw) * m.o + (n > 1 && !this.demo ? Math.abs(j - (n - 1) / 2) * .2 : 0)); m.G.scale.setScalar(k * T.sc * (i === s.pi || this.demo ? 1.06 : .94)); m.G.visible = this.demo || !lod; m.tr.visible = !sea; m.bo.visible = sea; m.tr.rotation.y = m.bo.rotation.y = m.ry; m.tr.rotation.z = Math.sin(t * 16 + i) * (moving && i === s.pi ? .014 : 0);
      const c = Math.cos(m.ry), sn = Math.sin(m.ry); m.hd.position.set(-1.35 * c, 3.75 + Math.sin(t * 2.6 + i) * .07, 1.35 * sn); let hy = this.yaw; if (this.demo) hy = m.ry + Math.PI / 2 + Math.atan2(Math.sin(this.yaw - m.ry - Math.PI / 2), Math.cos(this.yaw - m.ry - Math.PI / 2)) * .75; m.hd.rotation.set(0, hy, Math.sin(t * 2.1 + i * 2) * .05);
    });
    const c = this.tk[s.pi]; this.cur.visible = !!c && !this.demo && !lod; if (c) { this.cur.position.copy(c.G.position); this.cur.position.y += (s.ty.on === s.pi ? 12.4 : 8.3) + Math.abs(Math.sin(t * 4)) * .8; this.cur.position.x -= 1.3 * Math.cos(c.ry); this.cur.rotation.y = t * 2; this.cur.material.color.set(SEAT_COLORS[s.pi]); }
    this.puffT -= dt; if (moving && this.puffT <= 0) { this.puffT = this.demo ? .22 : .1; const q = this.tk[this.demo ? 0 : s.pi], T = this.tok[this.demo ? 0 : s.pi], p = this.puffs.find(p => p.l <= 0); if (p && q && !T.sea) { p.l = 1; p.m.position.set(q.G.position.x + 2 * Math.cos(q.ry), q.G.position.y + 3.7, q.G.position.z - 2 * Math.sin(q.ry)); } }
    for (const p of this.puffs) { p.l -= dt * 1.1; p.m.visible = p.l > 0; if (p.l > 0) { p.m.position.y += dt * 2.6; p.m.scale.setScalar(1.7 - p.l); p.m.material.opacity = p.l * .85; } }
  }
  onTown(T) { return TOWNS.some(t => Math.abs(NODES[t.i].x - T.x) < 26 && Math.abs(NODES[t.i].y - T.y) < 26); }
  updTy(t, z, lod) { const s = this.s, G = this.tyG; G.visible = this.ty.show && !this.demo; if (!G.visible) return; const lv = s.ty.lv, on = s.ty.on, k = (lod ? .36 / z : 1) * (1 + (lv - 1) * .24); if (this.tyLv !== lv) { this.tyLv = lv; this.tyB.geometry = MD.tyBody(lv); this.tyS.geometry = MD.tySwirl(lv); } const b = on >= 0 && this.tk[on]; if (b) G.position.set(b.G.position.x + 1.9 * k, b.G.position.y + (7.4 + lv * .3) * (lod ? k : 1), b.G.position.z - .6); else G.position.set(this.ty.x * U, LH + 3.6 * k, this.ty.y * U); G.position.y += Math.sin(t * 2.4) * .35; G.position.x += Math.sin(t * 1.7) * .4; G.scale.setScalar(k * (b ? .82 : 1.12)); this.tyB.rotation.set(0, this.yaw + Math.sin(t * 1.3) * .3, Math.sin(t * 3) * .08); this.tyS.rotation.y = -t * (4 + lv * 2); }
  updHi(t, z) {
    while (this.rings.length < (this.hi?.size ?? 0)) this.addRing();
    const a = this.hi ? [...this.hi.keys()] : [], k = Math.max(1, .42 / z), p = 1 + Math.sin(t * 6) * .06; this.rings.forEach((m, j) => { const i = a[j]; m.visible = i != null; if (i == null) return; const n = NODES[i], sel = i === this.sel; m.position.set(n.x * U, this.ny(i) + 1, n.y * U); m.scale.set(p * k * (n.town >= 0 ? 1.28 : .98), sel ? 1.6 : 1, p * k * (n.town >= 0 ? 1.28 : .98)); const c = i === this.fest ? '#ff5a3c' : sel ? '#ffffff' : '#ffe14a'; m.material.color.set(c); m.children[0].material.color.set(c); m.children[0].material.opacity = sel ? .45 : .22; }); }

  // 文字は3Dの上に重ねて描く（いつもくっきり読める）
  overlay(t, dt, z, lod) {
    const g = this.g, s = this.s, W = s.cfg.world, d = this.dpr; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, this.w, this.h); if (this.demo) return; g.textAlign = 'center'; g.lineJoin = 'round'; const boxes = this.layPins(z).map(q => [q.x, q.y, q.w, q.h]), hit = (x, y, w, h) => boxes.some(b => Math.abs(b[0] - x) < (b[2] + w) / 2 && Math.abs(b[1] - y) < (b[3] + h) / 2); const inV = (x, y) => x > -60 && x < this.w + 60 && y > -30 && y < this.h + 40;
    const trains = lod ? [] : this.tk.map(m => { const v = (this.tv ||= V()).copy(m.G.position); v.y += 2.6; v.project(this.camera); return [(v.x + 1) / 2 * this.w, (1 - v.y) / 2 * this.h, 26 * z]; }); const tags = []; if (this.hi) { const short = z < .62, order = [...this.hi].sort((a, b) => (b[0] === this.sel) - (a[0] === this.sel) || (b[0] === this.fest) - (a[0] === this.fest) || a[1] - b[1]);
      for (const [i, dist] of order) { const n = NODES[i], [x, y] = this.toScreen(n.x, n.y, this.ny(i) + (n.town >= 0 ? 4.6 : 4.2)); if (!inV(x, y)) continue; const sel = i === this.sel, q = i === this.fest ? '到着！' : short && !sel ? `${dist}` : `あと${dist}`, f = sel ? 16 : short ? 13 : 14.5; g.font = `900 ${f}px ${FONT}`; const w = g.measureText(q).width + (short ? 13 : 18), h = f + 10; if (hit(x, y - f / 2 + 5, w, h)) continue; boxes.push([x, y - f / 2 + 5, w, h]); tags.push([q, x, y, w, h, f, i === this.fest ? '#ff9a86' : sel ? '#fff' : '#ffe14a']); } }
    if (lod) { if (z > .1) { const f = z > .17 ? 11 : 9.5; g.font = `800 ${f}px ${FONT}`; const used = []; for (const T of [...TOWNS].sort((a, b) => (b.i === s.fest) - (a.i === s.fest))) { if (T.abroad && !W) continue; const n = NODES[T.i], [x, y] = this.toScreen(n.x, n.y); if (!inV(x, y)) continue; const w = T.name.length * f; if (hit(x, y + 8, w, f) || used.some(u => Math.abs(u[0] - x) < (u[2] + w) / 2 && Math.abs(u[1] - y) < f + 1)) continue; used.push([x, y, w]); this.label(g, T.name, x, y + 12, T.i === s.fest ? '#ffe14a' : '#fff', INK, 3.2); } } }
    else for (const T of TOWNS) {
      if (T.abroad && !W) continue; const n = NODES[T.i], [x, y0] = this.toScreen(n.x, n.y + 34, LH); if (!inV(x, y0)) continue; const o = townOwner(s, T.i), f = Math.max(11.5, Math.min(17, 15.5 * z / .78)), y = y0 + 4; if (trains.some(q => Math.abs(q[0] - x) < q[2] + 22 && Math.abs(q[1] - y - 8) < q[2])) continue; g.font = `800 ${f}px ${FONT}`; const w = g.measureText(T.name).width + 15; if (z < .7) { if (hit(x, y + f / 2 + 4, w, f + 14)) continue; boxes.push([x, y + f / 2 + 4, w, f + 14]); } g.fillStyle = INK; g.beginPath(); g.roundRect(x - w / 2 - 1.5, y - 1.5, w + 3, f + 10, 8); g.fill(); g.fillStyle = T.i === s.fest ? '#e5352b' : o >= 0 ? SEAT_COLORS[o] : '#fff'; g.beginPath(); g.roundRect(x - w / 2, y, w, f + 7, 7); g.fill(); g.fillStyle = T.i === s.fest || o >= 0 ? '#fff' : INK; g.fillText(T.name, x, y + f + 1);
      const k = T.shops.length, b = 8, sx = x - k * (b + 1.5) / 2; T.shops.forEach((i, j) => { g.fillStyle = INK; g.fillRect(sx + j * (b + 1.5) - 1, y + f + 9, b + 2, b); g.fillStyle = s.own[i] >= 0 ? SEAT_COLORS[s.own[i]] : '#e9e2ee'; g.fillRect(sx + j * (b + 1.5), y + f + 10, b, b - 2); });
    }
    this.drawMarks(g, z, n => this.toScreen(n.x, n.y, LH)); this.drawArrow(g, t); this.drawPins(g, t); for (const [q, x, y, w, h, f, c] of tags) { g.font = `900 ${f}px ${FONT}`; g.fillStyle = INK; g.beginPath(); g.roundRect(x - w / 2, y - f, w, h, h / 2); g.fill(); g.fillStyle = c; g.fillText(q, x, y); }
    if (!lod) this.weather(g, dt, t);
  }
}
const RED0 = '#e5352b';
