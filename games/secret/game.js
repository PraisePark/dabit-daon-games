// 비밀! — 온이의 마피아 게임
// 구조: Game(진행 담당, 방장 기기에서만 돌아감) → viewFor(내 자리)로 화면 그리기
// 컴퓨터 모드 = 방장 혼자 + 컴퓨터 친구 7명, 온라인 = 방장 + 친구들(PeerJS) + 컴퓨터 친구
'use strict';
{
const $ = id => document.getElementById(id);
const R = n => Math.floor(Math.random() * n);
const pick = a => a[R(a.length)];
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = R(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const josa = (w, a, b) => { const c = w.charCodeAt(w.length - 1); return (c >= 0xAC00 && c <= 0xD7A3 && (c - 0xAC00) % 28) ? a : b; };

// ---------- 기본 정보 ----------
const ROLES = {
  mafia:   { n: '마피아', c: '#b46aff', cls: 'b-maf' },
  police:  { n: '경찰',   c: '#3ad0ff', cls: 'b-pol' },
  doctor:  { n: '의사',   c: '#4ef0a0', cls: 'b-doc' },
  citizen: { n: '시민',   c: '#ffa23a', cls: 'b-cit' },
};
const RKEYS = ['mafia', 'police', 'doctor', 'citizen'];
const BASE = { mafia: 30, police: 60, doctor: 75, citizen: 80 };      // 온이가 정한 나올 확률
const POOL = ['mafia', 'mafia', 'police', 'doctor', 'citizen', 'citizen', 'citizen', 'citizen']; // 8명
const FACES = [
  { n: '주황이', img: 'citizen-idle', f: '' },
  { n: '초록이', img: 'friend1', f: '' },
  { n: '분홍이', img: 'friend2', f: '' },
  { n: '하늘이', img: 'friend3', f: '' },
  { n: '노랑이', img: 'friend4', f: '' },
  { n: '보라',   img: 'friend2', f: 'hue-rotate(230deg)' },
  { n: '민트',   img: 'friend1', f: 'hue-rotate(70deg)' },
  { n: '빨강이', img: 'friend4', f: 'hue-rotate(-60deg) saturate(1.3)' },
];
const T = { reveal: 4500, night: 15000, morning: 5500, talk: 30000, vote: 20000, result: 5000 };
const PRICE = 50, MAXB = 25, LIFE_PRICE = 500;

// ---------- 저장 ----------
const SAVE_KEY = 'bimil-v1';
let S = { coins: 100, bonus: { mafia: 0, police: 0, doctor: 0, citizen: 0 }, life: 0, paid: {} };
try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); if (s) S = Object.assign(S, s); } catch (e) {}
const save = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} };

// 확률: 온이 숫자를 비율로 100%로 맞추고, 상점 보너스를 더한 뒤 나머지를 비율대로 줄이기
function probs(bonus) {
  const tot = RKEYS.reduce((s, k) => s + BASE[k], 0);
  const base = {}; RKEYS.forEach(k => base[k] = BASE[k] / tot * 100);
  const boosted = RKEYS.filter(k => bonus && bonus[k] > 0);
  const out = {};
  let used = 0; boosted.forEach(k => { out[k] = Math.min(100, base[k] + bonus[k]); used += out[k]; });
  if (used > 100) { boosted.forEach(k => out[k] = out[k] / used * 100); used = 100; }
  const rest = RKEYS.filter(k => !boosted.includes(k)), restBase = rest.reduce((s, k) => s + base[k], 0);
  rest.forEach(k => out[k] = restBase ? base[k] / restBase * (100 - used) : 0);
  return out;
}
function weighted(p, allowed) {
  const ks = allowed.filter((k, i) => allowed.indexOf(k) === i);
  let tot = ks.reduce((s, k) => s + (p[k] || 0.01), 0), r = Math.random() * tot;
  for (const k of ks) { r -= (p[k] || 0.01); if (r <= 0) return k; }
  return ks[ks.length - 1];
}

// ---------- 소리 (직접 합성) ----------
let AC = null;
function tone(f, d = 0.12, type = 'sine', v = 0.12, delay = 0) {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const t = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + d);
    o.connect(g); g.connect(AC.destination); o.start(t); o.stop(t + d + 0.02);
  } catch (e) {}
}
const SFX = {
  tap: () => tone(660, 0.07, 'triangle', 0.08),
  night: () => [392, 330, 262].forEach((f, i) => tone(f, 0.35, 'sine', 0.1, i * 0.18)),
  morning: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.25, 'triangle', 0.1, i * 0.1)),
  card: () => [440, 554, 659, 880].forEach((f, i) => tone(f, 0.18, 'square', 0.05, i * 0.08)),
  chat: () => tone(880, 0.06, 'sine', 0.06),
  vote: () => tone(330, 0.12, 'square', 0.06),
  out: () => [300, 220, 160].forEach((f, i) => tone(f, 0.25, 'sawtooth', 0.06, i * 0.12)),
  save: () => [660, 880, 1320].forEach((f, i) => tone(f, 0.2, 'sine', 0.1, i * 0.08)),
  win: () => [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.3, 'triangle', 0.1, i * 0.12)),
  lose: () => [392, 349, 311, 262].forEach((f, i) => tone(f, 0.35, 'triangle', 0.08, i * 0.16)),
};

