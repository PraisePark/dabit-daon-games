{
const $ = id => document.getElementById(id);
const COLOR = {노말:'#C9C3B4',격투:'#FF8B6B',독:'#CF94F2',땅:'#DDB26A',비행:'#9CC7FF',벌레:'#BBD44A',바위:'#CDBB84',고스트:'#A99BEA',강철:'#A9C4CF',불꽃:'#FF8A4C',물:'#62B5FF',전기:'#FFD64A',풀:'#8FD65A',얼음:'#8CE6EC',에스퍼:'#FF93BE',드래곤:'#8FA0FF',악:'#A8A0B0',페어리:'#FFB0E0'};
const byCode = new Map(TAGS.map(t => [t.qr, t]));
const OPT = { formats: ['MicroQRCode', 'QRCode'], tryHarder: true, maxNumberOfSymbols: 4 };
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const say = t => { $('msg').textContent = t; };
const HOST = 'world.pokemonmezastar.com'; // 트레이너 QR 주소의 도메인. 접속하지는 않고 구분에만 씀
const KEY = 'lingo-trainers';
let data = { cur: 'guest', who: { guest: { name: '트레이너 없이', codes: [] } } }, log = [], stream = null, run = 0, t0 = 0, last = '', lastAt = 0, maybe = '', ready = false;
try { const d = JSON.parse(localStorage.getItem(KEY)); if (d?.who?.guest && d.who[d.cur]) data = d; } catch {}
const me = () => data.who[data.cur];
const pull = () => { log = me().codes.map(code => ({ code })); };
pull();

// 인식기
const read = async src => (await ZXingWASM.readBarcodes(src, OPT)).map(r => r.format === 'MicroQRCode' ? (/^\d{8}$/.test(r.text) ? r.text : '') : isTrainer(r.text) ? r.text : '').filter(Boolean);
function isTrainer(t) { try { const u = new URL(t); return u.protocol === 'https:' && u.hostname === HOST && u.search.length > 10; } catch { return false; } }
// 트레이너 QR의 원래 내용은 저장하지 않고, 되돌릴 수 없는 값으로 바꿔 구분만 함
async function trainer(text) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  const id = [...h.slice(0, 12)].map(b => b.toString(16).padStart(2, '0')).join('');
  const isNew = !data.who[id];
  if (isNew) data.who[id] = { name: `트레이너 ${Object.keys(data.who).length}`, codes: [] };
  data.cur = id; pull(); save(); drawMe();
  $('card').innerHTML = `<h2>${isNew ? '처음 만난 트레이너예요' : esc(me().name) + ', 반가워요!'}</h2><p>${isNew ? '위에서 이름을 바꾸고 태그를 찍어 보세요. 찍은 몬스터가 이 트레이너에게 모여요.' : `몬스터 ${log.length}마리를 불러왔어요. 목록에서 골라 보세요.`}</p>`;
  navigator.vibrate?.(60);
  say('트레이너를 읽었어요. 이제 태그를 비춰 보세요.');
}
function drawMe() {
  $('name').value = me().name;
  $('name').disabled = data.cur === 'guest';
}
async function prepare() {
  const bin = Uint8Array.from(atob(window.ZXING_WASM), c => c.charCodeAt(0));
  await ZXingWASM.prepareZXingModule({ overrides: { wasmBinary: bin.buffer }, fireImmediately: true });
  ready = true;
  $('start').disabled = false;
  say('준비됐어요. 카메라를 켜 주세요.');
}

