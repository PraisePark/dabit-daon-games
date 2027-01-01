// 같이 하기: 방 번호로 최대 4명. 방장 기기가 전투를 계산하고, 나머지는 조작을 보내고 화면을 받음.
// 각자 자기 상태(presence)만 올림. 받은 값은 다른 기기에서 온 것이므로 모두 확인하고 씀.
{
const { Battle, REGION, LEVEL, MODE, regionAt } = LingoBattle;
const MAX = 4, KINDS = ['fire', 'power', 'hit', 'down', 'shell', 'region', 'back', 'come', 'land', 'over'], PK = ['giant', 'burst', 'awaken', 'armor'], RK = Object.keys(REGION);
const num = (v, a, b, d = 0) => typeof v === 'number' && isFinite(v) ? Math.max(a, Math.min(b, v)) : d;
const tagOf = no => TAGS.find(t => t.tagNo === no), nickOf = s => String(s ?? '').replace(/[\u0000-\u001f]/g, '').trim().slice(0, 8) || '손님';
const wait = ms => new Promise(r => setTimeout(r, ms));
let lobby = null, room = null, host = false, code = '', at = 0, off = [], me = {}, cb = () => {}, gone = new Map();

async function connect() {
  if (lobby) return lobby;
  if (!window.claude?.use) return lobby = window.LingoPeer; // 게임창작소 같은 일반 사이트
  const r = await Promise.race([window.claude.use('room'), wait(15000)]); if (!r) throw Error('none');
  for (let i = 0; i < 50 && !r.connected(); i++) await wait(100);
  if (!r.connected()) throw Error('none');
  return lobby = r;
}
const put = o => { Object.assign(me, o); room?.presence(o).catch(() => {}); };
const list = () => (room ? room.peers() : []).filter(p => p.kind === 'viewer' && p.presence && p.presence.v === 1 && tagOf(p.presence.tag)).sort((a, b) => !!b.presence.host - !!a.presence.host || num(a.presence.at, 0, 1e15) - num(b.presence.at, 0, 1e15) || (a.peer < b.peer ? -1 : 1));
const info = p => ({ peer: p.peer, me: p.sameTab, host: p.presence.host === true, nick: nickOf(p.presence.nick), t: tagOf(p.presence.tag), pick: REGION[p.presence.pick] ? p.presence.pick : 'forest' });
const members = () => list().slice(0, MAX).map(info);
const boss = () => list().find(p => p.presence.host === true);

async function enter(c, asHost, who) {
  const L = await connect(), r = await (L.direct ? L.join(c, asHost) : L.join('lingo-' + c)).catch(e => { if (['busy', 'nobody'].includes(e.message)) return e.message; throw e; }); if (r === 'busy') return 'busy'; if (r === 'nobody') return 'none'; room = r; await wait(asHost ? 900 : 1500);
  let ps = list();
  if (asHost && ps.length) { await r.leave(); room = null; return 'busy'; }
  for (let i = 0; !asHost && !boss() && i < 25; i++) await wait(200);
  ps = list();
  if (!asHost && !boss()) { await r.leave(); room = null; return 'none'; }
  if (!asHost && ps.length >= MAX) { await r.leave(); room = null; return 'full'; }
  host = asHost; code = c; at = Date.now(); me = {}; gone.clear();
  put({ v: 1, host, at, ...who });
  const end = () => { const was = room; leave(); if (was) cb('lost'); };
  off = [r.onPeers(() => cb('peers'), end)];
  return 'ok';
}
async function leave() { const r = room; room = null; host = false; code = ''; off.forEach(f => f()); off = []; if (r) await r.leave().catch(() => {}); }

// 방장: 지금 전투를 숫자로 줄여 보냄 (한 번에 4KB까지)
let seq = 0, log = [], sentAt = 0, gid = 0;
function hostStart(players, mode, level) { seq = 0; log = []; gid = Date.now() % 1e9; put({ s: null, g: { id: gid, mode, level, p: players.map(p => [p.peer, p.t.tagNo, p.nick]) } }); return gid; }
function collect(G) {
  for (const e of G.events) {
    const k = KINDS.indexOf(e.k), u = e.u || e.o; if (k < 0 || (e.k === 'shell' && !u.human)) continue;
    log.push([++seq, Math.round(G.t * 10), k, u ? u.id : -1, e.by ? e.by.id : -1, e.k === 'hit' ? e.v : e.k === 'power' ? PK.indexOf(e.p) : e.k === 'region' || e.k === 'land' ? RK.indexOf(e.r) : 0, e.k === 'hit' ? Math.round(e.m * 100) : e.k === 'land' ? RK.indexOf(e.team) : 0, e.k === 'land' ? RK.indexOf(e.from) : e.boost || 1]);
  }
}
function pack(G, count) {
  const R = Math.round, T = v => v == null || v < 0 ? -1 : R(v * 10);
  log = log.filter(e => e[1] > G.t * 10 - 15 || e[2] === 9).slice(-22);
  const s = { id: gid, t: R(G.t * 100), c: R(Math.max(0, count) * 10), o: G.over ? 1 : 0,
    u: G.units.filter(u => !u.dead || u.human || u.nick || G.t - u.hurt < 1).map(u => [u.id, TAGS.indexOf(u.t), u.team, R(u.x), R(u.y), R(u.hp), R(u.max), R(u.gauge), (u.face < 0 ? 1 : 0) | (u.moving ? 2 : 0) | (u.dead ? 4 : 0) | (u.boost ? 8 : 0) | (u.power ? 16 : 0), u.shells, u.kills, R(u.size * 100), T(u.hurt), T(u.cast), u.tgt ? u.tgt.id : -1, u.pow ? PK.indexOf(u.pow.k) : -1, u.pow ? T(u.pow.until) : 0, u.backAt ? T(u.backAt) : 0, u.safe ? T(u.safe) : 0, u.downs || 0, u.flags || 0, u.rank || 0, u.ack || 0, u.charge || 0]),
    b: G.shots.map(b => [b.u.id, b.o.id, R(b.x), R(b.y), R(b.a * 100), b.boost]), h: G.shells.flatMap(p => [R(p.x), R(p.y)]), e: log };
  if (G.land) { s.l = RK.map(k => { const L = G.land[k]; return [RK.indexOf(L.owner), L.by ? RK.indexOf(L.by) : -1, R(L.p * 100), L.many ? 1 : 0]; }); s.q = RK.map(k => R(G.score[k])); }
  // 너무 커지면 덜 중요한 것부터 뺌
  const big = () => JSON.stringify(s).length + 560 > 4000; if (big()) s.e = s.e.slice(-10); while (big() && s.h.length > 20) s.h.length -= 10;
  return s;
}
function hostTick(G, count, now, players, force) {
  collect(G);
  // 다른 사람들의 조작
  const ps = new Map(room ? room.peers().map(p => [p.peer, p]) : []);
  for (const pl of players) {
    const u = pl.u; if (pl.me || !u) continue; const p = ps.get(pl.peer), i = p?.presence.i;
    if (!p) { if (!gone.has(pl.peer)) gone.set(pl.peer, now); if (now - gone.get(pl.peer) > 6000 && u.human) { u.human = false; u.in = { x: 0, y: 0 }; cb('bot', u); } else u.in = { x: 0, y: 0 }; continue; }
    if (gone.delete(pl.peer) && !u.human) u.human = true;
    if (!i || i.id !== gid) continue;
    let x = num(i.x, -1, 1), y = num(i.y, -1, 1); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } u.in = { x, y };
    pl.l ??= 0; pl.r ??= 0; pl.n ??= 20;
    let a = num(i.l, pl.l, pl.l + 30, pl.l) - pl.l, b = num(i.r, pl.r, pl.r + 30, pl.r) - pl.r; pl.l += a; pl.r += b;
    pl.n = Math.min(24, pl.n + (now - (pl.at || now)) * .02); pl.at = now; // 1초에 20번까지만 인정
    if (count <= 0) while (a + b > 0 && pl.n >= 1) { const side = (u.last !== 'l' && a > 0) || b <= 0 ? 'l' : 'r'; side === 'l' ? a-- : b--; pl.n--; G.tap(side, u); }
    u.ack = pl.l + pl.r;
    if (num(i.p, 0, 999, 0) > (pl.p || 0) && count <= 0) { pl.p = num(i.p, 0, 999, 0); G.usePower(u); } // 누른 횟수가 늘 때마다 한 번
  }
  if (force || now - sentAt > 62) { sentAt = now; put({ s: pack(G, count) }); }
}