// =====================================================================
//  게임 진행 (방장 기기에서만)
// =====================================================================
class Game {
  constructor(humans, onChange) {
    // humans: [{key, seat, bonus, life, face}]  key: 'local' 또는 친구 연결 id
    this.onChange = onChange;
    this.id = Date.now().toString(36) + R(1e6).toString(36);
    this.day = 1; this.chat = []; this.ann = ''; this.annSub = ''; this.tally = null; this.over = null;
    const pool = POOL.slice(), seats = [];
    // 사람 역할 먼저 (확률대로)
    const hs = shuffle(humans.slice());
    for (const h of hs) {
      const role = weighted(probs(h.bonus), pool); pool.splice(pool.indexOf(role), 1);
      seats[h.seat] = { role, human: h.key, life: h.life ? 1 : 0 };
    }
    shuffle(pool);
    this.p = FACES.map((f, i) => {
      const s = seats[i] || { role: pool.pop(), human: null, life: 0 };
      return { i, name: f.n, img: f.img, f: f.f, role: s.role, orig: s.role, human: s.human, life: s.life, lifeUsed: false, alive: true, conv: false, shown: false };
    });
    this.sus = this.p.map(() => this.p.map(() => Math.random()));  // 컴퓨터 친구들의 의심 점수
    this.checks = this.p.map(() => ({}));                           // 경찰 결과
    this.blame = this.p.map(() => 0);                              // 마피아라고 지목받은 수
    this.setPhase('reveal');
  }
  get alive() { return this.p.filter(x => x.alive); }
  humanAlive() { return this.p.some(x => x.alive && x.human); }
  dur(ph) { const fast = !this.humanAlive(); return fast ? { night: 2500, talk: 7000, vote: 2500, morning: 3500, result: 3500 }[ph] || T[ph] : T[ph]; }
  setPhase(ph) {
    clearTimeout(this.timer); (this.talkTimers || []).forEach(clearTimeout); this.talkTimers = [];
    this.phase = ph; this.deadline = Date.now() + this.dur(ph);
    if (ph === 'night') this.startNight();
    if (ph === 'talk') this.startTalk();
    if (ph === 'vote') this.startVote();
    this.timer = setTimeout(() => this.next(), this.dur(ph));
    this.emit();
  }
  emit() { this.onChange && this.onChange(this); }
  say(from, text, sys) { this.chat.push({ from, text, sys: !!sys, t: Date.now() }); if (this.chat.length > 40) this.chat.shift(); }
  next() {
    const ph = this.phase;
    if (ph === 'reveal') return this.setPhase('night');
    if (ph === 'night') { this.resolveNight(); return this.setPhase('morning'); }
    if (ph === 'morning') return this.win() || this.setPhase('talk');
    if (ph === 'talk') return this.setPhase('vote');
    if (ph === 'vote') { this.resolveVote(); return this.setPhase('result'); }
    if (ph === 'result') { if (this.win()) return; this.day++; return this.setPhase('night'); }
  }
  // ----- 밤 -----
  startNight() {
    this.acts = {}; this.ann = '밤이 되었습니다. 모두 눈을 감아요…'; this.annSub = ''; this.tally = null;
    this.say(-1, `🌙 ${this.day}번째 밤이 되었어요`, true);
    const al = this.alive;
    for (const x of al) {
      if (x.human) continue;
      if (x.role === 'police') { const c = al.filter(y => y !== x && !(y.i in this.checks[x.i])); if (c.length) this.acts[x.i] = pick(c).i; }
      if (x.role === 'doctor') this.acts[x.i] = Math.random() < 0.3 ? x.i : pick(al).i;
    }
    this.mafiaPick = null; this.mafiaBy = null;
  }
  aiMafiaTarget() {
    const c = this.alive.filter(y => y.role !== 'mafia'); if (!c.length) return null;
    // 마피아를 의심한 친구를 더 노려요
    const w = c.map(y => 1 + this.p.filter(m => m.role === 'mafia').reduce((s, m) => s + Math.max(0, this.sus[y.i] ? this.accused(y.i, m.i) : 0), 0) * 2);
    let tot = w.reduce((a, b) => a + b, 0), r = Math.random() * tot;
    for (let k = 0; k < c.length; k++) { r -= w[k]; if (r <= 0) return c[k].i; }
    return c[0].i;
  }
  accused(a, b) { return (this.acc && this.acc[a] && this.acc[a][b]) || 0; }
  needsAct(x) { return x.alive && x.human && x.role !== 'citizen'; }
  input(key, a) {
    const me = this.p.find(x => x.human === key); if (!me) return;
    const t = this.p[a.t];
    if (a.type === 'act' && this.phase === 'night' && me.alive && t && t.alive) {
      if (me.role === 'mafia' && t.role !== 'mafia') { this.mafiaPick = t.i; this.mafiaBy = me.i; this.acts[me.i] = t.i; }
      else if (me.role === 'police' && t !== me) this.acts[me.i] = t.i;
      else if (me.role === 'doctor') this.acts[me.i] = t.i;
      else return;
      if (this.p.filter(x => this.needsAct(x)).every(x => x.i in this.acts)) { clearTimeout(this.timer); this.deadline = Date.now() + 1500; this.timer = setTimeout(() => this.next(), 1500); }
      this.emit();
    }
    if (a.type === 'say' && this.phase === 'talk' && me.alive && t && ROLES[a.r]) {
      me.said = (me.said || 0); if (me.said >= 3) return; me.said++;
      this.statement(me.i, t.i, a.r); this.emit();
    }
    if (a.type === 'ready' && this.phase === 'talk' && me.alive) {
      me.ready = true;
      if (this.p.filter(x => x.alive && x.human).every(x => x.ready)) { clearTimeout(this.timer); this.next(); }
      else this.emit();
    }
    if (a.type === 'vote' && this.phase === 'vote' && me.alive && t && t.alive && t !== me) {
      this.votes[me.i] = t.i;
      if (this.p.filter(x => x.alive && x.human).every(x => x.i in this.votes)) { clearTimeout(this.timer); this.deadline = Date.now() + 1200; this.timer = setTimeout(() => this.next(), 1200); }
      this.emit();
    }
  }
  resolveNight() {
    const al = this.alive;
    let target = this.mafiaPick;
    if (target == null && al.some(x => x.role === 'mafia')) target = this.aiMafiaTarget();
    const doc = al.find(x => x.role === 'doctor'), saved = doc ? this.acts[doc.i] : null;
    const pol = al.find(x => x.role === 'police');
    if (pol && this.acts[pol.i] != null) { const c = this.p[this.acts[pol.i]]; this.checks[pol.i][c.i] = c.role === 'mafia'; if (c.role === 'mafia') { this.sus[pol.i][c.i] = 100; } else this.sus[pol.i][c.i] = -100; }
    this.lastPol = pol ? { by: pol.i, t: this.acts[pol.i] } : null;
    this.morningEvt = null;
    if (target == null) { this.ann = '아침이 밝았습니다! 어젯밤엔 아무 일도 없었어요.'; }
    else {
      const t = this.p[target];
      if (saved === target) { this.ann = '아침이 밝았습니다! 의사가 누군가를 살렸어요! 💚'; this.morningEvt = 'save'; }
      else if (t.life) { t.life = 0; t.lifeUsed = true; this.ann = `아침이 밝았습니다! ${t.name}의 ❤️ 목숨이 지켜 줬어요!`; this.morningEvt = 'life'; }
      else if (t.role === 'police' || t.role === 'doctor') { t.role = 'citizen'; t.conv = true; this.ann = '아침이 밝았습니다! 누군가 시민이 되었어요!'; this.morningEvt = 'conv'; this.convIdx = t.i; }
      else { t.alive = false; this.ann = `아침이 밝았습니다! 어젯밤 ${t.name}${josa(t.name, '이', '가')} 아웃됐어요.`; this.morningEvt = 'out'; this.outIdx = t.i; }
    }
    this.say(-1, '☀️ ' + this.ann.replace('아침이 밝았습니다! ', ''), true);
  }
  // ----- 토론 -----
  startTalk() {
    this.ann = '토론 시간! 친구를 누르고 "○○는 경찰인 거 같아" 하고 말해 봐요.';
    this.acc = this.acc || this.p.map(() => this.p.map(() => 0));
    this.p.forEach(x => { x.said = 0; x.ready = false; });
    const span = this.dur('talk') - 3000;
    for (const x of this.alive.filter(x => !x.human)) {
      const n = Math.random() < 0.55 ? 2 : 1;
      for (let k = 0; k < n; k++) this.talkTimers.push(setTimeout(() => { if (this.phase === 'talk' && x.alive) { this.aiSpeak(x); this.emit(); } }, 1500 + Math.random() * span));
    }
  }
  aiSpeak(x) {
    const others = this.alive.filter(y => y !== x); if (!others.length) return;
    let t, r;
    const known = Object.entries(this.checks[x.i]).find(([k, v]) => v && this.p[k].alive);
    if (x.role === 'police' && known) { t = +known[0]; r = 'mafia'; }
    else if (x.role === 'mafia') {
      const partner = others.find(y => y.role === 'mafia');
      const ch = Math.random();
      if (partner && ch < 0.2) { t = partner.i; r = 'citizen'; }
      else { const c = others.filter(y => y.role !== 'mafia'); t = (c.length ? pick(c) : pick(others)).i; r = ch < 0.8 ? 'mafia' : pick(['police', 'doctor']); }
    } else {
      const top = others.slice().sort((a, b) => this.sus[x.i][b.i] - this.sus[x.i][a.i]);
      if (Math.random() < 0.7) { t = top[0].i; r = 'mafia'; }
      else { t = top[top.length - 1].i; r = Math.random() < 0.7 ? 'citizen' : pick(['police', 'doctor']); }
    }
    this.statement(x.i, t, r);
  }
  statement(a, b, r) {
    const A = this.p[a], B = this.p[b];
    this.say(a, `${B.name}${josa(B.name, '은', '는')} ${ROLES[r].n}인 거 같아`);
    if (r === 'mafia') { this.blame[b]++; this.acc[a][b]++; }
    for (const x of this.p) {
      if (x.human || !x.alive || x.i === a || x.i === b) continue;
      if (Math.abs(this.sus[x.i][b]) >= 100) continue;          // 확실히 아는 건 안 바뀜
      const trust = 1 - Math.min(0.8, Math.max(0, this.sus[x.i][a]) / 6);
      this.sus[x.i][b] += (r === 'mafia' ? 1.5 : -0.7) * trust;
    }
  }
  // ----- 투표 -----
  startVote() {
    this.votes = {}; this.ann = '투표 시간! 마피아라고 생각하는 친구를 골라요.';
    const al = this.alive;
    for (const x of al) {
      if (x.human) continue;
      let c = al.filter(y => y !== x);
      if (x.role === 'mafia') { const nm = c.filter(y => y.role !== 'mafia'); if (nm.length) c = nm; c = c.slice().sort((a, b) => this.blame[b.i] - this.blame[a.i]); this.votes[x.i] = (Math.random() < 0.7 ? c[0] : pick(c)).i; }
      else { c = c.slice().sort((a, b) => this.sus[x.i][b.i] - this.sus[x.i][a.i]); this.votes[x.i] = (Math.random() < 0.8 ? c[0] : pick(c)).i; }
    }
  }
  resolveVote() {
    const cnt = this.p.map(() => 0);
    Object.values(this.votes).forEach(t => cnt[t]++);
    const mx = Math.max(...cnt), top = cnt.map((c, i) => c === mx ? i : -1).filter(i => i >= 0);
    this.tally = cnt;
    this.resIdx = null; this.resEvt = null;
    if (mx === 0 || top.length > 1) { this.ann = '표가 똑같아서 아무도 아웃되지 않았어요!'; this.resEvt = 'tie'; }
    else {
      const t = this.p[top[0]];
      this.resIdx = t.i;
      if (t.life) { t.life = 0; t.lifeUsed = true; this.ann = `${t.name}${josa(t.name, '이', '가')} 표를 가장 많이 받았지만 ❤️ 목숨이 지켜 줬어요!`; this.resEvt = 'life'; }
      else { t.alive = false; t.shown = true; this.ann = `${t.name}${josa(t.name, '이', '가')} 아웃! ${t.name}${josa(t.name, '은', '는')} ${ROLES[t.orig].n}${t.conv ? '(시민이 됨)' : ''}였어요!`; this.resEvt = t.orig === 'mafia' ? 'mafia' : 'out'; }
    }
    this.say(-1, '🗳 ' + this.ann, true);
  }
  win() {
    const al = this.alive, m = al.filter(x => x.role === 'mafia').length, o = al.length - m;
    let w = null;
    if (m === 0) w = 'town'; else if (m >= o) w = 'mafia';
    if (!w) return false;
    clearTimeout(this.timer); (this.talkTimers || []).forEach(clearTimeout);
    this.over = w; this.phase = 'over'; this.p.forEach(x => x.shown = true);
    this.ann = w === 'town' ? '시민 팀 승리! 마피아를 모두 찾았어요!' : '마피아 팀 승리! 마피아가 마을을 차지했어요!';
    this.emit(); return true;
  }
  stop() { clearTimeout(this.timer); (this.talkTimers || []).forEach(clearTimeout); this.onChange = null; }
  // ----- 화면에 보낼 정보 (내 자리 기준, 다른 친구 역할은 숨김) -----
  viewFor(key) {
    const me = this.p.find(x => x.human === key);
    const mi = me ? me.i : -1;
    return {
      id: this.id, phase: this.phase, day: this.day, left: Math.max(0, this.deadline - Date.now()), me: mi,
      role: me ? me.role : null, orig: me ? me.orig : null, conv: me ? me.conv : false, alive: me ? me.alive : false,
      life: me ? me.life : 0, lifeUsed: me ? me.lifeUsed : false, said: me ? (me.said || 0) : 0, ready: me ? !!me.ready : false,
      ann: this.ann, over: this.over, evt: this.phase === 'morning' ? this.morningEvt : this.phase === 'result' ? this.resEvt : null,
      myAct: me && this.acts ? this.acts[mi] : null, myVote: me && this.votes ? this.votes[mi] : null,
      mafiaPick: me && me.role === 'mafia' ? this.mafiaPick : null,
      checks: me && me.orig === 'police' ? this.checks[mi] : null,
      tally: this.phase === 'result' ? this.tally : null,
      players: this.p.map(x => ({
        i: x.i, name: x.name, img: x.img, f: x.f, alive: x.alive, human: !!x.human,
        role: (x.shown || x.i === mi || (me && me.orig === 'mafia' && x.orig === 'mafia')) ? x.orig : null,
        conv: x.i === mi ? x.conv : (x.shown ? x.conv : false),
        voted: this.phase === 'vote' && this.votes ? (x.i in this.votes) : false,
      })),
      chat: this.chat.slice(-30).map(c => ({ from: c.from, text: c.text, sys: c.sys })),
    };
  }
}