// 결과
const chip = t => `<span class="chip" style="background:${COLOR[t]}">${t}</span>`;
function show(code, sec) {
  const t = byCode.get(code);
  const time = sec == null ? '' : ` <small>${sec.toFixed(1)}초 걸림</small>`;
  if (!t) {
    $('card').innerHTML = `<div><p>QR 번호${time}</p><p class="code">${esc(code)}</p></div><h3>아직 등록되지 않은 태그예요</h3><p>QR은 잘 읽혔어요. 이 번호와 태그 사진을 알려주면 능력치를 추가할 수 있어요.</p>`;
    return;
  }
  const S = [['HP', t.hp, 290], ['공격', t.atk, 180], ['방어', t.def, 180], ['특수공격', t.spa, 180], ['특수방어', t.spd, 180], ['스피드', t.spe, 180]];
  $('card').innerHTML = `<div class="top"><img src="${t.art}.webp" alt=""><div style="display:grid;gap:8px"><h2>${esc(t.name)}</h2><div class="chips">${t.types.map(chip).join('')}</div><span>별 ${t.stars}개, 에너지 ${t.energy}</span></div></div>
<div><p>QR 번호${time}</p><p class="code">${code}</p><small>태그 ${t.tagNo}</small></div>
<div style="display:grid;gap:7px">${S.map(([n, v, m]) => `<div class="stat"><span>${n}</span><span class="bar"><i style="width:${Math.min(100, v / m * 100)}%;background:${COLOR[t.types[0]]}"></i></span><b>${v}</b></div>`).join('')}</div>
<div class="chips"><span>${t.skillType} 기술이 강한 상대</span>${TYPES[t.skillType].strong.map(chip).join('') || '<span>없어요</span>'}</div>
${t.power ? `<div class="power"><h3>${POWERS[t.power].name}</h3><p>${POWERS[t.power].desc} 한 판에 한 번 쓸 수 있어요.</p></div>` : ''}
<button class="main fight" data-no="${t.tagNo}">이 몬스터로 출전하기</button>`;
}
function drawLog() {
  $('logbox').hidden = !log.length;
  $('logbox').style.display = log.length ? 'grid' : '';
  $('count').textContent = `${me().name}의 몬스터 ${log.length}마리`;
  $('log').innerHTML = log.map((x, i) => `<li><button data-i="${i}"><span>${esc(byCode.get(x.code)?.name ?? '미등록 태그')}</span><span>${esc(x.code)}</span></button></li>`).join('');
}
function save() { try { me().codes = log.map(x => x.code); localStorage.setItem(KEY, JSON.stringify(data)); } catch {} drawLog(); }
function found(code, sec) {
  log = [{ code }, ...log.filter(x => x.code !== code)].slice(0, 100);
  save();
  show(code, sec);
  navigator.vibrate?.(60);
  $('frame').classList.add('hit');
  setTimeout(() => $('frame').classList.remove('hit'), 900);
  say(byCode.has(code) ? '읽었어요. 다른 태그를 비춰 보세요.' : '번호는 읽었지만 등록되지 않은 태그예요.');
}

// 카메라: 전체 화면과 가운데 확대를 번갈아 읽음
const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
function grab(v, zoom) {
  const w = v.videoWidth, h = v.videoHeight, c = zoom ? Math.min(w, h) * .6 : 0;
  const sw = c || w, sh = c || h, k = Math.min(1, 1280 / Math.max(sw, sh));
  cv.width = Math.round(sw * k); cv.height = Math.round(sh * k);
  cx.drawImage(v, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, cv.width, cv.height);
  return cx.getImageData(0, 0, cv.width, cv.height);
}
async function loop(id) {
  const v = $('video');
  for (let n = 0; id === run; n++) {
    if (v.readyState >= 2 && v.videoWidth) {
      try {
        const codes = await read(grab(v, n % 2 === 0)), now = performance.now();
        if (id !== run) return;
        // 여러 개가 보일 때 결과가 계속 바뀌지 않게, 방금 읽은 태그가 보이면 그대로 둠
        const code = codes.includes(last) ? last : codes[0];
        if (code && code === last) { lastAt = now; t0 = now; }
        else if (code) {
          // 등록된 번호는 바로, 모르는 번호는 두 번 같을 때만 인정
          if (byCode.has(code) || maybe === code || code.startsWith('https')) {
            if (now - lastAt > 700) { if (code.startsWith('https')) await trainer(code); else found(code, (now - t0) / 1000); last = code; lastAt = t0 = now; maybe = ''; }
          } else maybe = code;
        } else if (last && now - lastAt > 1500) { last = ''; t0 = now; }
        else if (!last && now - t0 > 8000) say('안 읽히면 태그를 조금 멀리 하거나 기울여 빛 반사를 피해 보세요.');
      } catch (e) { console.error(e); stop(); say('인식기에 문제가 생겼어요. 페이지를 새로고침해 주세요.'); return; }
    }
    await new Promise(r => setTimeout(r, 90));
  }
}
function stop() {
  run++;
  stream?.getTracks().forEach(t => t.stop());
  stream = null;
  $('video').srcObject = null;
  for (const i of ['video', 'frame', 'stop', 'torch']) $(i).hidden = true;
  $('idle').hidden = false;
}
async function start() {
  if (!ready) return;
  $('start').disabled = true;
  say('카메라를 켜고 있어요. 권한을 물으면 허용해 주세요.');
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'NotAllowedError');
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
    const v = $('video'), track = stream.getVideoTracks()[0], cap = track.getCapabilities?.() ?? {};
    track.onended = () => { if (stream) { stop(); say('카메라가 꺼졌어요. 다시 켜 주세요.'); } };
    if (cap.focusMode?.includes('continuous')) track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
    v.srcObject = stream;
    await v.play();
    v.hidden = $('frame').hidden = $('stop').hidden = false;
    $('idle').hidden = true;
    $('torch').hidden = !cap.torch; $('torch').dataset.on = ''; $('torch').textContent = '불빛 켜기';
    say('태그 뒷면을 테두리 안에 맞춰 주세요.');
    last = maybe = ''; lastAt = 0; t0 = performance.now();
    loop(++run);
  } catch (e) {
    stop();
    say(e.name === 'NotFoundError' ? '카메라를 찾지 못했어요. 사진으로 읽기를 써 주세요.'
      : e.name === 'NotReadableError' ? '다른 앱이 카메라를 쓰고 있어요. 그 앱을 닫고 다시 켜 주세요.'
      : '여기서는 카메라를 쓸 수 없어요. 크롬이나 사파리에서 열어 권한을 허용하거나, 사진으로 읽기를 써 주세요.');
  }
  $('start').disabled = false;
}
$('start').onclick = start;
$('stop').onclick = () => { stop(); say('카메라를 껐어요.'); };
$('torch').onclick = async () => {
  const on = !$('torch').dataset.on;
  try { await stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: on }] }); $('torch').dataset.on = on ? '1' : ''; $('torch').textContent = on ? '불빛 끄기' : '불빛 켜기'; } catch { say('이 휴대폰에서는 불빛을 켤 수 없어요.'); }
};
document.addEventListener('visibilitychange', () => { if (document.hidden && stream) { stop(); say('화면을 벗어나 카메라를 껐어요. 다시 켜 주세요.'); } });

