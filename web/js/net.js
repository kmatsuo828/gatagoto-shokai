// 離れた端末どうしの対戦（WebRTC）。部屋をつくった端末がゲームを進め、ほかの端末は画面と操作だけを受け持つ
const PRE = 'gatagoto-shokai-1-', ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const canNet = () => typeof RTCPeerConnection !== 'undefined';
export const newCode = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => ABC[b % ABC.length]).join('');
export const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);

let lib;
const load = () => lib ||= new Promise((r, j) => { const s = document.createElement('script'); s.src = 'vendor/peerjs.min.js'; s.onload = () => r(); s.onerror = () => { lib = null; j(new Error('通信部品を読みこめませんでした')); }; document.head.append(s); });
const WHY = { 'peer-unavailable': 'その部屋は見つかりません。コードを確かめてください', network: 'インターネットにつながっていません', 'server-error': '受付サーバーにつながりません。少し待ってからもう一度', 'unavailable-id': '部屋コードが使われています。もう一度つくってください', 'browser-incompatible': 'このブラウザは通信対戦に対応していません' };
const why = e => new Error(WHY[e?.type] || '通信できませんでした（' + (e?.type || e?.message || '不明') + '）');

const open = async id => {
  await load();
  return new Promise((r, j) => {
    const p = id ? new window.Peer(id, { debug: 0 }) : new window.Peer({ debug: 0 });
    const t = setTimeout(() => { p.destroy(); j(why({ type: 'server-error' })); }, 20000);
    const fail = e => { clearTimeout(t); p.destroy(); j(why(e)); };
    p.once('error', fail);
    p.once('open', () => { clearTimeout(t); p.off('error', fail); r(p); });
  });
};
const keep = (conn, dead) => { let seen = Date.now(); const t = setInterval(() => { if (Date.now() - seen > 25000) { conn.close(); fin(); } else if (conn.open) conn.send({ t: 'ping' }); }, 5000); let f = false; const fin = () => { if (f) return; f = true; clearInterval(t); dead(); }; conn.on('close', fin); conn.on('error', fin); conn.on('iceStateChanged', s => { if (s === 'failed') fin(); }); return () => { seen = Date.now(); }; };

export class Host {
  constructor(code) { this.code = code; this.seats = [null, null, null, null]; this.wait = new Map(); this.id = 0; }
  async open() {
    this.peer = await open(PRE + this.code);
    this.peer.on('disconnected', () => { if (!this.closed) setTimeout(() => { try { this.peer.reconnect(); } catch { } }, 2000); });
    this.peer.on('error', () => { });
    this.peer.on('connection', c => c.on('open', () => this.join(c)));
  }
  join(c) {
    let seat = -1; const alive = keep(c, () => { if (seat >= 0 && this.seats[seat]?.c === c) { this.seats[seat].c = null; this.drop(seat); this.onLeave?.(seat); } });
    c.on('data', m => {
      alive(); if (!m || typeof m !== 'object') return;
      if (m.t === 'hello' && seat < 0) {
        const token = String(m.token || '').slice(0, 40), info = { name: String(m.name || '').trim().slice(0, 6) || 'おきゃく', ch: Math.max(0, Math.min(7, m.ch | 0)), token };
        const back = this.seats.findIndex(s => s && s.token === token), to = back >= 0 ? back : this.playing ? -1 : [1, 2, 3].find(i => !this.seats[i]) ?? -1;
        if (to < 0) { c.send({ t: 'full', playing: !!this.playing }); return setTimeout(() => c.close(), 500); }
        seat = to; const old = this.seats[to]?.c; this.seats[to] = { ...(this.playing ? this.seats[to] : info), token, c }; if (old && old !== c) old.close(); this.onJoin?.(to, back >= 0);
        // 旧回線の切断通知より早く復帰した場合も、開始通知の後に未回答の質問を届ける。
        if (back >= 0) for (const w of this.wait.values()) if (w.seat === to && !this.send(w.message, to)) this.drop(to);
      } else if (m.t === 'ans' && seat >= 0 && this.seats[seat]?.c === c) { const w = this.wait.get(m.id); if (w && w.seat === seat) { this.wait.delete(m.id); w.r(m.a && typeof m.a === 'object' ? m.a : {}); } }
    });
  }
  drop(seat) { for (const [id, w] of this.wait) if (w.seat === seat) { this.wait.delete(id); w.r('AUTO'); } }
  send(m, seat) {
    let sent = false;
    this.seats.forEach((s, i) => {
      if (s?.c?.open && (seat == null || seat === i)) try { s.c.send(m); sent = true; } catch { }
    });
    return sent;
  }
  ask(seat, req, s) {
    if (!this.seats[seat]?.c?.open) return Promise.resolve('AUTO');
    const id = ++this.id, message = { t: 'ask', id, pi: s.pi, req, s };
    return new Promise(r => { this.wait.set(id, { seat, r, message }); if (!this.send(message, seat)) this.drop(seat); });
  }
  close() { this.closed = true; this.send({ t: 'bye' }); setTimeout(() => this.peer?.destroy(), 300); }
}

export class Guest {
  constructor(code, me) { this.code = cleanCode(code); this.me = me; }
  async open() {
    this.peer?.destroy(); this.peer = await open();
    await new Promise((r, j) => {
      const c = this.c = this.peer.connect(PRE + this.code, { reliable: true, serialization: 'json' }), t = setTimeout(() => j(new Error('部屋につながりませんでした。電波や Wi-Fi を変えて試してください')), 20000);
      this.peer.on('error', e => { clearTimeout(t); j(why(e)); });
      c.on('open', () => { clearTimeout(t); const alive = keep(c, () => { if (!this.closed && this.c === c) this.onLost?.(); }); c.on('data', m => { alive(); if (m && m.t !== 'ping') this.onMsg?.(m); }); c.send({ t: 'hello', ...this.me }); r(); });
    });
  }
  answer(id, a) { try { this.c.send({ t: 'ans', id, a }); } catch { } }
  close() { this.closed = true; this.peer?.destroy(); }
}