// =====================================================================
//  화면
// =====================================================================
let mode = null;      // 'cpu' | 'host' | 'client'
let game = null, view = null, deadline = 0, sel = null, lastId = null, lastPhase = null, chatN = 0;
const show = id => { document.querySelectorAll('.scr').forEach(s => s.classList.toggle('on', s.id === id)); };
const toast = (t, ms = 2200) => { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => e.classList.remove('on'), ms); };
const popup = html => { $('pop-in').innerHTML = html; $('pop').classList.add('on'); };
const unpop = () => $('pop').classList.remove('on');
$('pop').addEventListener('click', e => { if (e.target.id === 'pop') unpop(); });

function refreshHome() {
  $('h-coin').textContent = '🪙 ' + S.coins; $('h-life').hidden = !S.life;
}
refreshHome();

// ---------- 상점 ----------
function renderShop() {
  const p = probs(S.bonus);
  $('s-coin').textContent = '🪙 ' + S.coins;
  $('shop').innerHTML = RKEYS.map(k => `<div style="--c:${ROLES[k].c}"><img src="img/${k}-idle.webp" alt="">${ROLES[k].n}<div class="pct">${Math.round(p[k])}%</div><div class="bon">${S.bonus[k] ? '+' + S.bonus[k] + '% 올림' : ''}</div><button class="${ROLES[k].cls}" data-buy="${k}" ${S.bonus[k] >= MAXB || S.coins < PRICE ? 'disabled' : ''}>+5% 🪙${PRICE}</button></div>`).join('');
  $('b-life').disabled = S.life >= 1 || S.coins < LIFE_PRICE;
  $('b-life').textContent = S.life ? '가지고 있어요' : '🪙' + LIFE_PRICE;
}
$('shop').addEventListener('click', e => {
  const b = e.target.closest('[data-buy]'); if (!b) return; const k = b.dataset.buy;
  if (S.coins < PRICE || S.bonus[k] >= MAXB) return;
  S.coins -= PRICE; S.bonus[k] += 5; save(); SFX.card(); renderShop();
});
$('b-life').onclick = () => { if (S.life || S.coins < LIFE_PRICE) return; S.coins -= LIFE_PRICE; S.life = 1; save(); SFX.save(); toast('❤️ 목숨을 샀어요! 다음 판에 들고 가요.'); renderShop(); };