// 사진: 큰 사진은 줄여 읽고, 안 되면 더 크게 다시
$('file').onchange = async e => {
  const f = e.target.files[0]; e.target.value = '';
  if (!f || !ready) return;
  say('사진을 읽고 있어요.');
  try {
    const img = await createImageBitmap(f), t = performance.now();
    let codes = [];
    for (const m of [1600, 2800]) {
      const k = Math.min(1, m / Math.max(img.width, img.height));
      cv.width = Math.round(img.width * k); cv.height = Math.round(img.height * k);
      cx.drawImage(img, 0, 0, cv.width, cv.height);
      codes = await read(cx.getImageData(0, 0, cv.width, cv.height));
      if (codes.length || k === 1) break;
    }
    const tr = codes.filter(c => c.startsWith('https')), u = [...new Set(codes)].filter(c => !tr.includes(c));
    if (tr.length > 1) return say('트레이너 QR이 여러 개 보여요. 하나만 나오게 찍어 주세요.');
    if (tr.length) { await trainer(tr[0]); if (!u.length) return; }
    if (!u.length) return say('QR을 찾지 못했어요. 태그 뒷면을 더 가까이, 반사 없이 찍어 주세요.');
    u.forEach(c => found(c, (performance.now() - t) / 1000));
    if (u.length > 1) say(`사진에서 태그 ${u.length}종류를 읽었어요. 아래 목록에서 골라 보세요.`);
  } catch { say('이 사진은 열 수 없어요. JPG나 PNG 사진으로 다시 해 주세요.'); }
};
$('card').onclick = e => { const b = e.target.closest('.fight'); if (b) { stop(); LingoGame.open(TAGS.find(t => t.tagNo === b.dataset.no)); } };
$('log').onclick = e => { const b = e.target.closest('button'); if (b) { show(log[b.dataset.i].code); $('card').scrollIntoView({ block: 'nearest' }); } };
let sure = 0;
$('clear').onclick = () => {
  // 실수로 지우지 않게 한 번 더 누르도록
  if (Date.now() - sure > 3000) { sure = Date.now(); $('clear').textContent = '한 번 더 누르면 지워요'; setTimeout(() => { $('clear').textContent = '지우기'; }, 3000); return; }
  sure = 0; log = []; save(); $('clear').textContent = '지우기';
};
$('name').oninput = () => { if (data.cur !== 'guest') { me().name = $('name').value.trim().slice(0, 12) || '이름 없음'; save(); } };
$('leave').onclick = () => { data.cur = 'guest'; pull(); save(); drawMe(); say('트레이너 QR을 비추면 바꿀 수 있어요.'); };
window.LingoTrainer = () => data.cur === 'guest' ? '' : me().name.slice(0, 8); // 같이 할 때 쓸 이름
drawMe();
drawLog();
prepare().catch(e => { console.error(e); say('인식기를 불러오지 못했어요. 새로고침하거나 다른 브라우저에서 열어 주세요.'); });
if ('serviceWorker' in navigator && !/claude/.test(location.hostname)) navigator.serviceWorker.register('sw.js').catch(() => {});
}
