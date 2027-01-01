// 전투 화면: 그리기, 조작, 지역 고르기, 결과. 규칙은 battle.js
{
const { Battle, REGION, BRIDGE, MOVE, LEVEL, MODE, FLAG, homeOf, helpOf, HELP, REFILL, W, H, BOTS } = LingoBattle;
const $ = id => document.getElementById(id);
const COLOR = {노말:'#C9C3B4',격투:'#FF8B6B',독:'#CF94F2',땅:'#DDB26A',비행:'#9CC7FF',벌레:'#BBD44A',바위:'#CDBB84',고스트:'#A99BEA',강철:'#C4DDE6',불꽃:'#FF8A4C',물:'#62B5FF',전기:'#FFE04A',풀:'#8FD65A',얼음:'#A8F0F6',에스퍼:'#FF93BE',드래곤:'#8FA0FF',악:'#8C7BB0',페어리:'#FFB0E0'};
const TEAM = { forest: '#8FD65A', salt: '#CDB6FF', plaza: '#FFE04A', beach: '#62B5FF', volcano: '#FF7A3C' };
const cv = $('field'), c = cv.getContext('2d'), mini = $('mini'), mc = mini.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const IMG = {}, ISLE = {}, WHITE = {};
let hero = null, pick = 'forest', G = null, raf = 0, prev = 0, acc = 0, paused = false, count = 0, parts = [], texts = [], shake = 0, cam = { x: 0, y: 0 }, view = { z: 1, w: 0, h: 0, d: 1 }, endAt = 0, bannerT = 0;
const keys = new Set(), stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 };

const load = src => IMG[src] ? Promise.resolve() : new Promise((ok, no) => { const i = new Image(); i.onload = () => { IMG[src] = i; ok(); }; i.onerror = () => no(Error(src)); i.src = src; });
const clamp1 = v => Math.max(.04, Math.min(1, v));
const mon = t => IMG[t.art + '-move.webp'];
// 동작 고르기. 걷기는 실제로 간 거리에 맞춰 넘겨서 발이 미끄러지지 않게 함
const ACT = new WeakMap(), WALK = [1, 2, 3, 2];
function pose(u, t) {
  let a = ACT.get(u); if (!a) ACT.set(u, a = { p: 0, o: 0, at: -9, d: 0, x: u.x, y: u.y, still: 0 });
  const go = Math.hypot(u.x - a.x, u.y - a.y), ca = G.t - u.cast, hu = G.t - u.hurt; a.x = u.x; a.y = u.y;
  if (u.moving) { a.d += Math.min(go, 30) / u.size; a.still = t; }
  const p = u.dead ? (hu < .12 ? 6 : 7) : ca >= 0 && ca < .07 ? 4 : ca >= 0 && ca < .34 ? 5 : hu >= 0 && hu < .26 ? 6 : ca >= 0 && ca < .44 ? 4 : u.moving || t - a.still < .09 ? WALK[Math.floor(a.d / 36) % 4] : u.gauge > 82 ? 4 : 0;
  if (p !== a.p) { a.o = a.p; a.p = p; a.at = t; }
  a.mix = Math.min(1, (t - a.at) / (p > 3 || a.o > 3 ? .06 : .09)); return a;
}

// 섬 모양: 가장자리가 살짝 울퉁불퉁한 둥근 네모
function shape(g, x, y, w, h) {
  g.beginPath();
  for (let i = 0; i <= 90; i++) {
    const a = i / 90 * 6.28319, k = .965 + .018 * Math.sin(a * 7) + .014 * Math.sin(a * 13 + 2), C = Math.cos(a), S = Math.sin(a);
    g.lineTo(x + Math.sign(C) * Math.abs(C) ** .77 * w * k, y + Math.sign(S) * Math.abs(S) ** .77 * h * k);
  }
  g.closePath();
}
function prepareArt() {
  for (const k in REGION) {
    if (ISLE[k]) continue;
    const i = document.createElement('canvas'); i.width = 1536; i.height = 866; const g = i.getContext('2d');
    shape(g, 768, 433, 768, 433); g.clip(); g.drawImage(IMG[`map/${k}.webp`], 0, 0, 1536, 866); ISLE[k] = i;
  }
  for (const t of TAGS) {
    if (WHITE[t.art]) continue;
    const m = mon(t), i = document.createElement('canvas'), s = .5; i.width = m.width * s; i.height = m.height * s;
    const g = i.getContext('2d'); g.drawImage(m, 0, 0, i.width, i.height); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, i.width, i.height); WHITE[t.art] = i;
  }
}

// 소리: 파일 없이 짧은 음만
let au = null, mute = false, level = 'normal', mode = 'last', best = {}, stopT = 0;
try { const m = localStorage.getItem('lingo-mode'); if (MODE[m]) mode = m; best = JSON.parse(localStorage.getItem('lingo-best')) || {}; } catch {}
try { const l = localStorage.getItem('lingo-level'); if (LEVEL[l]) level = l; } catch {}
try { mute = localStorage.getItem('lingo-mute') === '1'; } catch {}
function beep(f, d = .1, type = 'triangle', v = .12, to = f) {
  if (mute || !au) return;
  try { const o = au.createOscillator(), g = au.createGain(), n = au.currentTime; o.type = type; o.frequency.setValueAtTime(f, n); o.frequency.exponentialRampToValueAtTime(Math.max(30, to), n + d); g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.001, n + d); o.connect(g).connect(au.destination); o.start(n); o.stop(n + d); } catch {}
}