// ---------- 공통 버튼 ----------
document.addEventListener('click', e => {
  if (e.target.closest('button')) SFX.tap();
  if (e.target.closest('[data-home]')) { leaveNet(); refreshHome(); show('home'); }
  if (e.target.closest('[data-online]')) show('online');
  if (e.target.closest('[data-hub]')) { if (/github\.io$/.test(location.hostname)) location.href = '../../'; else location.href = 'https://praisepark.github.io/dabit-daon-games/'; }
});
$('b-shop').onclick = () => { renderShop(); show('shopscr'); };
$('b-help').onclick = () => popup(`<h2>규칙</h2><p style="text-align:left;line-height:1.6">
🎲 사회자가 역할을 랜덤으로 나눠 줘요. (마피아 2, 경찰 1, 의사 1, 시민 4)<br>
🌙 <b>밤</b>: 마피아는 한 명 죽이기, 경찰은 정체 알기, 의사는 살리기. 친구 카드를 눌러요.<br>
☀️ <b>아침</b>: 사회자가 발표해요. 경찰·의사는 죽으면 시민이 돼요.<br>
💬 <b>토론</b>: 친구를 누르고 역할 버튼 → "○○는 경찰인 거 같아"<br>
🗳 <b>투표</b>: 표를 가장 많이 받은 친구가 아웃!<br>
🏆 마피아를 다 찾으면 시민 팀, 마피아 수가 남은 친구 수와 같아지면 마피아 팀 승리.<br>
🪙 이기면 100, 지면 30. 상점에서 확률 +5%, ❤️목숨(500)을 살 수 있어요.</p><button onclick="document.getElementById('pop').classList.remove('on')">알겠어요!</button>`);