// 손님: 받은 숫자로 전투를 다시 그림. 내 몬스터는 먼저 움직이고 방장 값으로 천천히 맞춤
class Mirror extends Battle {
  constructor(g, myPeer) {
    const P = g.p.slice(0, MAX).map(p => ({ t: tagOf(p[1]), nick: nickOf(p[2]), region: 'forest' })), my = g.p.findIndex(p => p[0] === myPeer);
    super({ tags: TAGS, types: TYPES, players: P, level: g.level, mode: g.mode });
    this.id = g.id; this.hero = this.humans[my]; this.units.forEach(u => { u.hero = u === this.hero; }); this.units = [...this.humans]; this.shells = []; this.hero.seen = new Set(g.mode === 'land' ? RK : []);
    this.live = false; this.last = 0; this.l = this.r = this.p = 0; this.got = 0; this.raw = null;
  }
  read(s, now) {
    if (!s || s.id !== this.id || s === this.raw || !Array.isArray(s.u)) return; this.raw = s; this.got = now;
    const first = !this.live; this.live = true; this.count = num(s.c, 0, 50) / 10; this.t = num(s.t, 0, 1e7) / 100;
    const old = new Map(this.units.map(u => [u.id, u])), next = [];
    for (const a of s.u.slice(0, 24)) {
      const t = TAGS[a[0 + 1]]; if (!t || a.length < 23 || !a.every((v, i) => i === 2 ? typeof v === 'string' : typeof v === 'number' && isFinite(v))) continue;
      let u = old.get(a[0]); const isNew = !u; if (!u) u = { id: a[0], t, hero: false, x: a[3], y: a[4], help: 0 };
      u.team = a[2]; u.hp = a[5]; u.max = Math.max(1, a[6]); const f = a[8], dead = !!(f & 4), revived = u.dead && !dead;
      u.tx = a[3]; u.ty = a[4]; if (first || isNew || revived || Math.hypot(u.tx - u.x, u.ty - u.y) > 260) { u.x = u.tx; u.y = u.ty; }
      if (!u.hero) { u.face = f & 1 ? -1 : 1; u.moving = !!(f & 2); } else if (this.t - a[13] / 10 < .3) u.face = f & 1 ? -1 : 1;
      u.dead = dead; u.boost = !!(f & 8); u.power = f & 16 ? t.power : null; u.charge = num(a[23], 0, 99); u.shells = a[9]; u.kills = a[10]; u.size = num(a[11], 50, 300, 100) / 100; u.hurt = a[12] < 0 ? -9 : a[12] / 10; u.cast = a[13] < 0 ? -9 : a[13] / 10;
      u.ti = a[14]; u.pow = PK[a[15]] ? { k: PK[a[15]], until: a[16] / 10 } : null; u.backAt = a[17] / 10; u.safe = a[18] / 10; u.downs = a[19]; u.flags = a[20]; u.rank = a[21];
      u.gauge = u.hero ? Math.min(100, a[7] + Math.max(0, Math.min(12, this.l + this.r - a[22])) * (3.4 + t.spe / 35)) : a[7];
      next.push(u);
    }
    for (const h of this.humans) if (!next.includes(h)) next.push(h);
    this.units = next; const by = new Map(next.map(u => [u.id, u])); for (const u of next) u.tgt = by.get(u.ti) || null;
    this.shots = (Array.isArray(s.b) ? s.b : []).slice(0, 40).map(b => ({ u: by.get(b[0]), o: by.get(b[1]), x: num(b[2], 0, 9999), y: num(b[3], 0, 9999), a: num(b[4], -1e5, 1e5) / 100, boost: b[5] === 2 ? 2 : 1 })).filter(b => b.u && b.o).map(b => ({ ...b, type: b.u.t.skillType }));
    this.shells = []; if (Array.isArray(s.h)) for (let i = 0; i + 1 < s.h.length && i < 260; i += 2) this.shells.push({ x: num(s.h[i], 0, 9999), y: num(s.h[i + 1], 0, 9999) });
    if (this.land && Array.isArray(s.l)) RK.forEach((k, i) => { const L = s.l[i] || []; if (RK[L[0]]) Object.assign(this.land[k], { owner: RK[L[0]], by: RK[L[1]] || null, p: num(L[2], 0, 100) / 100, many: L[3] === 1 }); this.score[k] = num(s.q?.[i], 0, 1e5); });
    for (const e of Array.isArray(s.e) ? s.e : []) {
      if (!Array.isArray(e) || !(e[0] > this.last)) continue; this.last = e[0]; const k = KINDS[e[2]], u = by.get(e[3]), b = by.get(e[4]);
      if (k === 'land') { if (RK[e[5]] && RK[e[6]] && RK[e[7]]) this.events.push({ k, r: RK[e[5]], team: RK[e[6]], from: RK[e[7]] }); }
      else if (k === 'over') this.events.push({ k });
      else if (k === 'region') { if (u === this.hero && RK[e[5]]) { u.seen.add(RK[e[5]]); this.events.push({ k, u, r: RK[e[5]] }); } }
      else if (u && k === 'power') { if (PK[e[5]]) this.events.push({ k, u, p: PK[e[5]] }); }
      else if (u && k) { if (k === 'down' || k === 'hit') { if (b) u.by = b; } this.events.push({ k, u: k === 'hit' || k === 'down' ? undefined : u, o: k === 'hit' || k === 'down' ? u : undefined, by: b, v: num(e[5], 0, 9999), m: num(e[6], 0, 900) / 100, boost: e[7] === 2 ? 2 : 1 }); }
    }
    const r = regionAt(this.hero); if (r) this.hero.seen.add(r); this.over = s.o === 1;
  }
  tap(side) { const u = this.hero; if (u.dead || this.over) return; this[side]++; u.gauge = Math.min(100, u.gauge + (side !== u.last ? 1 : .6) * (3.4 + u.t.spe / 35)); u.last = side; }
  usePower(u) { if (!u.power || u.pow || u.boost || u.dead || this.over) return false; this.p++; u.power = null; return true; }
  step(dt, inp) {
    if (this.over || !this.live) return; this.t += dt;
    for (const u of this.units) {
      if (u.dead || u.tx == null) continue; const mine = u.hero && (inp.x || inp.y);
      if (mine) this.move(u, inp.x, inp.y, dt); else if (u.hero) u.moving = Math.hypot(u.tx - u.x, u.ty - u.y) > 6;
      const k = Math.min(1, dt * (mine ? 2 : 11)); u.x += (u.tx - u.x) * k; u.y += (u.ty - u.y) * k;
    }
    for (const b of this.shots) { b.x += Math.cos(b.a) * 560 * dt; b.y += Math.sin(b.a) * 560 * dt; }
  }
}
let sentI = '', sentIAt = 0;
function guestTick(G, inp, now) {
  const h = boss(); if (h) G.read(h.presence.s, now);
  const i = { id: G.id, x: Math.round(inp.x * 100) / 100, y: Math.round(inp.y * 100) / 100, l: G.l, r: G.r, p: G.p }, k = JSON.stringify(i);
  if (k !== sentI && now - sentIAt > 45) { sentI = k; sentIAt = now; put({ i }); }
  return now - G.got; // 방장 소식이 끊긴 시간
}
window.LingoNet = {
  MAX, get on() { return !!room; }, get host() { return host; }, get code() { return code; }, members, leave, put, listen(f) { cb = f; },
  make: async who => { for (let i = 0; i < 6; i++) { const c = String(1000 + Math.floor(Math.random() * 9000)), r = await enter(c, true, who); if (r !== 'busy') return r; } return 'none'; },
  join: (c, who) => enter(c, false, who),
  // 방장이 고른 모드와 난이도, 시작한 경기
  cfg() { const p = boss()?.presence, c = p?.cfg || {}; return { mode: MODE[c.mode] ? c.mode : 'last', level: LEVEL[c.level] ? c.level : 'normal' }; },
  game() { const g = boss()?.presence.g, my = room?.peers().find(p => p.sameTab)?.peer; return g && typeof g.id === 'number' && MODE[g.mode] && LEVEL[g.level] && Array.isArray(g.p) && g.p.every(p => Array.isArray(p) && tagOf(p[1])) && g.p.slice(0, MAX).some(p => p[0] === my) ? { g, my } : null; },
  ready: id => (room ? room.peers() : []).filter(p => p.presence?.ok === id).map(p => p.peer),
  hasHost: () => !!boss(), hostStart, hostTick, guestTick, Mirror,
};
}