// 지역 고르기
const Net = LingoNet; let crew = null, guest = false, busy = false, seenGame = 0, lostAt = 0, noHost = 0, modal = '';
window.LingoGame = { open(t) { hero = t; if (Net.on) Net.put({ tag: t.tagNo }); $('battle').hidden = false; document.body.style.overflow = 'hidden'; lobby(); } };
function screen(name) { for (const n of ['lobby', 'hud', 'result', 'pause']) $(n).hidden = n !== name; $('join').hidden = true; if (name === 'pause') $('hud').hidden = false; }
function lobby() {
  cancelAnimationFrame(raf); G = null; screen('lobby');
  $('heroPic').src = hero.art + '.webp'; $('heroName').textContent = hero.name;
  const help = helpOf(hero, TAGS); $('help').hidden = help < .15; $('help').textContent = `섬의 응원: 받는 피해 ${Math.round(help * HELP.hurt * 100)}% 줄고, 조개로 ${(1 + help * HELP.heal).toFixed(1)}배 회복`;
  if (Net.on && !Net.host) ({ mode, level } = Net.cfg());
  const land = mode === 'land', at = land ? homeOf(hero) : pick;
  $('modes').innerHTML = Object.entries(MODE).map(([k, m]) => `<button data-m="${k}" aria-pressed="${k === mode}">${m.name}</button>`).join('');
  $('ask').textContent = land ? `우리 편은 ${REGION[at].name}!` : '어디에 내릴까요?';
  $('spots').innerHTML = Object.entries(REGION).map(([k, r]) => `<button data-k="${k}" aria-pressed="${k === at}" ${land && k !== at ? 'disabled' : ''} style="left:${r.x / W * 100}%;top:${r.y / H * 100}%">${r.name}</button>`).join('');
  $('levels').innerHTML = Object.entries(LEVEL).map(([k, l]) => `<button data-l="${k}" aria-pressed="${k === level}">${l.name}</button>`).join('');
  party();
  $('tip').textContent = (land ? MODE.land.tip.replace('같은 지역', REGION[at].name) : MODE[mode].tip) + (mode === 'endure' && best[level] ? `. 최고 기록 ${clock(best[level])}` : mode === 'last' ? `. ${REGION[at].name}: ${REGION[at].tip}` : '');
}
$('spots').onclick = e => { const b = e.target.closest('button'); if (b) { pick = b.dataset.k; if (Net.on) Net.put({ pick }); lobby(); } };
const clock = s => `${s / 60 | 0}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
$('modes').onclick = e => { const b = e.target.closest('button'); if (b) { mode = b.dataset.m; try { localStorage.setItem('lingo-mode', mode); } catch {} tell(); lobby(); } };
$('levels').onclick = e => { const b = e.target.closest('button'); if (b) { level = b.dataset.l; try { localStorage.setItem('lingo-level', level); } catch {} tell(); lobby(); } };
$('leaveBattle').onclick = close; $('toTags').onclick = close; $('quit').onclick = () => { if (crew) Net.leave(); crew = null; close(); };
const tell = () => { if (Net.on && Net.host) Net.put({ cfg: { mode, level } }); };
// 같이 하기: 방 만들기와 들어가기
const who = () => ({ nick, tag: hero.tagNo, pick, ...(Net.host ? { cfg: { mode, level } } : {}) });
let nick = ''; try { nick = localStorage.getItem('lingo-nick') || ''; } catch {}
function party() {
  const on = Net.on, guestHere = on && !Net.host; $('party').hidden = !on; $('together').hidden = on; $('lobby').classList.toggle('with', on);
  for (const b of document.querySelectorAll('#modes button, #levels button')) b.disabled = guestHere;
  if (busy) return;
  const m = on ? Net.members() : [];
  if (on) {
    $('roomNo').textContent = Net.code;
    $('crew').replaceChildren(...Array.from({ length: Net.MAX }, (_, i) => { const d = document.createElement('div'), p = m[i]; d.className = 'mate' + (p ? '' : ' none'); if (p) { const im = new Image(), n = document.createElement('span'); im.src = p.t.art + '.webp'; im.alt = ''; n.textContent = p.nick + (p.me ? ' (나)' : p.host ? ' (방장)' : ''); d.append(im, n); } else d.textContent = '빈자리'; return d; }));
  }
  $('go').disabled = guestHere || (on && m.length < 2); $('go').textContent = !on ? '게임 시작' : guestHere ? '방장이 곧 시작해요' : m.length < 2 ? '친구를 기다려요' : `${m.length}명이 시작`;
}
function openJoin() { modal = ''; $('join').hidden = false; $('nick').value ||= nick || (window.LingoTrainer?.() ?? ''); $('joinMsg').textContent = '모두 같은 게임 페이지를 열어 두세요.'; }
$('together').onclick = openJoin; $('joinClose').onclick = () => { $('join').hidden = true; };
$('leaveRoom').onclick = async () => { await Net.leave(); lobby(); };
async function joinBy(make) {
  nick = $('nick').value.trim().slice(0, 8); if (!nick) { $('joinMsg').textContent = '이름을 먼저 적어 주세요. 몬스터 위에 나와요.'; $('nick').focus(); return; }
  const c = $('code').value.replace(/\D/g, ''); if (!make && c.length !== 4) { $('joinMsg').textContent = '방장 화면에 나온 번호 네 자리를 적어 주세요.'; $('code').focus(); return; }
  try { localStorage.setItem('lingo-nick', nick); } catch {}
  $('make').disabled = $('enter').disabled = true; $('joinMsg').textContent = make ? '방을 만들고 있어요.' : '방을 찾고 있어요.';
  let r; try { r = make ? await Net.make(who()) : await Net.join(c, who()); } catch (e) { console.warn(e); r = 'fail'; }
  $('make').disabled = $('enter').disabled = false;
  if (r !== 'ok') { $('joinMsg').textContent = { full: '이 방은 네 명이 다 찼어요.', none: make ? '방을 만들지 못했어요. 잠시 뒤 다시 해 주세요.' : '그 번호의 방이 없어요. 번호를 확인해 주세요.' }[r] || (window.claude ? '지금은 연결할 수 없어요. Claude에 로그인하고 이 게임을 볼 수 있는 계정으로 열었는지 확인해 주세요.' : '지금은 연결할 수 없어요. 인터넷을 확인하고, 안 되면 모두 같은 와이파이에서 해 보세요.'); return; }
  seenGame = Net.game()?.g.id || 0; tell(); lobby();
}
$('make').onclick = () => joinBy(true); $('enter').onclick = () => joinBy(false); $('code').onkeydown = e => { if (e.key === 'Enter') joinBy(false); };
Net.listen((k, u) => {
  if (k === 'lost') { if (crew) dropped('연결이 끊겼어요'); else if (!$('lobby').hidden) lobby(); return; }
  if (k === 'bot') return banner(`${u.nick}의 연결이 끊겼어요`, '몬스터가 혼자 싸워요');
  const g = Net.on && !Net.host && Net.game(); if (g && g.g.id !== seenGame && hero) { seenGame = g.g.id; return startGuest(g); }
  if (Net.on && !Net.host && !crew && !Net.hasHost()) { if (!lostAt) { lostAt = performance.now(); setTimeout(() => { if (lostAt && Net.on && !Net.host && !Net.hasHost() && !crew) { Net.leave(); if (!$('battle').hidden) { lobby(); $('tip').textContent = '방장이 나가서 방이 닫혔어요.'; } } lostAt = 0; }, 6000); } } else lostAt = 0;
  if (!$('lobby').hidden && !$('battle').hidden && !G) lobby();
});
function dropped(msg) { cancelAnimationFrame(raf); Net.leave(); crew = null; guest = false; G = null; $('battle').hidden = false; lobby(); $('tip').textContent = msg + '. 방에 다시 들어와 주세요.'; }
async function art(say) { const all = [...Object.keys(REGION).map(k => `map/${k}.webp`), 'map/world.webp', ...TAGS.map(t => t.art + '-move.webp')]; let n = 0; await Promise.all(all.map(s => load(s).then(() => say(`불러오는 중 ${++n}/${all.length}`)))); prepareArt(); }
async function startGuest({ g, my }) {
  cancelAnimationFrame(raf); G = null; $('battle').hidden = false; document.body.style.overflow = 'hidden'; screen('lobby'); busy = true; $('go').disabled = true;
  try { await art(t => { $('go').textContent = t; }); } catch (e) { console.error(e); busy = false; Net.leave(); lobby(); $('tip').textContent = '그림을 불러오지 못했어요. 인터넷을 확인해 주세요.'; return; }
  busy = false; if (!Net.on) return lobby(); mode = g.mode; level = g.level; guest = true; crew = []; begin(new Net.Mirror(g, my)); Net.put({ ok: g.id, i: null });
}
function close() { cancelAnimationFrame(raf); G = null; crew = null; guest = false; $('battle').hidden = true; document.body.style.overflow = ''; }
$('go').onclick = async () => {
  try { au ||= new (window.AudioContext || window.webkitAudioContext)(); au.resume(); } catch {}
  const b = $('go'); b.disabled = true;
  try {
    busy = true; await art(t => { b.textContent = t; }); guest = false; crew = null;
    if (Net.on) {
      // 모두 그림을 불러올 때까지 기다렸다가 함께 시작
      const m = Net.members(); if (m.length < 2) throw Error('친구가 나갔어요'); const id = Net.hostStart(m, mode, level), t0 = performance.now(); b.textContent = '친구를 기다려요';
      while (performance.now() - t0 < 15000 && !m.every(p => p.me || Net.ready(id).includes(p.peer))) await new Promise(r => setTimeout(r, 100));
      if (!Net.on) throw Error('방이 닫혔어요'); crew = m;
    }
    busy = false; begin();
  } catch (e) { console.error(e); busy = false; party(); $('tip').textContent = (Net.on ? e.message + '. ' : '그림을 불러오지 못했어요. 인터넷을 확인하고 ') + '다시 눌러 주세요.'; return; }
  b.disabled = false; b.textContent = '게임 시작';
};
$('again').onclick = () => { crew = null; guest = false; lobby(); };

function begin(mirror) {
  G = mirror || new Battle({ tags: TAGS, types: TYPES, hero, region: pick, level, mode, players: crew ? crew.map(p => ({ t: p.t, region: p.pick, nick: p.nick })) : null });
  if (crew && !guest) crew.forEach((p, i) => { p.u = G.humans[i]; });
  for (const u of G.humans) if (u.hero && u.t !== hero) hero = u.t;
  parts = []; texts = []; shake = 0; stopT = 0; count = 3; paused = false; endAt = 0; acc = 0; keys.clear(); stick.id = null; stick.x = stick.y = 0;
  cam.x = G.hero.x; cam.y = G.hero.y;
  screen('hud'); size();
  $('power').hidden = !hero.power; powerWas = ''; hadPower = true;
  $('moveName').textContent = MOVE[hero.skillType];
  banner('3', '빈 곳을 끌면 이동, 양옆 버튼을 번갈아 두드리면 공격!', 1);
  prev = performance.now(); raf = requestAnimationFrame(frame);
}
function banner(a, b = '', t = 2.2) { $('ban').innerHTML = `<b></b><span></span>`; $('ban').firstChild.textContent = a; $('ban').lastChild.textContent = b; $('ban').hidden = false; bannerT = t; }

function size() {
  const r = cv.getBoundingClientRect(); if (!r.width) return;
  view.d = Math.min(devicePixelRatio || 1, 2); view.w = r.width; view.h = r.height; view.z = Math.max(.5, Math.sqrt(r.width * r.height / (1240 * 640)));
  cv.width = Math.round(r.width * view.d); cv.height = Math.round(r.height * view.d);
}
addEventListener('resize', size);
// 아이패드를 돌리거나 화면을 나눌 때 크기가 늦게 바뀌어도 그림이 늘어나지 않게, 실제 크기가 바뀌는 순간 다시 맞춤
new ResizeObserver(size).observe(cv); window.visualViewport?.addEventListener('resize', size); addEventListener('orientationchange', () => setTimeout(size, 300));
// 두 손으로 연타할 때 화면이 확대되지 않게 (사파리)
for (const k of ['gesturestart', 'gesturechange']) $('battle').addEventListener(k, e => e.preventDefault()); $('battle').addEventListener('dblclick', e => e.preventDefault());

// 조작
const bump = (side, el) => { if (!G || paused || count > 0) return; G.tap(side); el.classList.add('on'); clearTimeout(el.off); el.off = setTimeout(() => el.classList.remove('on'), 110); beep(side === 'l' ? 330 : 392, .05, 'square', .03); };
for (const [id, s] of [['hitL', 'l'], ['hitR', 'r']]) $(id).addEventListener('pointerdown', e => { e.preventDefault(); bump(s, $(id)); });
$('power').addEventListener('pointerdown', e => { e.preventDefault(); power(); });
const power = () => { if (G && !paused && count <= 0 && G.usePower(G.hero)) powerUp(); };
// 강화 기술 단추: 쓰고 나면 조개를 모아 다시 채움
let powerWas = '', hadPower = true;
function powerUp() {
  const u = G.hero, k = u.t.power; if (!k) return; const on = !!u.power && !u.pow && !u.boost, n = u.charge || 0;
  const html = on ? `<b>${POWERS[k].name}</b>` : u.pow ? `<b>${Math.max(0, Math.ceil(u.pow.until - G.t))}초</b><small>${u.power ? '다시 준비됨' : `조개 ${n}/${REFILL}`}</small>` : `<b>조개 ${n}/${REFILL}</b><small>모으면 다시 써요</small>`;
  $('power').style.setProperty('--fill', (u.power ? 100 : n / REFILL * 100) + '%'); $('power').disabled = !on; $('power').classList.toggle('ready', on);
  if (html !== powerWas) $('power').innerHTML = powerWas = html;
  if (u.power && !hadPower) { banner('강화 기술 충전!', `${POWERS[k].name}, 다시 쓸 수 있어요`, 1.6); beep(520, .3, 'triangle', .12, 1100); navigator.vibrate?.(40); } hadPower = !!u.power;
}
cv.addEventListener('pointerdown', e => { if (stick.id !== null) return; stick.id = e.pointerId; stick.ox = e.offsetX; stick.oy = e.offsetY; stick.x = stick.y = 0; try { cv.setPointerCapture(e.pointerId); } catch {} });
cv.addEventListener('pointermove', e => { if (e.pointerId !== stick.id) return; let x = (e.offsetX - stick.ox) / 52, y = (e.offsetY - stick.oy) / 52; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } if (l < .14) x = y = 0; stick.x = x; stick.y = y; });
for (const n of ['pointerup', 'pointercancel']) cv.addEventListener(n, e => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; } });
$('battle').addEventListener('contextmenu', e => e.preventDefault());
addEventListener('keydown', e => {
  if (!G || $('hud').hidden) return; const k = e.key.toLowerCase();
  if (k === 'escape' && !e.repeat) return hold(!paused);
  if (paused) return;
  if (!e.repeat) { if (k === 'z' || k === 'j') bump('l', $('hitL')); if (k === 'x' || k === 'k') bump('r', $('hitR')); if (k === ' ') power(); }
  if (/^(arrow|[wasd ]$)/.test(k)) { e.preventDefault(); keys.add(k); }
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());
function input() {
  if (stick.id !== null) return { x: stick.x, y: stick.y };
  const h = (a, b) => keys.has(a) || keys.has(b); let x = h('arrowright', 'd') - h('arrowleft', 'a'), y = h('arrowdown', 's') - h('arrowup', 'w'); const l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l };
}
function hold(v) { if (!G || endAt) return; if (crew) { screen(v ? 'pause' : 'hud'); $('pauseNote').hidden = false; return; } $('pauseNote').hidden = true; paused = v; screen(v ? 'pause' : 'hud'); if (!v) { prev = performance.now(); raf = requestAnimationFrame(frame); } }
$('stopBtn').onclick = () => hold(true); $('resume').onclick = () => hold(false);
document.addEventListener('visibilitychange', () => { if (document.hidden && G && !paused && !crew) hold(true); });
const sound = () => { $('sound').textContent = mute ? '소리 켜기' : '소리 끄기'; };
$('sound').onclick = () => { mute = !mute; try { localStorage.setItem('lingo-mute', mute ? '1' : '0'); } catch {} sound(); }; sound();

// 효과
const eul = s => s + ((s.charCodeAt(s.length - 1) - 44032) % 28 ? '을' : '를');
const R = (a, b) => a + Math.random() * (b - a);
function spark(x, y, n, col, sp = 220, kind = 'dot', life = .5) { for (let i = 0; i < n && parts.length < 260; i++) { const a = R(0, 6.28), s = R(.3, 1) * sp; parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, l: life * R(.6, 1.2), m: life, c: col, r: R(4, 11), kind, a: R(0, 6) }); } }
const say = (x, y, t, col, s = 30, big = 0) => texts.push({ x, y, t, c: col, s, l: big ? 1.3 : .9, m: big ? 1.3 : .9 });
const close2 = u => Math.abs(u.x - cam.x) < view.w / view.z * .7 && Math.abs(u.y - cam.y) < view.h / view.z * .8;
function events() {
  const owner = u => u.nick && !u.hero ? `${u.nick}의 ${u.t.name}` : u.t.name;
  for (const e of G.events.splice(0)) {
    const u = e.u || e.o;
    if (e.k === 'fire') { if (u.hero || close2(u)) { spark(u.x + u.face * 40, u.y - 50, 8, COLOR[u.t.skillType], 160); } if (u.hero) { say(u.x, u.y - 175 * u.size, MOVE[u.t.skillType] + '!', '#FFF6E3', 34, 1); beep(260, .25, 'sawtooth', .09, 700); } }
    if (e.k === 'hit' && e.by && (close2(u))) {
      const mine = e.by.hero || u.hero; spark(u.x, u.y - 50, e.m > 1.2 || e.boost > 1 ? 22 : 12, COLOR[e.by.t.skillType], e.boost > 1 ? 420 : 260);
      say(u.x + R(-20, 20), u.y - 110 * u.size, '-' + e.v, u.hero ? '#FF9C8F' : '#FFF6E3', e.boost > 1 ? 58 : e.m > 1.2 ? 46 : 34);
      if (mine && e.m > 1.2) say(u.x, u.y - 160 * u.size, '상성이 좋아요!', '#8FE36B', 26, 1); else if (mine && e.m < .8) say(u.x, u.y - 160 * u.size, '상성이 나빠요', '#FFD35C', 24, 1);
      if (mine) { if (!calm) stopT = e.boost > 1 ? .12 : e.m > 1.2 ? .08 : .05; spark(u.x, u.y - 50, 8, '#FFF6E3', 420, 'star', .4); shake = e.boost > 1 ? 20 : e.m > 1.2 ? 14 : 10; beep(u.hero ? 90 : 120, .2, 'sine', .22, 40); beep(u.hero ? 150 : 210, .16, 'square', .09, 60); if (u.hero) navigator.vibrate?.(35); }
    }
    if (e.k === 'hit' && !e.by && u.hero) { say(u.x, u.y - 110, '-' + e.v, '#5FE0D0', 30); banner('밀물에 잠겼어요!', '가운데 고대 광장 쪽으로 가세요', 1.2); }
    if (e.k === 'down') { if (close2(u)) spark(u.x, u.y - 40, 26, '#FFF6E3', 300, 'dot', .8); if (u.hero && crew && !G.M.back) banner(mode === 'last' ? `${G.place()}등이에요` : '쓰러졌어요', '남은 사람들을 응원해 주세요', 3); if (u.hero && G.M.back) banner('쓰러졌어요', `${G.wait(u.downs)}초 뒤에 다시 나와요` + (G.M.more && G.wait(u.downs + 1) > G.wait(u.downs) ? `. 다음에는 ${G.wait(u.downs + 1)}초예요` : ''), 2.6); if (e.by?.hero) { banner(eul(owner(u)) + ' 물리쳤어요!', 'HP가 조금 돌아왔어요'); [523, 659, 784].forEach((f, i) => setTimeout(() => beep(f, .14), i * 90)); } }
    if (e.k === 'shell' && u.hero) { say(u.x, u.y - 130, '조개 +1', '#FFD35C', 26); beep(880, .09, 'sine', .1, 1300); }
    if (e.k === 'back') { if (close2(u)) spark(u.x, u.y - 40, 18, '#5FE0D0', 240); if (u.hero) { cam.x = u.x; cam.y = u.y; banner('다시 나왔어요!', '잠깐 동안은 맞지 않아요', 1.5); } }
    if (e.k === 'come' && close2(u)) spark(u.x, u.y - 40, 14, '#FF7A6B', 220);
    if (e.k === 'land') {
      const mine = e.team === G.hero.team, lost = e.from === G.hero.team, n = REGION[e.r].name; spark(REGION[e.r].x, REGION[e.r].y - 60, 30, TEAM[e.team], 340, 'star', .9);
      if (mine) { banner(eul(n) + ' 차지했어요!', '우리 땅이 많을수록 점수가 빨리 올라요'); [523, 784].forEach((f, i) => setTimeout(() => beep(f, .16), i * 110)); }
      else if (lost) { banner(eul(n) + ' 빼앗겼어요', `${REGION[e.team].name} 편이 가져갔어요`); beep(260, .4, 'triangle', .12, 120); }
    }
    if (e.k === 'region' && u.hero) { banner(REGION[e.r].name + ' 발견!', '지도가 넓어졌어요'); beep(500, .3, 'sine', .1, 900); }
    if (e.k === 'power' && (u.hero || close2(u))) { spark(u.x, u.y - 50, 36, '#FFD35C', 380, 'star', .9); if (u.hero) { banner(POWERS[e.p].name + '!', POWERS[e.p].desc, 2.6); shake = 14; beep(200, .6, 'sawtooth', .12, 1200); navigator.vibrate?.([40, 30, 80]); } else say(u.x, u.y - 190, POWERS[e.p].name, '#FFD35C', 28, 1); }
    if (e.k === 'over') { endAt = performance.now() + 1400; if (G.hero.rank === 1 && mode !== 'endure') [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => beep(f, .25), i * 140)); else beep(300, .7, 'triangle', .12, 80); }
  }
}

function frame(now) {
  if (!G || paused) return;
  const dt = Math.min(.1, (now - prev) / 1000); prev = now; if (crew && $('hud').hidden === false && !$('pause').hidden) keys.clear();
  if (guest) { const gap = Net.guestTick(G, input(), now); if (G.live) count = Math.min(count, Math.max(G.count, count > 0 && G.count > 0 ? .01 : 0)); else count = 3; if (G.live && !G.over && gap > 2500) banner('방장을 기다리고 있어요', '', .3); noHost = Net.hasHost() ? 0 : noHost || now; if (!G.over && noHost && now - noHost > 6000 || G.got && !G.over && gap > 15000 || (!G.live && (lostAt ||= now) && now - lostAt > 25000)) { lostAt = 0; return dropped('방장과 연결이 끊겼어요'); } if (G.live) lostAt = 0; }
  if (count > 0) { const a = Math.ceil(count); count -= dt; const b = Math.ceil(count); if (b !== a) { if (b > 0) banner(String(b), '빈 곳을 끌면 이동, 양옆 버튼을 번갈아 두드리면 공격!', 1.1); else banner('시작!', { last: '마지막까지 살아남으세요', land: '상대 지역을 점령하세요. 쓰러질수록 늦게 나와요', shell: `조개 ${MODE.shell.goal}개를 먼저 모으세요`, endure: '몰려오는 상대를 버텨 내세요' }[mode], 1.8); beep(b > 0 ? 440 : 880, .12); } }
  else if (stopT > 0) stopT -= dt; // 맞는 순간 아주 잠깐 멈춰 묵직하게
  else { acc += dt; while (acc > 1 / 60) { G.step(1 / 60, input()); acc -= 1 / 60; } if (crew && !guest) { const end = G.over && !endAt; Net.hostTick(G, count, now, crew, end); sent = true; } events(); }
  if (crew && !guest && !sent) Net.hostTick(G, count, now, crew); sent = false;
  for (const p of parts) { p.l -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vx *= 1 - 2.5 * dt; p.vy = p.vy * (1 - 2.5 * dt) - 30 * dt; }
  for (const t of texts) { t.l -= dt; t.y -= 48 * dt; }
  parts = parts.filter(p => p.l > 0); texts = texts.filter(t => t.l > 0);
  shake = Math.max(0, shake - dt * 45); if ((bannerT -= dt) <= 0) $('ban').hidden = true;
  const f = Math.min(1, dt * 7); const see = eye(); cam.x += (see.x - cam.x) * f; cam.y += (see.y - 40 - cam.y) * f;
  draw(now / 1000); hud();
  if (endAt && now > endAt) return finish();
  raf = requestAnimationFrame(frame);
}

let hudT = 0, sent = false;
// 내가 쓰러져 있으면 남은 사람을 따라가며 봄
const eye = () => { const h = G.hero; if (!h.dead || h.backAt || !crew) return h; return G.humans.find(u => !u.dead) || G.alive[0] || h; };
// 깃발 구역 안에 있을 때 보여 줄 말
function flagNear(h) {
  const k = Object.keys(REGION).find(k => G.flag(k, h)); if (!k || h.dead) return ''; const L = G.land[k];
  return L.owner === h.team ? '우리 땅을 지키고 있어요' : L.many ? '상대를 몰아내야 차지할 수 있어요' : `차지하는 중 ${Math.floor(L.p * 100)}%`;
}
// 현황판: 누가 앞서는지 줄과 막대로 보여줌
const safe = v => String(v).replace(/[&<>"']/g, x => `&#${x.charCodeAt(0)};`);
let boardWas = '';
function board(h) {
  const rest = G.M.time ? Math.max(0, Math.ceil(G.M.time - G.t)) : 0, rows = []; let head = '', note = '';
  const row = (name, val, part, col, mine, n, tag = '') => rows.push(`<li class="${mine ? 'mine' : ''}"><i>${n || ''}</i><span>${safe(name)}${tag}</span><b>${val}</b><u><s style="width:${Math.round(Math.max(0, Math.min(1, part)) * 100)}%;background:${col}"></s></u></li>`);
  $('left').textContent = G.M.time ? clock(rest) : mode === 'last' ? `${G.alive.length}명 남음` : clock(G.t); $('left').classList.toggle('hurry', !!G.M.time && rest <= 20);
  const hp = () => { if (crew) for (const u of G.humans) row(u.nick || u.t.name, u.dead ? '쓰러짐' : Math.ceil(u.hp), u.dead ? 0 : u.hp / u.max, u.hero ? '#FF9B3D' : '#5FE0D0', u.hero); };
  if (mode === 'land') {
    const top = Object.entries(G.score).sort((a, b) => b[1] - a[1]), most = Math.max(1, top[0][1]);
    head = `우리 편 ${G.place()}위`;
    top.forEach(([k, v], i) => { const n = Object.values(G.land).filter(L => L.owner === k).length; row(REGION[k].name, v | 0, v / most, TEAM[k], k === h.team, i + 1, `<em>땅 ${n}</em>`); });
    const lost = Object.keys(G.land).filter(k => G.land[k].owner === h.team && G.land[k].by && G.land[k].by !== h.team); if (lost.length) note = `${REGION[lost[0]].name}을 뺏기고 있어요!`;
  } else if (mode === 'shell') {
    const all = [...G.units].sort((a, b) => b.shells - a.shells), show = new Set(crew ? G.humans : [h]); for (const u of all) if (show.size < 5) show.add(u);
    head = `조개 ${G.M.goal}개 먼저 모으기`;
    for (const u of all) if (show.has(u)) row(u.nick || u.t.name, `${u.shells}개`, u.shells / G.M.goal, u.hero ? '#FF9B3D' : u.nick ? '#5FE0D0' : '#FF8D75', u.hero, 1 + all.filter(o => o.shells > u.shells).length);
    const lead = all.find(u => u !== h); if (lead.shells >= G.M.goal - 5) note = `${lead.nick || lead.t.name}, ${G.M.goal - lead.shells}개 남았어요!`;
  } else {
    head = mode === 'endure' ? `물리침 ${h.kills}${!crew && best[level] ? `, 최고 ${clock(best[level])}` : ''}` : `물리침 ${h.kills}, 조개 ${h.shells}`; hp();
  }
  const html = `<p class="${note ? 'warn' : ''}">${safe(note || head)}</p>${rows.length ? `<ol>${rows.join('')}</ol>` : ''}`;
  if (html !== boardWas) $('board').innerHTML = boardWas = html;
}
function hud() {
  const h = G.hero; $('gauge').style.transform = `scaleX(${h.gauge / 100})`;
  $('track').classList.toggle('full', h.gauge >= 100); $('hitL').classList.toggle('next', h.last !== 'l'); $('hitR').classList.toggle('next', h.last !== 'r');
  if (performance.now() < hudT) return; hudT = performance.now() + 120;
  board(h); powerUp();
  $('hint').textContent = h.dead && crew && !h.backAt ? `${eye().nick || eye().t.name} 쪽을 보고 있어요` : h.dead && h.backAt ? `${Math.max(1, Math.ceil(h.backAt - G.t))}초 뒤에 다시 나와요` : mode === 'land' && !h.tgt && flagNear(h) ? flagNear(h) : mode === 'shell' && !h.tgt && h.gauge < 100 ? '화살표를 따라 조개를 모으세요' : mode === 'land' && !h.tgt && h.gauge < 100 ? '화살표를 따라 깃발로 가세요' : h.boost ? '다음 기술은 피해 2배!' : h.pow ? `${POWERS[h.pow.k].name} ${Math.ceil(h.pow.until - G.t)}초` : !h.tgt ? (h.gauge >= 100 ? '가득 찼어요! 다가가면 발사' : '상대를 찾아가세요') : stick.id !== null ? '움직이며 한쪽만 눌러도 차요' : '양옆을 번갈아 두드려요!';
  // 작은 지도
  const w = mini.width, k = w / W, mh = mini.height; mc.drawImage(IMG['map/world.webp'], 0, 0, w, mh);
  for (const r in REGION) if (!G.seen.has(r)) { mc.fillStyle = 'rgba(16,36,58,.82)'; mc.beginPath(); mc.ellipse(REGION[r].x * k, REGION[r].y * k, w * .17, mh * .2, 0, 0, 7); mc.fill(); }
  if (G.land) for (const r in REGION) { mc.globalAlpha = .5; mc.fillStyle = TEAM[G.land[r].owner]; mc.beginPath(); mc.ellipse(REGION[r].x * k, REGION[r].y * k, w * .15, mh * .17, 0, 0, 7); mc.fill(); mc.globalAlpha = 1; mc.lineWidth = G.land[r].owner === h.team ? 7 : 3; mc.strokeStyle = G.land[r].owner === h.team ? '#FFF6E3' : '#10243A'; mc.stroke(); }
  mc.strokeStyle = '#5FE0D0'; mc.lineWidth = 4; if (mode === 'last') { mc.beginPath(); mc.ellipse(REGION.plaza.x * k, REGION.plaza.y * k, G.tide * k, G.tide * .6 * k, 0, 0, 7); mc.stroke(); }
  for (const u of G.units) if (!u.dead && !u.hero && Math.hypot(u.x - h.x, u.y - h.y) < 1100) { mc.fillStyle = u.nick || u.team === h.team ? '#5FE0D0' : '#FF4F3D'; mc.beginPath(); mc.arc(u.x * k, u.y * k, 5, 0, 7); mc.fill(); }
  mc.fillStyle = '#FF9B3D'; mc.strokeStyle = '#FFF6E3'; mc.beginPath(); mc.arc(h.x * k, h.y * k, 8, 0, 7); mc.fill(); mc.stroke();
}