// ---------- 컴퓨터와 하기 ----------
$('b-cpu').onclick = () => { mode = 'cpu'; startGame([{ key: 'local', seat: 0, bonus: S.bonus, life: S.life }]); };
function startGame(humans) {
  if (game) game.stop();
  game = new Game(humans, g => {
    if (mode === 'host') net.broadcastViews(g);
    onView(g.viewFor('local'));
  });
}
$('b-quit').onclick = () => popup(`<h2>그만할까요?</h2><p>지금 그만하면 코인을 받지 못해요.</p><div class="row2"><button class="b-dim" onclick="document.getElementById('pop').classList.remove('on')">계속하기</button><button class="b-red" id="b-quityes">그만하기</button></div>`);
document.addEventListener('click', e => { if (e.target.id === 'b-quityes') { unpop(); if (game) game.stop(); game = null; leaveNet(); refreshHome(); show('home'); } });

// 보내기: 방장은 바로 처리, 친구는 방장에게 전송
function send(a) { if (mode === 'client') net.send({ type: 'in', a }); else if (game) game.input('local', a); }

// ---------- 게임 화면 그리기 ----------
function onView(v) {
  const first = v.id !== lastId;
  if (first) { lastId = v.id; lastPhase = null; chatN = 0; sel = null; startOfGame(v); }
  view = v; deadline = Date.now() + v.left;
  if (v.phase !== lastPhase) { phaseEnter(v); lastPhase = v.phase; }
  renderGame();
}
function startOfGame(v) {
  // 상점 보너스는 이번 판에 썼으니 지우기
  S.bonus = { mafia: 0, police: 0, doctor: 0, citizen: 0 }; save();
  show('game'); unpop();
}
function phaseEnter(v) {
  sel = null;
  document.body.classList.toggle('day', ['morning', 'talk', 'vote', 'result'].includes(v.phase));
  if (v.phase === 'reveal') {
    SFX.card();
    popup(`<div class="reveal"><h2>너는 <span style="color:${ROLES[v.role].c}">${ROLES[v.role].n}</span>!</h2><img src="img/${v.role}-idle.webp" alt=""><p>${roleTip(v.role)}</p>${v.role === 'mafia' ? `<p>짝꿍 마피아: <b style="color:#d8b8ff">${v.players.filter(p => p.role === 'mafia' && p.i !== v.me).map(p => esc(p.name)).join(', ')}</b></p>` : ''}${v.life ? '<p>❤️ 목숨을 들고 왔어요!</p>' : ''}</div>`);
  } else unpop();
  if (v.phase === 'night') SFX.night();
  if (v.phase === 'morning') { SFX.morning(); if (v.evt === 'save' || v.evt === 'life') SFX.save(); if (v.evt === 'out') SFX.out(); if (v.conv && v.evt === 'conv') toast('😮 마피아에게 당해서 시민이 되었어요! 능력은 없어졌어요.', 3500); if (v.lifeUsed && v.evt === 'life') toast('❤️ 내 목숨이 지켜 줬어요!', 3000); }
  if (v.phase === 'result') { if (v.evt === 'mafia') SFX.win(); else if (v.evt === 'out') SFX.out(); }
  if (v.phase === 'over') gameOver(v);
}
const roleTip = r => ({ mafia: '밤마다 한 명을 골라 죽이기! 정체를 들키지 마요.', police: '밤마다 한 명을 돋보기로 비춰서 정체를 알아내요.', doctor: '밤마다 한 명을 골라 살려요. 나 자신도 돼요.', citizen: '능력은 없지만 토론과 투표로 마피아를 찾아요!' }[r]);

