// Claude 밖(게임창작소 같은 일반 사이트)에서 쓰는 연결. net.js가 기대하는 방과 같은 모양.
// 휴대폰끼리 직접 잇고(WebRTC), 처음 서로를 찾을 때만 PeerJS 공개 서버를 거침. 로그인 없음.
window.LingoPeer = {
  direct: true, connected: () => true,
  async join(name, asHost) {
    if (!window.Peer) await new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'peerjs.js'; s.onload = ok; s.onerror = () => no(Error('none')); document.head.append(s); });
    const id = 'lingo-island-kr-' + name, peer = asHost ? new Peer(id) : new Peer(), people = new Map(), conns = new Map();
    let subs = [], dead = false, my = '', queue = {}, timer = 0, beat = 0;
    const tell = () => subs.forEach(s => s.f()), stop = () => { if (dead) return; dead = true; clearInterval(beat); clearTimeout(timer); peer.destroy(); };
    const fail = () => { if (dead) return; const all = subs; stop(); all.forEach(s => s.end?.()); };
    const merge = (who, patch) => { if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return; const p = people.get(who) || { peer: who, kind: 'viewer', sameTab: who === my, presence: {} }, v = { ...p.presence }; for (const k of Object.keys(patch)) if (/^[a-z]{1,8}$/.test(k)) { if (patch[k] === null) delete v[k]; else v[k] = patch[k]; } people.set(who, { ...p, presence: v }); };
    const send = (c, m) => { try { if (c.open) c.send(m); } catch {} };
    // 손님의 조작은 방장만 보면 됨
    const relay = (from, patch) => { const { i, ...rest } = patch; if (Object.keys(rest).length) for (const [k, c] of conns) if (k !== from) send(c, { w: from, p: rest }); };
    await new Promise((ok, no) => {
      const late = setTimeout(() => { stop(); no(Error('none')); }, 14000), done = () => { clearTimeout(late); ok(); };
      peer.on('error', e => { if (e.type === 'unavailable-id' || e.type === 'peer-unavailable') { clearTimeout(late); stop(); no(Error(e.type === 'unavailable-id' ? 'busy' : 'nobody')); } else if (!my || !people.size) { clearTimeout(late); stop(); no(Error('none')); } });
      // 처음 찾는 서버와 끊겨도 이미 이어진 사람끼리는 계속됨
      peer.on('disconnected', () => { if (!dead) setTimeout(() => { if (!dead && peer.disconnected && !peer.destroyed) peer.reconnect(); }, 2000); });
      peer.on('open', v => {
        if (my) return; my = v;
        if (asHost) { people.set(my, { peer: my, kind: 'viewer', sameTab: true, presence: {} }); return done(); }
        const c = peer.connect(id, { serialization: 'json', reliable: true });
        c.on('open', () => { conns.set('host', c); c.seen = Date.now(); people.set(my, { peer: my, kind: 'viewer', sameTab: true, presence: {} }); done(); });
        c.on('data', m => { c.seen = Date.now(); if (!m || typeof m !== 'object') return; if (typeof m.x === 'string') people.delete(m.x); else if (typeof m.w === 'string' && m.w !== my) merge(m.w, m.p); else return; tell(); });
        c.on('close', fail);
      });
      if (asHost) peer.on('connection', c => {
        c.on('open', () => { if (conns.size >= 6) return c.close(); c.seen = Date.now(); conns.set(c.peer, c); for (const p of people.values()) { const { i, ...v } = p.presence; send(c, { w: p.peer, p: v }); } });
        c.on('data', m => { if (!conns.has(c.peer)) return; c.seen = Date.now(); if (!m?.p || JSON.stringify(m.p).length > 4000) return; const { s, g, host, ...p } = m.p; merge(c.peer, p); relay(c.peer, p); tell(); });
        c.on('close', () => drop(c.peer));
      });
    });
    const drop = k => { const c = conns.get(k); if (!c) return; conns.delete(k); people.delete(k); try { c.close(); } catch {} for (const o of conns.values()) send(o, { x: k }); tell(); };
    const flush = () => { timer = 0; const p = queue; queue = {}; for (const c of conns.values()) send(c, { w: my, p }); };
    // 살아 있는지 1초마다 확인. 휴대폰 화면이 꺼지면 소식이 끊김
    beat = setInterval(() => { for (const [k, c] of conns) { send(c, { b: 1 }); if (Date.now() - c.seen > 9000) { if (asHost) drop(k); else return fail(); } } }, 1000);
    return {
      presence: async patch => { if (dead) return; merge(my, patch); Object.assign(queue, patch); timer ||= setTimeout(flush, 25); queueMicrotask(tell); },
      peers: () => [...people.values()],
      onPeers: (f, end) => { const s = { f, end }; subs.push(s); queueMicrotask(f); return () => { subs = subs.filter(x => x !== s); }; },
      leave: async () => { subs = []; stop(); },
    };
  },
};