function label(t, x, y, s, col, a = 1) { c.globalAlpha = a; c.font = `${s}px 'Black Han Sans','IBM Plex Sans KR',sans-serif`; c.textAlign = 'center'; c.lineJoin = 'round'; c.lineWidth = s * .22; c.strokeStyle = '#10243A'; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y); c.globalAlpha = 1; }
const star = (x, y, r, a = 0) => { c.beginPath(); for (let i = 0; i < 10; i++) { const q = i % 2 ? r * .45 : r, b = a + i * .6283; c.lineTo(x + Math.cos(b) * q, y + Math.sin(b) * q); } c.closePath(); c.fill(); };

function draw(t) {
  const { z, w, h, d } = view, sx = calm ? 0 : R(-shake, shake), sy = calm ? 0 : R(-shake, shake), vw = w / z / 2, vh = h / z / 2, L = cam.x - vw, T = cam.y - vh;
  const sees = (x, y, a, b) => x + a > L && x - a < L + vw * 2 && y + b > T && y - b < T + vh * 2;
  c.setTransform(d, 0, 0, d, 0, 0); c.fillStyle = '#16828F'; c.fillRect(0, 0, w, h);
  c.setTransform(d * z, 0, 0, d * z, (w / 2 - cam.x * z + sx) * d, (h / 2 - cam.y * z + sy) * d);
  // 바다 물결
  c.strokeStyle = 'rgba(190,245,240,.3)'; c.lineWidth = 4; c.lineCap = 'round'; c.beginPath();
  for (let y = Math.floor(T / 110) * 110; y < T + vh * 2 + 110; y += 110) for (let x = Math.floor(L / 210) * 210; x < L + vw * 2 + 210; x += 210) { const o = ((y / 110) & 1) * 105 + Math.sin(t * .8 + x * .01 + y) * 14; c.moveTo(x + o, y); c.quadraticCurveTo(x + o + 22, y - 13, x + o + 44, y); c.quadraticCurveTo(x + o + 62, y + 9, x + o + 82, y); }
  c.stroke();
  for (const k in REGION) { const r = REGION[k]; if (!sees(r.x, r.y, r.w + 60, r.h + 110)) continue;
    c.fillStyle = 'rgba(200,250,240,.4)'; shape(c, r.x, r.y + 46, r.w + 26 + Math.sin(t * 1.4) * 7, r.h + 24); c.fill();
    c.fillStyle = k === 'volcano' ? '#35231F' : k === 'salt' ? '#9C8BBD' : '#7A5A3A'; shape(c, r.x, r.y + 40, r.w, r.h); c.fill();
    c.drawImage(ISLE[k], r.x - r.w, r.y - r.h, r.w * 2, r.h * 2);
  }
  // 다리
  for (const [a, b] of BRIDGE) {
    const A = REGION[a], B = REGION[b], dx = B.x - A.x, dy = B.y - A.y, l = Math.hypot(dx, dy), nx = dx / l, ny = dy / l, edge = r => 1 / (Math.abs(nx / (r.w * .8)) ** 2.6 + Math.abs(ny / (r.h * .8)) ** 2.6) ** (1 / 2.6);
    const s0 = edge(A), s1 = l - edge(B), N = Math.round((s1 - s0) / 30), px = -ny * 84, py = nx * 84; c.lineCap = 'butt';
    for (const [col, wd, off] of [['#2B1A16', 25, 9], ['#B9804A', 24, 0]]) { c.strokeStyle = col; c.lineWidth = wd; c.beginPath(); for (let i = 0; i <= N; i++) { const q = s0 + (s1 - s0) * i / N, x = A.x + nx * q, y = A.y + ny * q + off; if (!sees(x, y, 110, 110)) continue; const j = 1 + ((i * 37) % 7) * .012; c.moveTo(x - px * j, y - py * j); c.lineTo(x + px * j, y + py * j); } c.stroke(); }
    c.strokeStyle = '#FFE0A8'; c.lineWidth = 7; c.beginPath(); for (const q of [-1, 1]) { c.moveTo(A.x + nx * s0 + px * q, A.y + ny * s0 + py * q); c.lineTo(A.x + nx * s1 + px * q, A.y + ny * s1 + py * q); } c.stroke();
  }
  // 깃발: 바닥 고리는 지금 주인, 차오르는 고리는 차지하려는 편
  if (G.land) for (const k in REGION) { const r = REGION[k], F = G.land[k]; if (!sees(r.x, r.y, FLAG.w + 30, 260)) continue;
    c.globalAlpha = .2; c.fillStyle = TEAM[F.owner]; c.beginPath(); c.ellipse(r.x, r.y, FLAG.w, FLAG.h, 0, 0, 7); c.fill(); c.globalAlpha = 1;
    c.lineWidth = 16; c.strokeStyle = '#10243A'; c.stroke(); c.lineWidth = 9; c.strokeStyle = TEAM[F.owner]; c.stroke();
    if (F.by) { c.lineWidth = 18; c.strokeStyle = '#FFF6E3'; c.beginPath(); c.ellipse(r.x, r.y, FLAG.w, FLAG.h, 0, -1.571, -1.571 + 6.283 * F.p); c.stroke(); c.lineWidth = 11; c.strokeStyle = TEAM[F.by]; c.stroke(); }
    c.fillStyle = 'rgba(10,22,30,.4)'; c.beginPath(); c.ellipse(r.x, r.y, 30, 10, 0, 0, 7); c.fill();
    c.lineCap = 'round'; c.lineWidth = 15; c.strokeStyle = '#10243A'; c.beginPath(); c.moveTo(r.x, r.y); c.lineTo(r.x, r.y - 170); c.stroke(); c.lineWidth = 8; c.strokeStyle = '#FFE0A8'; c.stroke();
    const q = calm ? 0 : Math.sin(t * 3) * 7; c.lineJoin = 'round'; c.lineWidth = 5; c.strokeStyle = '#10243A'; c.fillStyle = TEAM[F.owner]; c.beginPath(); c.moveTo(r.x + 4, r.y - 168); c.quadraticCurveTo(r.x + 50, r.y - 182 + q, r.x + 104, r.y - 160 - q); c.lineTo(r.x + 84, r.y - 132 - q); c.lineTo(r.x + 104, r.y - 104 - q); c.quadraticCurveTo(r.x + 50, r.y - 124 + q, r.x + 4, r.y - 108); c.closePath(); c.fill(); c.stroke();
    label(REGION[F.owner].name + ' 땅', r.x, r.y - 198, 24, TEAM[F.owner]); }
  // 조개
  for (const s of G.shells) if (sees(s.x, s.y, 30, 30)) { const y = s.y + Math.sin(t * 3 + s.x) * 4; c.fillStyle = 'rgba(10,22,30,.35)'; c.beginPath(); c.ellipse(s.x, s.y + 17, 17, 6, 0, 0, 7); c.fill(); c.fillStyle = '#FF8D75'; c.strokeStyle = '#7A2E22'; c.lineWidth = 3; c.beginPath(); c.arc(s.x, y, 19, Math.PI, 0); c.lineTo(s.x + 6, y + 17); c.lineTo(s.x - 6, y + 17); c.closePath(); c.fill(); c.stroke(); c.strokeStyle = '#FFE0D6'; c.lineWidth = 2.5; c.beginPath(); for (const q of [-10, 0, 10]) { c.moveTo(s.x + q * .4, y + 14); c.lineTo(s.x + q, y - 14); } c.stroke(); }
  // 밀물
  { const p = REGION.plaza, r = G.tide + Math.sin(t * 1.5) * 12; if (mode === 'last' && G.t > 30 && r > 0) { c.fillStyle = 'rgba(20,120,150,.5)'; c.beginPath(); c.rect(L - 40, T - 40, vw * 2 + 80, vh * 2 + 80); c.ellipse(p.x, p.y, r, r * .6, 0, 0, 7); c.fill('evenodd'); c.strokeStyle = 'rgba(225,255,250,.85)'; c.lineWidth = 11; c.beginPath(); c.ellipse(p.x, p.y, r, r * .6, 0, 0, 7); c.stroke(); } }

  const me = G.hero, us = G.units.filter(u => (!u.dead || G.t - u.hurt < 1) && sees(u.x, u.y, 180, 260)).sort((a, b) => a.y - b.y);
  if (!me.dead && me.tgt) { const o = me.tgt; c.strokeStyle = '#FF7A6B'; c.lineWidth = 6; c.setLineDash([16, 11]); c.lineDashOffset = -t * 40; c.beginPath(); c.ellipse(o.x, o.y, 68 * o.size, 25 * o.size, 0, 0, 7); c.stroke(); c.setLineDash([]); }
  for (const u of us) {
    const m = mon(u.t), [fw, fh, bw, bh] = MOVES[u.t.tagNo], S = 152 * u.size, k = S / Math.max(bh, bw * .86), mw = bw * k, A = pose(u, t), fly = u.t.tagNo === '1-2-001' ? 16 + Math.sin(t * 2.4 + u.id) * 7 : 0;
    const step = u.moving && !u.dead ? Math.abs(Math.sin(A.d / 36 * 1.5708)) * 5 : 0, puff = A.p === 0 && !calm ? Math.sin(t * 2.6 + u.id) * .012 : 0, cast = Math.max(0, 1 - (G.t - u.cast) / .25), hit = Math.max(0, 1 - (G.t - u.hurt) / .18);
    c.fillStyle = 'rgba(10,22,30,.4)'; c.beginPath(); c.ellipse(u.x, u.y, mw * .36, 15 * u.size, 0, 0, 7); c.fill();
    if (u.hero) { c.strokeStyle = '#FF9B3D'; c.lineWidth = 6; c.beginPath(); c.ellipse(u.x, u.y, 62 * u.size, 23 * u.size, 0, 0, 7); c.stroke(); }
    else if (u.nick) { c.strokeStyle = '#5FE0D0'; c.lineWidth = 6; c.beginPath(); c.ellipse(u.x, u.y, 60 * u.size, 22 * u.size, 0, 0, 7); c.stroke(); }
    else if (G.land) { c.strokeStyle = TEAM[u.team]; c.lineWidth = 5; c.beginPath(); c.ellipse(u.x, u.y, 54 * u.size, 20 * u.size, 0, 0, 7); c.stroke(); }
    if (u.safe > G.t) { c.strokeStyle = 'rgba(95,224,208,.9)'; c.lineWidth = 5; c.beginPath(); c.ellipse(u.x, u.y - S * .45, mw * .62, S * .62, 0, 0, 7); c.stroke(); }
    if (u.pow) { const col = { giant: '#FF8A4C', awaken: '#FFD35C', armor: '#FFB0E0' }[u.pow.k]; c.globalAlpha = .55 + Math.sin(t * 8) * .2; c.strokeStyle = col; c.lineWidth = 8; for (let i = 0; i < 3; i++) { const q = (t * .9 + i / 3) % 1; c.globalAlpha = (1 - q) * .8; c.beginPath(); c.ellipse(u.x, u.y - q * S * .9, (72 - q * 14) * u.size, (26 - q * 6) * u.size, 0, 0, 7); c.stroke(); } c.globalAlpha = 1; }
    c.save(); c.translate(u.x + u.face * cast * 24 + (hit ? R(-5, 5) : 0), u.y + 8 - step - fly); const show = u.dead ? Math.max(0, Math.min(1, (1 - (G.t - u.hurt)) / .4)) : 1;
    c.scale(u.face * (1 - puff), 1 + puff);
    const cell = (im, p) => { const z = im === m ? 1 : .5; c.drawImage(im, p * fw * z, 0, fw * z, fh * z, -fw * k / 2, -fh * k, fw * k, fh * k); };
    if (A.mix < 1) { c.globalAlpha = show * Math.min(1, 2 - 2 * A.mix); cell(m, A.o); } c.globalAlpha = show * Math.min(1, 2 * A.mix); cell(m, A.p); // 앞 동작을 살짝 겹쳐 부드럽게 이음
    if (hit && !u.dead) { c.globalAlpha = hit * .6; cell(WHITE[u.t.art], A.p); } c.restore();
    if (u.pow?.k === 'armor') { c.fillStyle = 'rgba(255,176,224,.2)'; c.strokeStyle = 'rgba(255,246,227,.85)'; c.lineWidth = 4; c.beginPath(); c.ellipse(u.x, u.y - S * .45, mw * .62, S * .62, 0, 0, 7); c.fill(); c.stroke(); }
    if (u.boost) { c.fillStyle = '#FFD35C'; for (let i = 0; i < 5; i++) { const a = t * 3 + i * 1.257; star(u.x + Math.cos(a) * 74, u.y - S * .5 + Math.sin(a) * 30, 15, a); } }
    if (u.dead) continue;
    const y = u.y - S - 26 - fly; label(u.hero ? u.t.name + ' (나)' : mode === 'shell' ? `${u.t.name} ${u.shells}` : u.t.name, u.x, y, 21, G.land && !u.hero ? TEAM[u.team] : '#FFF6E3');
    if (u.nick) label(u.nick, u.x, y - (u === me.tgt ? 56 : 25), 27, u.hero ? '#FFB35C' : '#5FE0D0'); // 같이 할 때는 트레이너 이름
    c.fillStyle = '#10243A'; c.beginPath(); c.roundRect(u.x - 50, y + 7, 100, 14, 7); c.fill(); c.fillStyle = u.team === me.team ? '#8FE36B' : '#FF7A6B'; c.beginPath(); c.roundRect(u.x - 47, y + 10, 94 * clamp1(u.hp / u.max), 8, 4); c.fill();
    if (u === me.tgt) { const q = G.mult(me.t.skillType, u.t.types), [a, col] = q > 1.2 ? ['유리', '#8FE36B'] : q < .8 ? ['불리', '#FF9C8F'] : ['보통', '#FFE08A']; c.fillStyle = col; c.beginPath(); c.roundRect(u.x - 32, y - 50, 64, 27, 9); c.fill(); c.fillStyle = '#10243A'; c.font = "600 19px 'IBM Plex Sans KR',sans-serif"; c.fillText(a, u.x, y - 30); }
  }
  // 기술
  for (const s of G.shots) { if (!sees(s.x, s.y, 60, 60)) continue;
    const col = COLOR[s.type], big = s.boost > 1 ? 1.9 : 1; if (Math.random() < .7) parts.push({ x: s.x, y: s.y, vx: R(-40, 40), vy: R(-40, 40), l: .35, m: .35, c: col, r: R(6, 12) * big, kind: 'dot', a: 0 });
    c.save(); c.translate(s.x, s.y); c.scale(big, big); c.globalAlpha = .35; c.fillStyle = col; c.beginPath(); c.arc(0, 0, 32, 0, 7); c.fill(); c.globalAlpha = 1; c.rotate(s.a); bolt(s.type, col, t); c.restore();
  }
  for (const p of parts) { c.globalAlpha = Math.min(1, p.l / p.m); c.fillStyle = p.c; if (p.kind === 'star') star(p.x, p.y, p.r * 1.5, p.a + t * 3); else { c.beginPath(); c.arc(p.x, p.y, p.r * p.l / p.m, 0, 7); c.fill(); } } c.globalAlpha = 1;
  for (const p of texts) label(p.t, p.x, p.y, p.s, p.c, Math.min(1, p.l / p.m * 2));

  // 화면 위 요소: 가까운 상대 방향, 이동 스틱
  c.setTransform(d, 0, 0, d, 0, 0);
  if (!me.dead && (!me.tgt || G.land || mode === 'shell') && count <= 0) { let o = null, b = 1e9; const go = G.land ? Object.keys(REGION).filter(k => G.land[k].owner !== me.team || (G.land[k].by && G.land[k].by !== me.team)).map(k => REGION[k]) : mode === 'shell' ? G.shells : G.units.filter(u => !u.dead && u.team !== me.team);
    for (const u of go) { const q = Math.hypot(u.x - me.x, u.y - me.y); if (q < b) { b = q; o = u; } }
    if (o && !(G.land && b < 200)) { const a = Math.atan2(o.y - me.y, o.x - me.x), r = Math.min(w, h) * .33; c.save(); c.translate(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); c.rotate(a); c.fillStyle = G.land ? TEAM[G.land[Object.keys(REGION).find(k => REGION[k] === o)].owner] : mode === 'shell' ? '#FFD35C' : '#FF7A6B'; c.strokeStyle = '#FFF6E3'; c.lineWidth = 3; c.beginPath(); c.moveTo(17, 0); c.lineTo(-11, -13); c.lineTo(-5, 0); c.lineTo(-11, 13); c.closePath(); c.fill(); c.stroke(); c.restore(); } }
  if (stick.id !== null) { c.fillStyle = 'rgba(16,36,58,.4)'; c.strokeStyle = 'rgba(255,246,227,.8)'; c.lineWidth = 3; c.beginPath(); c.arc(stick.ox, stick.oy, 52, 0, 7); c.fill(); c.stroke(); c.fillStyle = '#FFF6E3'; c.beginPath(); c.arc(stick.ox + stick.x * 40, stick.oy + stick.y * 40, 23, 0, 7); c.fill(); }
}
// 타입마다 다른 기술 모양 (오른쪽을 보고 그림)
function bolt(k, col, t) {
  c.fillStyle = col; c.strokeStyle = '#FFF6E3'; c.lineWidth = 4; c.lineJoin = 'round'; const P = (...a) => { c.beginPath(); for (let i = 0; i < a.length; i += 2) c.lineTo(a[i], a[i + 1]); c.closePath(); c.fill(); c.stroke(); };
  if (k === '전기') P(28, -4, 2, -16, 6, -3, -28, -8, -4, 14, -6, 3);
  else if (k === '얼음' || k === '강철') P(34, 0, 4, -12, -26, 0, 4, 12);
  else if (k === '풀' || k === '페어리') { c.rotate(t * 12); for (let i = 0; i < 4; i++) { c.rotate(1.571); c.beginPath(); c.ellipse(15, 0, 14, 7, 0, 0, 7); c.fill(); c.stroke(); } }
  else if (k === '에스퍼') { c.rotate(t * 5); star(0, 0, 26); c.stroke(); c.beginPath(); c.arc(0, 0, 32, 0, 7); c.stroke(); }
  else if (k === '격투') { c.beginPath(); c.roundRect(-16, -17, 36, 34, 12); c.fill(); c.stroke(); c.beginPath(); for (const y of [-6, 4]) { c.moveTo(4, y); c.lineTo(18, y); } c.stroke(); }
  else if (k === '땅' || k === '노말') { c.rotate(t * 9); P(22, -4, 12, -20, -10, -20, -22, 0, -10, 20, 14, 16); }
  else { c.beginPath(); c.moveTo(-34, 0); c.quadraticCurveTo(-6, -20, 8, -18); c.arc(8, 0, 18, -1.571, 1.571); c.quadraticCurveTo(-6, 20, -34, 0); c.fill(); c.stroke(); c.fillStyle = '#FFF6E3'; c.globalAlpha = .7; c.beginPath(); c.arc(9, 0, 8, 0, 7); c.fill(); }
}