function artFor(v) {
  if (v.phase === 'over') return v.over === 'town' ? 'citizen-skill' : 'mafia-skill';
  if (!v.alive) return v.orig + '-hit';
  if (v.phase === 'reveal') return 'host-skill';
  if (v.phase === 'night') return v.role === 'citizen' ? 'citizen-hit' : v.role + '-skill';
  if (v.phase === 'morning') return 'host-hit';
  if (v.phase === 'talk') return v.role + '-idle';
  if (v.phase === 'vote') return 'citizen-skill';
  if (v.phase === 'result') return v.evt === 'mafia' ? 'mafia-hit' : 'host-hit';
  return 'host-idle';
}
function hintFor(v) {
  if (v.phase === 'over') return '';
  if (!v.alive) return '👻 나는 아웃됐어요. 친구들이 어떻게 하는지 구경해요.';
  if (v.phase === 'reveal') return '사회자가 역할 카드를 나눠 주고 있어요…';
  if (v.phase === 'night') {
    if (v.role === 'citizen') return v.conv ? '시민이 되어서 능력이 없어요. 눈 감고 기다려요 (Zzz)' : '시민은 능력이 없어요. 눈 감고 기다려요 (Zzz)';
    if (v.myAct != null) return `✅ ${esc(v.players[v.myAct].name)}${josa(v.players[v.myAct].name, '을', '를')} 골랐어요. 다른 친구를 누르면 바꿀 수 있어요.`;
    return { mafia: '🔪 누구를 죽일까? 친구 카드를 눌러요.', police: '🔍 누구 정체를 알아볼까? 친구 카드를 눌러요.', doctor: '💚 누구를 살릴까? 친구 카드를 눌러요.' }[v.role];
  }
  if (v.phase === 'talk') return v.said >= 3 ? '3번 다 말했어요! 친구들 말을 잘 들어 봐요.' : `친구를 누르고 역할을 골라 말해요 (${3 - v.said}번 남음)`;
  if (v.phase === 'vote') return v.myVote != null ? `🗳 ${esc(v.players[v.myVote].name)}에게 투표했어요. 바꿀 수 있어요.` : '마피아라고 생각하는 친구를 누르고 투표해요.';
  if (v.phase === 'result') return '';
  return '';
}
function renderGame() {
  const v = view; if (!v) return;
  const P = { reveal: '🎲 역할 뽑기', night: `🌙 밤 ${v.day}`, morning: `☀️ 아침 ${v.day}`, talk: '💬 토론', vote: '🗳 투표', result: '📢 결과', over: '🏁 끝' };
  $('g-phase').textContent = P[v.phase] || '';
  const rc = ROLES[v.role] || ROLES.citizen;
  $('g-role').innerHTML = `내 역할: <span style="color:${rc.c}">${rc.n}</span>${v.conv ? ' (경찰·의사였음)' : ''}`;
  $('g-life').hidden = !v.life;
  const art = 'img/' + artFor(v) + '.webp';
  if (!$('g-art').src.endsWith(art)) $('g-art').src = art;
  let annSub = '';
  if (v.phase === 'night' && v.role === 'mafia' && v.mafiaPick != null) annSub = `<small>마피아 팀이 고른 친구: ${esc(v.players[v.mafiaPick].name)}</small>`;
  if (v.checks && (v.phase === 'morning' || v.phase === 'talk' || v.phase === 'vote')) {
    const ks = Object.keys(v.checks); if (ks.length) annSub += `<small>🔍 내가 알아낸 것: ${ks.map(k => `${esc(v.players[k].name)} = ${v.checks[k] ? '<b style="color:#8a2ad0">마피아!</b>' : '마피아 아님'}`).join(', ')}</small>`;
  }
  $('g-ann').innerHTML = esc(v.ann) + annSub;
  // 채팅
  const ch = $('g-chat');
  if (v.chat.length !== chatN || ch.childElementCount === 0) {
    if (v.chat.length > chatN && chatN) SFX.chat();
    chatN = v.chat.length;
    ch.innerHTML = v.chat.map(c => c.sys ? `<div class="msg sys">${esc(c.text)}</div>` : `<div class="msg ${c.from === v.me ? 'me' : ''}"><b>${c.from === v.me ? '나' : esc(v.players[c.from].name)}</b>: ${esc(c.text)}</div>`).join('');
    ch.scrollTop = ch.scrollHeight;
  }
  // 자리
  $('g-seats').innerHTML = v.players.map(p => {
    const can = canPick(v, p);
    const cls = ['seat', p.i === v.me ? 'me' : '', p.alive ? '' : 'out', can ? 'can' : '', (sel === p.i || (v.phase === 'night' && v.myAct === p.i) || (v.phase === 'vote' && v.myVote === p.i)) ? 'pick' : ''].join(' ');
    const r = p.role ? ROLES[p.role] : null;
    const tag = r ? `<span class="tag" style="background:${r.c}">${r.n}${p.conv ? '→시민' : ''}</span>` : '';
    const vc = v.tally && v.tally[p.i] ? `<span class="vc">${v.tally[p.i]}</span>` : '';
    const voted = p.voted && p.alive ? '<span class="heart" title="투표함">✋</span>' : (p.i === v.me && v.life ? '<span class="heart">❤️</span>' : '');
    return `<button class="${cls}" data-seat="${p.i}" ${can ? '' : 'aria-disabled="true"'} style="">${vc}${voted}<img src="img/${p.img}.webp" style="filter:${p.f || 'none'}" alt="">${tag}${p.i === v.me ? '나' : esc(p.name)}${p.human && p.i !== v.me ? ' 🙂' : ''}${p.alive ? '' : '<span class="bad">❌</span>'}</button>`;
  }).join('');
  $('g-hint').innerHTML = hintFor(v);
  // 아래 버튼
  let bar = '';
  if (v.phase === 'talk' && v.alive) bar = `<button class="b-dim" id="b-ready" ${v.ready ? 'disabled' : ''}>${v.ready ? '친구들 기다리는 중…' : '투표하러 가기 ▶'}</button>`;
  if (v.phase === 'vote' && v.alive && sel != null && sel !== v.myVote) bar = `<button class="b-maf" id="b-vote">${esc(v.players[sel].name)}에게 투표!</button>`;
  if (v.phase === 'over') bar = '';
  $('g-bar').innerHTML = bar;
}
function canPick(v, p) {
  if (!v.alive || !p.alive) return false;
  if (v.phase === 'night') { if (v.role === 'mafia') return p.role !== 'mafia'; if (v.role === 'police') return p.i !== v.me; if (v.role === 'doctor') return true; return false; }
  if (v.phase === 'talk') return p.i !== v.me && v.said < 3;
  if (v.phase === 'vote') return p.i !== v.me;
  return false;
}
// 시간 표시
setInterval(() => { if (!view || view.phase === 'over') { $('g-time').textContent = '⏱ -'; return; } $('g-time').textContent = '⏱ ' + Math.max(0, Math.ceil((deadline - Date.now()) / 1000)); }, 250);

$('g-seats').addEventListener('click', e => {
  const b = e.target.closest('[data-seat]'); if (!b || !view) return;
  const p = view.players[+b.dataset.seat]; if (!canPick(view, p)) return;
  if (view.phase === 'night') { send({ type: 'act', t: p.i }); return; }
  if (view.phase === 'vote') { sel = p.i; renderGame(); return; }
  if (view.phase === 'talk') {
    popup(`<h2>${esc(p.name)}${josa(p.name, '은', '는')}…</h2><img src="img/${p.img}.webp" style="width:120px;border-radius:14px;filter:${p.f || 'none'}" alt=""><div class="rolebtns">${RKEYS.map(k => `<button class="${ROLES[k].cls}" data-say="${k}" data-t="${p.i}">${ROLES[k].n}</button>`).join('')}</div><p>인 거 같아!</p>`);
  }
});
document.addEventListener('click', e => {
  const s = e.target.closest('[data-say]'); if (s) { unpop(); send({ type: 'say', t: +s.dataset.t, r: s.dataset.say }); return; }
  if (e.target.id === 'b-ready') send({ type: 'ready' });
  if (e.target.id === 'b-vote' && sel != null) { send({ type: 'vote', t: sel }); SFX.vote(); }
  if (e.target.id === 'b-again') again();
  if (e.target.id === 'b-gohome') { unpop(); if (game) game.stop(); game = null; leaveNet(); refreshHome(); show('home'); }
});

