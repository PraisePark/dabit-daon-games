// 전투 규칙만 담은 파일. 화면 코드는 game.js. (node에서도 돌려 균형을 시험할 수 있음)
(function (root) {
const W = 6656, H = 3744;
// 지역: 중심, 반지름(가로/세로). rim: 걸을 수 있는 비율
const REGION = {
  forest:  { name: '버섯숲',   x: 1560, y: 980,  w: 940, h: 530, tip: '길이 갈라져 있어 피하기 좋아요' },
  salt:    { name: '소금광산', x: 5100, y: 980,  w: 940, h: 530, tip: '바닥이 넓어 정면 승부가 많아요' },
  plaza:   { name: '고대 광장', x: 3328, y: 1872, w: 940, h: 530, tip: '섬 한가운데, 마지막 결전 장소예요' },
  beach:   { name: '조개 해변', x: 1560, y: 2764, w: 940, h: 530, tip: '처음 내리기 좋은 모래밭이에요' },
  volcano: { name: '화산섬',   x: 5100, y: 2764, w: 940, h: 530, tip: '용암 틈 사이로 길이 나 있어요' },
};
const BRIDGE = [['forest', 'plaza'], ['salt', 'plaza'], ['beach', 'plaza'], ['volcano', 'plaza'], ['forest', 'beach'], ['salt', 'volcano'], ['forest', 'salt'], ['beach', 'volcano']];
const RIM = .86, BW = 74, RANGE = 540;
const MOVE = { 노말: '묵직한 돌진', 격투: '소용돌이 주먹', 독: '독안개', 땅: '땅울림', 비행: '날개 돌풍', 벌레: '날갯짓 폭풍', 바위: '바위 소나기', 고스트: '그림자 손', 강철: '강철 충격', 불꽃: '불씨 폭풍', 물: '큰 파도', 전기: '먹구름 번개', 풀: '잎사귀 회오리', 얼음: '서리 창', 에스퍼: '별빛 파동', 드래곤: '용의 숨결', 악: '먹빛 물결', 페어리: '꽃잎 폭발' };
const POWER = { giant: 15, awaken: 20, armor: 20, burst: 0 };
const REFILL = 8; // 강화 기술을 쓴 뒤 조개를 이만큼 먹으면 다시 쓸 수 있음
const BOTS = 15, DMG = 24;
// 난이도: 상대가 게이지를 채우는 빠르기, 내가 받는 피해, 나를 동시에 노릴 때 둘째부터의 빠르기,
// 우리 편이 게이지를 채우는 배수, 상대 편이 땅을 차지하는 빠르기, 조개 모으기에서 상대가 조개를 알아보는 거리
const LEVEL = { easy: { name: '쉬움', fill: 8.5, hurt: .6, gang: .25, ally: 1.6, cap: .45, see: 260 }, normal: { name: '보통', fill: 11.5, hurt: 1, gang: .45, ally: 1.25, cap: .75, see: 430 }, hard: { name: '어려움', fill: 14, hurt: 1.1, gang: .8, ally: 1, cap: 1.1, see: 1100 } };
// 놀이 방식. time: 제한 시간(초), back: 쓰러진 뒤 다시 나오는 시간, more: 쓰러질 때마다 늘어나는 시간, most: 가장 긴 시간
const MODE = {
  last:   { name: '마지막 생존자', tip: '밀물을 피하며 16마리 중 끝까지 남아요' },
  land:   { name: '땅따먹기', tip: '같은 지역 몬스터끼리 한편! 깃발을 차지해 점수를 모아요', time: 180, back: 4, more: 2, most: 16 },
  shell:  { name: '조개 모으기', tip: '조개 25개를 먼저 모으면 성공! 쓰러지면 절반을 흘려요', time: 150, back: 3, goal: 25 },
  endure: { name: '오래 버티기', tip: '점점 몰려오는 상대를 피하고 물리치며 오래 버텨요' },
};
const FLAG = { w: 270, h: 155 }, CAP = 5; // 깃발 구역 크기, 혼자 차지하는 데 걸리는 시간
// 몬스터의 고향: 땅따먹기에서 같은 고향끼리 한편
const HOME = { forest: ['풀', '독', '벌레', '노말', '악', '페어리'], beach: ['물', '격투'], volcano: ['불꽃', '땅', '드래곤'], salt: ['강철', '얼음', '바위'], plaza: ['에스퍼', '전기', '고스트', '비행'] };
const homeOf = t => t.types.includes('물') ? 'beach' : Object.keys(HOME).find(k => HOME[k].includes(t.skillType));
const d2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const inRegion = (p, r, k = RIM) => Math.abs((p.x - r.x) / (r.w * k)) ** 2.6 + Math.abs((p.y - r.y) / (r.h * k)) ** 2.6 <= 1;
function regionAt(p) { for (const k in REGION) if (inRegion(p, REGION[k], .95)) return k; return null; }
function onBridge(p, w = BW) {
  for (const [a, b] of BRIDGE) {
    const A = REGION[a], B = REGION[b], dx = B.x - A.x, dy = B.y - A.y, t = clamp(((p.x - A.x) * dx + (p.y - A.y) * dy) / (dx * dx + dy * dy), 0, 1);
    if (Math.hypot(p.x - A.x - dx * t, p.y - A.y - dy * t) <= w) return true;
  }
  return false;
}
const walkable = p => onBridge(p) || Object.values(REGION).some(r => inRegion(p, r));

// 섬의 응원: 능력치를 모두 합친 힘이 중간보다 약한 몬스터일수록 커짐 (0에서 1). 능력치는 그대로 두고 규칙으로만 도움
const might = t => Math.log((t.skillStat === '공격' ? t.atk : t.spa) * t.hp) + Math.log(t.def * t.spd) * .5 + Math.log(t.spe) * .35;
function helpOf(t, tags) { const a = tags.map(might).sort((x, y) => x - y), top = a[Math.floor(a.length * .8)]; return clamp((top - might(t)) / 1.1, 0, 1); }
const HELP = { heal: 2, hurt: .35, hit: .3 }; // 조개 회복, 받는 피해, 주는 피해에 더하는 정도

class Battle {
  // players: 같이 하는 사람들 [{ t: 태그, region, nick }]. 첫 번째가 이 기기(방장). 혼자면 hero만 주면 됨
  constructor({ tags, types, hero, players, region = 'forest', level = 'normal', mode = 'last', rnd = Math.random }) {
    const keys = Object.keys(REGION), P = players || [{ t: hero, region }], land = mode === 'land';
    Object.assign(this, { types, rnd, mode, M: MODE[mode], lv: LEVEL[level] || LEVEL.normal, t: 0, units: [], shots: [], shells: [], events: [], over: false, tags });
    for (const p of P) {
      const k = land ? homeOf(p.t) : p.region, u = this.add(p.t, this.near(k), !this.units.length, land ? k : mode === 'endure' ? 'me' : undefined);
      u.human = true; u.nick = p.nick || ''; u.in = { x: 0, y: 0 }; u.seen = new Set(land ? keys : [k]);
    }
    this.humans = [...this.units]; this.hero = this.units[0]; this.nid = P.length;
    const used = P.map(p => p.t), pool = tags.filter(t => !used.includes(t)).sort(() => rnd() - .5);
    if (land) {
      this.land = {}; for (const k of keys) this.land[k] = { owner: k, by: null, p: 0 };
      this.score = Object.fromEntries(keys.map(k => [k, 0]));
      for (const k of keys) { const mine = pool.filter(t => homeOf(t) === k), all = tags.filter(t => homeOf(t) === k), n = 3 - this.humans.filter(u => u.team === k).length; for (let i = 0; i < n; i++) this.add(mine[i] || all[i % all.length] || pool[i], this.near(k), false, k); }
    } else if (mode === 'endure') this.pool = pool;
    else for (let i = 0; i < BOTS + 1 - P.length; i++) {
      let p, n = 0; const k = keys[i % 5];
      do p = this.near(k); while (n++ < 40 && this.units.some(u => d2(u, p) < (u.human ? 620 : 300)));
      this.add(pool[i % pool.length], p, false);
    }
    for (let i = 0; i < 45; i++) this.shells.push(this.near(keys[i % 5]));
  }
  get seen() { return this.hero.seen; }
  near(k) { const r = REGION[k], a = this.rnd() * 6.283, q = .25 + this.rnd() * .5; return { x: r.x + Math.cos(a) * r.w * RIM * q, y: r.y + Math.sin(a) * r.h * RIM * q }; }
  add(t, p, hero, team) {
    const u = { t, hero, x: p.x, y: p.y, hp: t.hp, max: t.hp, gauge: 0, last: '', face: 1, shells: 0, kills: 0, region: null, power: t.power || null, pow: null, size: 1, hurt: -9, cast: -9, id: this.units.length, think: 0, side: this.rnd() < .5 ? 1 : -1, dead: false, vx: 0, vy: 0 };
    u.help = helpOf(t, this.tags); u.team = team ?? 't' + u.id; this.units.push(u); return u;
  }
  get alive() { return this.units.filter(u => !u.dead); }
  // 밀물: 가운데 광장으로 줄어드는 타원
  get tide() { if (this.mode !== 'last') return 1e6; const k = clamp((this.t - 45) / 135, 0, 1), last = clamp((this.t - 190) / 40, 0, 1); return 4100 - 3350 * k - 560 * last - 190 * clamp((this.t - 235) / 30, 0, 1); }
  tideOut(p) { const c = REGION.plaza; return Math.hypot(p.x - c.x, (p.y - c.y) / .6) > this.tide; }
  mult(skill, types) { const T = this.types[skill]; return types.reduce((m, t) => m * (T.strong.includes(t) ? 1.5 : T.weak.includes(t) ? .67 : T.none.includes(t) ? .3 : 1), 1); }
  stat(u, k) {
    const p = u.pow && u.pow.k; let v = u.t[k];
    if (p === 'awaken' && (k === 'atk' || k === 'spa')) v *= 1.3;
    if (p === 'armor' && (k === 'atk' || k === 'def')) v *= 1.25;
    return v;
  }
  damage(a, b) {
    const phys = a.t.skillStat === '공격', m = this.mult(a.t.skillType, b.t.types);
    return { m, v: DMG * (phys ? this.stat(a, 'atk') / this.stat(b, 'def') : this.stat(a, 'spa') / this.stat(b, 'spd')) * m * (1 + Math.min(.4, a.shells * .04)) * (1 + a.help * HELP.hit) * (1 - b.help * HELP.hurt) };
  }
  speed(u) { return (175 + u.t.spe * .6) * 1.2; }
  target(u, r = RANGE) {
    let best = null, bd = r;
    for (const o of this.units) { if (o === u || o.dead || o.team === u.team || o.safe > this.t) continue; const d = d2(u, o) - (o === u.tgt ? 60 : 0); if (d < bd) { bd = d; best = o; } }
    return best;
  }
  // 양옆 버튼: 번갈아 누르면 많이 참
  tap(side, u = this.hero) {
    // 한 손으로 움직이며 다른 손으로 같은 쪽만 눌러도 조금 느리게 참
    const g = 3.4 + u.t.spe / 35; if (u.dead || this.over) return;
    u.gauge = Math.min(100, u.gauge + (side !== u.last ? g : g * .6)); u.last = side; u.mash = this.t;
    if (u.gauge >= 100 && u.tgt) this.fire(u);
  }
  fire(u) {
    const o = u.tgt; if (!o || o.dead) return;
    u.gauge = 0; u.cast = this.t; u.face = o.x < u.x ? -1 : 1;
    const boost = u.boost ? 2 : 1; u.boost = false;
    this.shots.push({ u, o, x: u.x + u.face * 40, y: u.y - 50 * u.size, type: u.t.skillType, boost, life: 2.2, a: Math.atan2(o.y - u.y, o.x - u.x) });
    this.events.push({ k: 'fire', u, boost });
  }
  usePower(u) {
    const p = u.power; if (!p || u.pow || u.boost || u.dead || this.over) return false;
    u.power = null; u.used = true; u.charge = 0;
    if (p === 'burst') u.boost = true;
    else {
      u.pow = { k: p, until: this.t + POWER[p] };
      if (p === 'giant') { u.max = u.t.hp * 1.5; u.hp *= 1.5; }
    }
    this.events.push({ k: 'power', u, p }); return true;
  }
  // n번째로 쓰러졌을 때 기다리는 시간
  wait(n) { const M = this.M; return Math.min(M.most || M.back, M.back + (M.more || 0) * (n - 1)); }
  hurt(o, v, by, m = 1, boost = 1) {
    if (o.dead) return; o.hp -= v; o.hurt = this.t; if (by) o.by = by;
    this.events.push({ k: 'hit', o, v: Math.round(v), m, by, boost });
    if (o.hp <= 0) {
      o.hp = 0; o.dead = true; o.gauge = 0; o.downs = (o.downs || 0) + 1; if (this.mode === 'last') o.rank = this.alive.length + 1;
      if (this.M.back) o.backAt = this.t + this.wait(o.downs);
      if (by && !by.dead) { by.kills++; by.hp = Math.min(by.max, by.hp + by.max * .3); }
      let n = 2 + Math.min(3, o.shells >> 1);
      if (this.mode === 'shell') { n = Math.ceil(o.shells / 2); o.shells -= n; }
      for (let i = 0; i < n; i++) { const q = { x: o.x + (this.rnd() - .5) * 130, y: o.y + (this.rnd() - .5) * 90 }; if (walkable(q)) this.shells.push(q); }
      this.events.push({ k: 'down', o, by });
    }
  }
  move(u, dx, dy, dt) {
    const l = Math.hypot(dx, dy); u.moving = l > .05; if (!u.moving) return;
    const s = this.speed(u) * Math.min(1, l) * dt, nx = dx / l, ny = dy / l;
    if (Math.abs(nx) > .2 && this.t - u.cast > .35) u.face = nx < 0 ? -1 : 1;
    // 벽에 닿으면 미끄러지듯 방향을 조금씩 틀어 봄
    for (const a of [0, .5, -.5, 1, -1, 1.45, -1.45]) {
      const c = Math.cos(a), n = Math.sin(a), q = { x: u.x + (nx * c - ny * n) * s, y: u.y + (nx * n + ny * c) * s };
      if (walkable(q)) { u.x = q.x; u.y = q.y; return; }
    }
  }
  // 다른 지역은 다리 중심선을 따라감
  way(u, g) {
    const a = u.region || this.nearRegion(u), b = this.nearRegion(g); if (a === b) return g;
    const direct = BRIDGE.some(e => e.includes(a) && e.includes(b)), via = REGION[direct ? b : 'plaza'], A = REGION[a];
    const dx = via.x - A.x, dy = via.y - A.y, L = Math.hypot(dx, dy), t = ((u.x - A.x) * dx + (u.y - A.y) * dy) / L, off = Math.abs((u.x - A.x) * dy - (u.y - A.y) * dx) / L;
    const ahead = clamp(t + (off > 50 ? 60 : 300), 0, L);
    return { x: A.x + dx / L * ahead, y: A.y + dy / L * ahead };
  }
  nearRegion(p) { let b = null, bd = 1e9; for (const k in REGION) { const d = Math.hypot((p.x - REGION[k].x) / REGION[k].w, (p.y - REGION[k].y) / REGION[k].h); if (d < bd) { bd = d; b = k; } } return b; }
  flag(k, p) { const r = REGION[k]; return Math.hypot((p.x - r.x) / FLAG.w, (p.y - r.y) / FLAG.h) < 1; }
  closest(u) { return this.humans.filter(h => !h.dead).sort((a, b) => d2(a, u) - d2(b, u))[0] || this.hero; }
  aim(u, o, out) {
    const c = REGION.plaza, sh = this.shells.reduce((b, s) => { const d = d2(u, s); return d < (b ? b.d : this.mode === 'shell' ? (u.human ? 1100 : this.lv.see) : 700) ? { s, d } : b; }, null);
    u.rush = false;
    if (out) { u.goal = c; return; }
    if (this.mode === 'endure' && !this.humans.includes(u)) { u.goal = this.closest(u); return; }
    if (sh && (!o || u.hp < u.max * .35 || (this.mode === 'shell' && sh.d < 420))) { u.goal = sh.s; u.rush = this.mode === 'shell' && !!o; if (this.mode !== 'land' || sh.d < 260) return; }
    if (this.mode === 'land') {
      // 가까운 남의 땅을 노리되, 우리 땅이 넘어가는 중이면 지키러 감. 동료와 겹치지 않게 조금씩 다른 곳
      let b = null, bd = 1e9;
      for (const k in REGION) { const L = this.land[k], mine = L.owner === u.team; if (mine && !(L.by && L.by !== u.team)) continue;
        const mates = this.units.filter(x => x !== u && !x.dead && x.team === u.team && x.post === k).length, d = d2(u, REGION[k]) * (mine ? .7 : 1) + mates * 500 + (k === u.post ? -500 : 0) + this.rnd() * 300; if (d < bd) { bd = d; b = k; } }
      u.post = b || u.team; const r = REGION[u.post];
      if (!this.flag(u.post, u)) { u.goal = { x: r.x + (this.rnd() - .5) * 260, y: r.y + (this.rnd() - .5) * 150 }; u.rush = !!o; } else u.goal = { x: u.x, y: u.y };
      return;
    }
    if (!o && (!u.goal || this.humans.includes(u.goal) || d2(u, u.goal) < 90 || this.rnd() < .03)) {
      const ks = Object.keys(REGION).filter(k => !this.tideOut(REGION[k])), r = REGION[ks[Math.floor(this.rnd() * ks.length)] || 'plaza'];
      u.goal = { x: r.x + (this.rnd() - .5) * r.w, y: r.y + (this.rnd() - .5) * r.h };
    }
  }
  bot(u, dt) {
    u.think -= dt;
    const c = REGION.plaza, o = u.tgt, out = Math.hypot(u.x - c.x, (u.y - c.y) / .6) > this.tide - 260;
    if (u.think <= 0) { u.think = .4 + this.rnd() * .5; if (this.rnd() < .25) u.side *= -1; this.aim(u, o, out); }
    let mx = 0, my = 0;
    if (o && !out) {
      const d = d2(u, o) || 1, nx = (o.x - u.x) / d, ny = (o.y - u.y) / d, weak = u.hp < u.max * .35;
      const pull = weak && this.mode !== 'endure' ? -.9 : d > 380 ? .8 : d < 230 ? -.6 : 0;
      mx = nx * pull - ny * u.side * .5; my = ny * pull + nx * u.side * .5;
      // 깃발 구역 안에서는 밖으로 나가지 않게 가운데로 당김
      if (this.mode === 'land' && u.post && this.flag(u.post, u)) { const r = REGION[u.post]; mx = mx * .6 + (r.x - u.x) / 260; my = my * .6 + (r.y - u.y) / 150; }
      // 한 상대에게 너무 몰리지 않게 둘째부터는 천천히 채움
      const crowd = this.units.filter(x => !x.dead && !x.human && x.tgt === o && x.id < u.id).length;
      u.gauge += dt * this.lv.fill * Math.sqrt(u.t.spe / 100) * (this.humans.some(h => h.human && h.team === u.team) ? this.lv.ally : 1) * (o.human && crowd > 0 ? this.lv.gang : 1);
      if (u.gauge >= 100) this.fire(u);
      if (u.power && u.hp < u.max * .65 && this.rnd() < dt * .7) this.usePower(u);
    }
    if (u.goal && (!o || out || u.rush)) { const g = this.way(u, u.goal), d = Math.hypot(g.x - u.x, g.y - u.y); if (d > 8) { mx = (g.x - u.x) / d; my = (g.y - u.y) / d; } else mx = my = 0; }
    this.move(u, mx * .88, my * .88, dt);
  }
  // 모드별 진행
  rules(dt) {
    const M = this.M;
    for (const u of this.units) if (u.dead && u.backAt && this.t >= u.backAt) {
      const p = this.near(this.mode === 'land' ? u.team : this.nearRegion(u));
      Object.assign(u, { x: p.x, y: p.y, hp: u.t.hp, max: u.t.hp, dead: false, backAt: 0, pow: null, boost: false, size: 1, safe: this.t + 2, region: null, goal: null, by: null, hurt: -9 }); this.events.push({ k: 'back', u });
    }
    if (this.mode === 'land') for (const k in REGION) {
      const L = this.land[k], n = {}; for (const u of this.units) if (!u.dead && this.flag(k, u)) n[u.team] = (n[u.team] || 0) + 1;
      const ts = Object.keys(n); L.many = ts.length > 1; this.score[L.owner] += dt;
      if (ts.length === 1 && ts[0] !== L.owner) {
        if (L.by !== ts[0]) { L.by = ts[0]; L.p = 0; }
        L.p += dt * (this.humans.some(h => h.human && h.team === ts[0]) ? 1 : this.lv.cap) * Math.min(1.6, 1 + (n[ts[0]] - 1) * .3) / CAP;
        if (L.p >= 1) { const from = L.owner; L.owner = ts[0]; L.by = null; L.p = 0; for (const u of this.units) if (!u.dead && u.team === ts[0] && this.flag(k, u)) u.flags = (u.flags || 0) + 1; this.events.push({ k: 'land', r: k, team: ts[0], from }); }
      } else if (ts.length < 2) { L.p = Math.max(0, L.p - dt / CAP); if (!L.p) L.by = null; }
    }
    if (this.mode === 'shell' && this.shells.length < 45 && (this.next = (this.next ?? 0) - dt) <= 0) { this.next = .9; const ks = Object.keys(REGION); this.shells.push(this.near(ks[Math.floor(this.rnd() * 5)])); }
    if (this.mode === 'endure') {
      const live = this.humans.filter(u => !u.dead), more = 1 + (this.humans.length - 1) * .6, want = Math.min(11, Math.round((2 + Math.floor(this.t / 15)) * more)), h = live[Math.floor(this.rnd() * live.length)] || this.hero; this.next = (this.next ?? 0) - dt;
      if (this.next <= 0 && this.alive.length - live.length < want) {
        this.next = 1.2 / more; let p, n = 0; do { p = this.near(this.nearRegion(h)); n++; } while (n < 30 && (d2(p, h) < 560 || d2(p, h) > 1100));
        this.units = this.units.filter(u => !u.dead || this.humans.includes(u) || this.t - u.hurt < 1);
        const u = this.add(this.pool[Math.floor(this.rnd() * this.pool.length)], p, false, 'foe'); u.id = ++this.nid;
        u.hp = u.max = u.t.hp * .55; u.power = null; this.events.push({ k: 'come', u });
      }
      if (this.shells.length < 30) this.shells.push(this.near(this.nearRegion(h)));
    }
    if (this.mode === 'last') { const a = this.alive; if (a.length <= 1 || this.humans.every(u => u.dead || !u.human)) this.end(); }
    else if (this.mode === 'endure') { if (this.humans.every(u => u.dead)) this.end(); }
    else if (this.t >= M.time || (M.goal && this.units.some(u => u.shells >= M.goal))) this.end();
  }
  end() { this.over = true; for (const u of this.humans) if (!u.rank) u.rank = this.place(u); this.events.push({ k: 'over' }); }
  // 지금 등수: 땅따먹기는 편끼리, 조개는 몬스터끼리
  place(h = this.hero) {
    if (this.mode === 'last') return h.rank || (h.dead ? this.alive.length + 1 : 1);
    if (this.mode === 'land') return 1 + Object.values(this.score).filter(v => v > this.score[h.team]).length;
    if (this.mode === 'shell') return 1 + this.units.filter(u => u.shells > h.shells).length;
    return 1;
  }
  step(dt, input) {
    if (this.over) return;
    if (input) this.hero.in = input;
    this.t += dt;
    for (const u of this.units) {
      if (u.dead) continue;
      u.tgt = this.target(u);
      u.region = regionAt(u) || u.region;
      if (u.pow && this.t >= u.pow.until) { if (u.pow.k === 'giant') { u.hp = Math.max(1, u.hp / 1.5); u.max = u.t.hp; } u.pow = null; this.events.push({ k: 'powerEnd', u }); }
      u.size += ((u.pow && u.pow.k === 'giant' ? 1.7 : 1) - u.size) * Math.min(1, dt * 6);
      if (u.human) {
        // 가득 차면 줄지 않고, 상대가 들어오는 순간 발사
        if (u.gauge >= 100) { if (u.tgt) this.fire(u); } else if (this.t - (u.mash ?? -9) > .35) u.gauge = Math.max(0, u.gauge - dt * 9);
        let { x, y } = u.in;
        // 연타하는 동안 손가락을 떼고 있으면 상대에게 알맞은 거리를 지키며 옆으로 천천히 돎
        if (!x && !y && u.tgt && this.t - (u.mash ?? -9) < .6) { const d = d2(u, u.tgt); const k = d > 360 ? .8 : d < 210 ? -.6 : 0, nx = (u.tgt.x - u.x) / d, ny = (u.tgt.y - u.y) / d; x = nx * k - ny * .35; y = ny * k + nx * .35; }
        this.move(u, x, y, dt);
        if (u.region && !u.seen.has(u.region)) { u.seen.add(u.region); this.events.push({ k: 'region', u, r: u.region }); }
      } else this.bot(u, dt);
      for (let i = this.shells.length; i--;) if (d2(u, this.shells[i]) < 58) { this.shells.splice(i, 1); u.shells++; if (u.used && !u.power && ++u.charge >= REFILL) { u.power = u.t.power; u.charge = 0; } u.hp = Math.min(u.max, u.hp + u.max * .07 * (1 + u.help * HELP.heal)); this.events.push({ k: 'shell', u }); }
      if (this.tideOut(u)) { const v = u.max * (.05 + clamp((this.t - 120) / 100, 0, 1) * .06) * dt; u.wet = this.t; u.acc = (u.acc || 0) + v; if (u.acc > u.max * .03) { this.hurt(u, u.acc, null); u.acc = 0; } }
    }
    for (let i = this.shots.length; i--;) {
      const s = this.shots[i], o = s.o; s.life -= dt;
      const ty = o.y - 45 * o.size, want = Math.atan2(ty - s.y, o.x - s.x); let da = want - s.a; da = Math.atan2(Math.sin(da), Math.cos(da));
      if (!o.dead) s.a += clamp(da, -2.1 * dt, 2.1 * dt);
      s.x += Math.cos(s.a) * 560 * dt; s.y += Math.sin(s.a) * 560 * dt;
      if (!o.dead && Math.hypot(s.x - o.x, (s.y - ty)) < 48 * o.size) { const r = this.damage(s.u, o); this.hurt(o, Math.max(1, r.v * s.boost * (o.human ? this.lv.hurt * (this.mode === 'endure' ? .8 + this.t / 300 : 1) : 1) * (.94 + this.rnd() * .12)), s.u, r.m, s.boost); this.shots.splice(i, 1); }
      else if (s.life <= 0) this.shots.splice(i, 1);
    }
    this.rules(dt);
  }
}
Object.assign(root, { LingoBattle: { Battle, REGION, BRIDGE, MOVE, LEVEL, MODE, FLAG, homeOf, helpOf, HELP, REFILL, regionAt, W, H, RANGE, BOTS, inRegion, walkable } });
})(typeof window === 'undefined' ? module.exports : window);