function finish() {
  const h = G.hero, win = h.rank === 1, s = Math.round(G.t); screen('result');
  let title, text, stats = [['물리친 상대', h.kills], ['발견한 지역', G.seen.size], ['버틴 시간', clock(s)]];
  if (mode === 'last') {
    title = win ? '마지막 생존자!' : `${h.rank}등이에요`;
    text = win ? `${BOTS + 1}명 가운데 끝까지 살아남았어요.` : h.by ? `${h.by.nick ? h.by.nick + '의 ' : ''}${h.by.t.name}에게 졌어요. ${G.mult(h.by.t.skillType, h.t.types) > 1.2 ? '상성이 불리한 상대였으니 다음엔 피해 보세요.' : '게이지를 채운 채 다가가면 먼저 쏠 수 있어요.'}` : '밀물에 잠겼어요. 작은 지도의 청록색 선 안쪽에 머무르세요.';
  } else if (mode === 'land') {
    const top = Object.entries(G.score).sort((a, b) => b[1] - a[1]), us = REGION[h.team].name;
    title = win ? `${us} 편이 이겼어요!` : `${us} 편은 ${h.rank}위예요`;
    text = top.map(([k, v]) => `${REGION[k].name} ${v | 0}점`).join(', ') + (win ? '' : '. 빈 땅을 먼저 차지하면 점수가 빨리 올라요.');
    stats = [['우리 점수', G.score[h.team] | 0], ['차지한 땅', h.flags || 0], ['물리친 상대', h.kills], ['쓰러진 횟수', h.downs || 0]];
  } else if (mode === 'shell') {
    const t = [...G.units].sort((a, b) => b.shells - a.shells)[0], full = h.shells >= G.M.goal;
    title = full ? '조개를 다 모았어요!' : win ? '가장 많이 모았어요!' : `${h.rank}등이에요`;
    text = full ? `${G.M.goal}개를 가장 먼저 모았어요.` : win ? '시간이 끝날 때까지 1등을 지켰어요.' : `${t.t.name}${(t.t.name.charCodeAt(t.t.name.length - 1) - 44032) % 28 ? '이' : '가'} ${t.shells}개를 모았어요. 조개가 많은 상대를 쓰러뜨리면 절반이 떨어져요.`;
    stats = [['모은 조개', h.shells], ['물리친 상대', h.kills], ['걸린 시간', clock(s)]];
  } else {
    const old = best[level] || 0, neo = !crew && s > old; if (neo) { best[level] = s; try { localStorage.setItem('lingo-best', JSON.stringify(best)); } catch {} }
    title = neo ? '새 기록이에요!' : `${clock(s)} 버텼어요`; text = `${LEVEL[level].name} 난이도에서 ${clock(s)} 동안 버텼어요. ` + (neo ? (old ? `전 기록은 ${clock(old)}이었어요.` : '다음에는 이 기록을 넘어 보세요.') : `최고 기록은 ${clock(old)}이에요.`);
    stats = [['버틴 시간', clock(s)], ['물리친 상대', h.kills], crew ? ['같이 한 사람', G.humans.length] : ['최고 기록', clock(best[level])]];
    if (crew) text = `다 같이 ${clock(s)} 동안 버텼어요.`;
  }
  // 같이 한 사람들의 결과
  $('resCrew').hidden = !crew; if (crew) $('resCrew').textContent = [...G.humans].sort((a, b) => (a.rank || 99) - (b.rank || 99) || b.kills - a.kills).map(u => `${u.nick}: ${mode === 'shell' ? `조개 ${u.shells}개` : mode === 'last' ? `${u.rank}등` : mode === 'land' ? `${REGION[u.team].name} 편 ${u.rank}위` : `물리침 ${u.kills}`}`).join(', ');
  $('again').textContent = crew ? '방으로 돌아가기' : '한 판 더';
  $('resPic').src = hero.art + '.webp'; $('resTitle').textContent = title; $('resText').textContent = text;
  $('resStats').innerHTML = stats.map(([a, b]) => `<div><span>${a}</span><b>${b}</b></div>`).join('');
  $('again').focus();
}
window.__lingo = { get G() { return G; }, act: u => ACT.get(u) };
}