// ---------- 게임 끝 ----------
function gameOver(v) {
  const me = v.players[v.me];
  const myTeam = v.orig === 'mafia' ? 'mafia' : 'town', win = v.over === myTeam;
  const gain = win ? 100 : 30;
  if (!S.paid[v.id]) {
    S.paid = { [v.id]: 1 }; S.coins += gain;
    if (v.lifeUsed) S.life = 0;
    save();
  }
  win ? SFX.win() : SFX.lose();
  const isHostish = mode !== 'client';
  popup(`<div class="over"><h2>${v.over === 'town' ? '🏆 시민 팀 승리!' : '🎩 마피아 팀 승리!'}</h2><p style="font-size:22px;color:#fff">${win ? '우리 팀이 이겼어요! 🎉' : '아쉽게 졌어요…'} <span style="color:#ffc21a">🪙 +${gain}</span></p>
  <div class="grid">${v.players.map(p => `<div style="--c:${ROLES[p.role].c}"><img src="img/${p.img}.webp" style="filter:${p.f || 'none'}" alt="">${p.i === v.me ? '나' : esc(p.name)}<br><span style="color:${ROLES[p.role].c}">${ROLES[p.role].n}${p.conv ? '→시민' : ''}</span>${p.alive ? '' : ' ❌'}</div>`).join('')}</div>
  <div class="row2">${isHostish ? '<button id="b-again">한 판 더!</button>' : '<button disabled>방장을 기다려요</button>'}<button class="b-dim" id="b-gohome">처음으로</button></div></div>`);
  refreshHome();
}
function again() {
  unpop();
  if (mode === 'cpu') startGame([{ key: 'local', seat: 0, bonus: S.bonus, life: S.life }]);
  else if (mode === 'host') { if (game) game.stop(); game = null; net.toLobby(); }
}

// =====================================================================
//  온라인 (PeerJS, 방 코드 = 숫자 4자리)
// =====================================================================
const PREFIX = 'bimil-onigame-';
const qs = new URLSearchParams(location.search);
const peerOpts = () => {
  const o = { debug: 0 };
  if (qs.get('peerhost')) { o.host = qs.get('peerhost'); o.port = +(qs.get('peerport') || 9000); o.path = qs.get('peerpath') || '/'; o.secure = qs.get('peersecure') === '1'; }
  return o;
};
const net = {
  peer: null, conns: {}, code: null, members: [], conn: null,
  // ----- 방장 -----
  host() {
    if (typeof Peer === 'undefined') { toast('온라인 연결 도구를 못 불러왔어요. 인터넷을 확인해요.'); return; }
    mode = 'host'; this.members = [{ key: 'local', face: 0, bonus: S.bonus, life: S.life }];
    show('lobby'); $('lob-t').textContent = '방 만드는 중…'; $('lob-msg').textContent = '잠깐만요…'; $('lob-code').innerHTML = ''; $('lob-qr').hidden = true; $('lob-list').innerHTML = '';
    const tryOpen = (n) => {
      this.code = String(1000 + R(9000));
      this.peer = new Peer(PREFIX + this.code, peerOpts());
      this.peer.on('open', () => this.lobbyUI());
      this.peer.on('error', err => {
        if (err.type === 'unavailable-id' && n < 5) { this.peer.destroy(); tryOpen(n + 1); }
        else { toast('온라인 연결이 안 돼요. 잠시 후 다시 해 봐요.'); console.log(err); }
      });
      this.peer.on('connection', c => this.onConn(c));
    };
    tryOpen(0);
  },
  onConn(c) {
    c.on('data', d => {
      if (d.type === 'join') {
        if (game || this.members.length >= 8) { c.send({ type: 'full', why: game ? '이미 게임 중이에요' : '방이 꽉 찼어요' }); setTimeout(() => c.close(), 300); return; }
        const used = this.members.map(m => m.face); const face = FACES.findIndex((f, i) => !used.includes(i));
        this.members.push({ key: c.peer, face, bonus: d.bonus || {}, life: d.life ? 1 : 0 }); this.conns[c.peer] = c;
        SFX.chat(); this.lobbyUI(); this.sendLobby();
      }
      if (d.type === 'in' && game) game.input(c.peer, d.a);
    });
    c.on('close', () => this.drop(c.peer));
    c.on('error', () => this.drop(c.peer));
  },
  drop(key) {
    if (!this.conns[key]) return;
    delete this.conns[key];
    this.members = this.members.filter(m => m.key !== key);
    if (game) { const p = game.p.find(x => x.human === key); if (p) { p.human = null; game.say(-1, `${p.name}${josa(p.name, '이', '가')} 나가서 컴퓨터가 대신해요`, true); game.emit(); } }
    else { this.lobbyUI(); this.sendLobby(); }
  },
  kick(key) { const c = this.conns[key]; if (c) { c.send({ type: 'kicked' }); setTimeout(() => c.close(), 200); } this.drop(key); },
  sendLobby() { for (const k in this.conns) this.conns[k].send({ type: 'lobby', code: this.code, members: this.members.map(m => ({ face: m.face, me: m.key === k, host: m.key === 'local' })) }); },
  joinURL() { return location.origin + location.pathname + '?room=' + this.code; },
  lobbyUI() {
    $('lob-t').textContent = '온라인 방 (내가 방장)';
    $('lob-code').innerHTML = `<p style="margin:0">방 코드</p><span class="code">${this.code}</span>`;
    try { const q = qrcode(0, 'M'); q.addData(this.joinURL()); q.make(); $('lob-qr').innerHTML = q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); $('lob-qr').hidden = false; } catch (e) { $('lob-qr').hidden = true; }
    $('lob-msg').textContent = this.members.length > 1 ? `친구 ${this.members.length - 1}명이 들어왔어요! 모이면 게임 시작을 눌러요.` : 'QR을 찍거나 방 코드를 넣으면 친구가 들어와요.';
    this.renderMembers(this.members.map(m => ({ face: m.face, me: m.key === 'local', host: m.key === 'local', key: m.key })), true);
    $('b-start').hidden = false; $('b-start').disabled = false;
  },
  renderMembers(list, canKick) {
    const cells = [];
    for (let i = 0; i < 8; i++) {
      const m = list[i];
      if (m) { const f = FACES[m.face]; cells.push(`<div><img src="img/${f.img}.webp" style="filter:${f.f || 'none'}" alt="">${m.me ? '나' : esc(f.n)}${m.host ? ' 👑' : ''}${canKick && !m.me ? `<button class="x" data-kick="${esc(m.key)}" aria-label="내보내기">✕</button>` : ''}</div>`); }
      else cells.push(`<div style="opacity:.5"><div style="aspect-ratio:1;display:flex;align-items:center;justify-content:center;font-size:28px">🤖</div>컴퓨터</div>`);
    }
    $('lob-list').innerHTML = cells.join('');
  },
  start() {
    if (mode !== 'host') return;
    const humans = this.members.map(m => ({ key: m.key, seat: m.face, bonus: m.key === 'local' ? S.bonus : m.bonus, life: m.key === 'local' ? S.life : m.life }));
    startGame(humans);
  },
  broadcastViews(g) { for (const k in this.conns) { try { this.conns[k].send({ type: 'view', v: g.viewFor(k) }); } catch (e) {} } },
  toLobby() { show('lobby'); this.members.forEach(m => { if (m.key === 'local') { m.bonus = S.bonus; m.life = S.life; } }); this.lobbyUI(); for (const k in this.conns) this.conns[k].send({ type: 'tolobby' }); this.sendLobby(); },
  // ----- 친구 -----
  join(code) {
    if (typeof Peer === 'undefined') { toast('온라인 연결 도구를 못 불러왔어요. 인터넷을 확인해요.'); return; }
    mode = 'client'; show('lobby'); $('lob-t').textContent = `방 ${code}에 들어가는 중…`; $('lob-code').innerHTML = ''; $('lob-qr').hidden = true; $('lob-list').innerHTML = ''; $('lob-msg').textContent = '연결하는 중이에요…'; $('b-start').hidden = true;
    this.peer = new Peer(peerOpts());
    this.peer.on('open', () => {
      const c = this.peer.connect(PREFIX + code, { reliable: true }); this.conn = c;
      const fail = setTimeout(() => { if (!c.open) { toast('방을 못 찾았어요. 방 코드를 다시 확인해요.', 3000); leaveNet(); show('join'); } }, 9000);
      c.on('open', () => { clearTimeout(fail); c.send({ type: 'join', bonus: S.bonus, life: S.life }); });
      c.on('data', d => {
        if (d.type === 'lobby') { show('lobby'); $('lob-t').textContent = `방 ${d.code}`; $('lob-msg').textContent = '방장이 게임을 시작할 때까지 기다려요!'; this.renderMembers(d.members, false); }
        if (d.type === 'tolobby') { unpop(); show('lobby'); }
        if (d.type === 'view') onView(d.v);
        if (d.type === 'kicked') { toast('방에서 나가게 되었어요.', 3000); leaveNet(); show('home'); }
        if (d.type === 'full') { toast(d.why, 3000); leaveNet(); show('online'); }
      });
      c.on('close', () => { if (mode === 'client') { toast('방장이 방을 닫았어요.', 3000); if (game) game.stop(); leaveNet(); refreshHome(); show('home'); } });
    });
    this.peer.on('error', err => { console.log(err); if (err.type === 'peer-unavailable') { toast('방을 못 찾았어요. 방 코드를 다시 확인해요.', 3000); leaveNet(); show('join'); } else if (mode === 'client') toast('온라인 연결이 안 돼요.'); });
  },
  send(m) { try { this.conn && this.conn.open && this.conn.send(m); } catch (e) {} },
};
function leaveNet() {
  const was = mode; mode = null;
  try { for (const k in net.conns) net.conns[k].close(); } catch (e) {}
  try { net.conn && net.conn.close(); } catch (e) {}
  try { net.peer && net.peer.destroy(); } catch (e) {}
  net.peer = null; net.conn = null; net.conns = {}; net.members = [];
  if (was === 'host' || was === 'client') { if (game) game.stop(); game = null; }
  view = null; lastId = null; document.body.classList.remove('day');
}
$('b-online').onclick = () => show('online');
$('b-make').onclick = () => net.host();
$('b-start').onclick = () => net.start();
$('b-leave').onclick = () => { leaveNet(); show('online'); };
$('lob-list').addEventListener('click', e => { const k = e.target.closest('[data-kick]'); if (k) net.kick(k.dataset.kick); });
// 숫자 키패드
let codeIn = '';
const drawCode = () => { $('codein').textContent = (codeIn + '____').slice(0, 4); $('b-joingo').disabled = codeIn.length !== 4; };
$('keypad').innerHTML = [1, 2, 3, 4, 5, 6, 7, 8, 9, '←', 0, '✓'].map(k => `<button data-k="${k}">${k}</button>`).join('');
$('keypad').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; const k = b.dataset.k; if (k === '←') codeIn = codeIn.slice(0, -1); else if (k === '✓') { if (codeIn.length === 4) net.join(codeIn); } else if (codeIn.length < 4) codeIn += k; drawCode(); });
document.addEventListener('keydown', e => { if (!$('join').classList.contains('on')) return; if (/^\d$/.test(e.key) && codeIn.length < 4) codeIn += e.key; if (e.key === 'Backspace') codeIn = codeIn.slice(0, -1); if (e.key === 'Enter' && codeIn.length === 4) net.join(codeIn); drawCode(); });
$('b-join').onclick = () => { codeIn = ''; drawCode(); show('join'); };
$('b-joingo').onclick = () => net.join(codeIn);
// QR로 들어오면 바로 입장
const room = qs.get('room');
if (room && /^\d{4}$/.test(room)) { history.replaceState(null, '', location.pathname + (qs.get('peerhost') ? '?peerhost=' + qs.get('peerhost') + '&peerport=' + (qs.get('peerport') || 9000) : '')); setTimeout(() => net.join(room), 300); }

// 테스트용
window.__bimil = { get game() { return game; }, get view() { return view; }, probs, S };
}
