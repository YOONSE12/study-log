// 친구와 공부 대결: Firebase(익명 로그인 + Firestore)로 방 안 사람들의 순공부 시간을 나눠 봐요.
// 데이터 모양
//   rooms/{코드}            { createdBy, createdAt }
//   rooms/{코드}/members/{uid} { nick, dayKey, weekStart, today, week, total, segStart, subject, exam, mode, updatedAt }
//   today/week는 '쉬기 전까지' 쌓인 시간이고, 공부 중이면 segStart부터 지금까지를 더해서 보여 줘요.

const SDK = 'https://www.gstatic.com/firebasejs/10.12.2';
const ROOM_KEY = 'studylog.room.v1';
const NICK_KEY = 'studylog.nick.v1';
const STALE = 3 * 60 * 1000; // 이만큼 소식이 없으면 창을 닫은 것으로 봐요
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

const box = document.getElementById('battle');

function h(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (v !== false && v != null) e.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null) e.append(kid);
  return e;
}
function show(...nodes) { box.replaceChildren(...nodes); }
function message(text, err = false) {
  show(h('div', { class: 'battle-body' }, h('p', { class: 'battle-msg' + (err ? ' err' : '') }, text)));
}
function cleanCode(v) { return (v || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); }
function cleanNick(v) { return (v || '').trim().slice(0, 12); }

async function main() {
  const cfg = window.FIREBASE_CONFIG;
  if (!cfg) {
    message('친구 대결은 아직 준비 중이에요. firebase-config.js에 Firebase 설정을 넣으면 켜져요.');
    return;
  }
  // 메인 스크립트가 준비될 때까지 기다림
  while (!window.focusStats) await new Promise(r => setTimeout(r, 50));
  const H = window.focusHelpers;

  message('서버에 연결하는 중…');
  let fb;
  try {
    const [app, auth, fs] = await Promise.all([
      import(`${SDK}/firebase-app.js`),
      import(`${SDK}/firebase-auth.js`),
      import(`${SDK}/firebase-firestore.js`),
    ]);
    const a = app.initializeApp(cfg);
    const authInst = auth.getAuth(a);
    await auth.signInAnonymously(authInst);
    fb = { ...fs, db: fs.getFirestore(a), uid: authInst.currentUser.uid };
  } catch (e) {
    console.error(e);
    message('서버에 연결하지 못했어요. 인터넷 연결과 Firebase 설정(익명 로그인 켜기)을 확인해 주세요.', true);
    return;
  }
  const { db, uid, doc, getDoc, setDoc, deleteDoc, collection, onSnapshot } = fb;

  let room = null;          // 지금 들어가 있는 방 코드
  let members = [];         // 서버에서 받은 방 사람들
  let unsub = null;
  let range = 'today';
  let listEl = null;
  let pushTimer = null;

  const nick = () => localStorage.getItem(NICK_KEY) || '';
  const inviteLink = code => `${location.origin}${location.pathname}?room=${code}`;

  // 내 시간 올리기 (잦은 변경은 묶어서 한 번에)
  function push(now = false) {
    if (!room) return;
    clearTimeout(pushTimer);
    pushTimer = setTimeout(async () => {
      const s = window.focusStats();
      try {
        await setDoc(doc(db, 'rooms', room, 'members', uid), {
          nick: nick(), dayKey: s.dayKey, weekStart: s.weekStart,
          today: Math.round(s.today), week: Math.round(s.week), total: Math.round(s.total),
          segStart: s.segStart, subject: s.subject.slice(0, 40), exam: s.exam, mode: s.mode,
          updatedAt: Date.now(),
        });
      } catch (e) { console.error('기록 올리기 실패', e); }
    }, now ? 0 : 800);
  }
  window.addEventListener('studychange', () => { push(); drawList(); });
  // 공부 중에는 1분마다 '아직 여기 있어요' 알림
  setInterval(() => { if (room && window.focusStats().segStart) push(true); }, 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') push(true); });

  // 한 사람의 시간 계산
  function timeOf(m, isMe) {
    const now = Date.now();
    if (isMe) {
      const s = window.focusStats();
      const live = s.segStart ? now - s.segStart : 0;
      return { ms: (range === 'today' ? s.today : s.week) + live, studying: !!s.segStart, subject: s.subject, exam: s.exam };
    }
    const sameDay = m.dayKey === H.dayKey(now);
    const sameWeek = m.weekStart === H.startOfWeek();
    let base = range === 'today' ? (sameDay ? m.today : 0) : (sameWeek ? m.week : 0);
    const alive = !!m.segStart && now - m.updatedAt < STALE;
    const live = m.segStart ? Math.max(0, (alive ? now : m.updatedAt) - m.segStart) : 0;
    return { ms: (base || 0) + live, studying: alive, subject: m.subject, exam: m.exam };
  }

  function drawList() {
    if (!room || !listEl) return;
    const rows = members.map(m => ({ m, isMe: m.id === uid, ...timeOf(m, m.id === uid) }));
    if (!rows.some(r => r.isMe)) rows.push({ m: { nick: nick() }, isMe: true, ...timeOf(null, true) });
    rows.sort((a, b) => b.ms - a.ms);
    const max = Math.max(1, rows[0]?.ms || 1);
    listEl.replaceChildren(...rows.map((r, i) => {
      const status = r.studying ? `${r.exam ? '모의고사' : '공부 중'}${r.subject ? ' · ' + r.subject : ''}` : '쉬는 중';
      const fill = h('div', { class: 'fill' });
      fill.style.width = Math.max(2, r.ms / max * 100) + '%';
      return h('li', { class: r.isMe ? 'me' : '' },
        h('span', { class: 'num' }, String(i + 1)),
        h('span', { class: 'who' },
          h('span', { class: 'name', title: r.m.nick || '' }, (r.m.nick || '이름 없음') + (r.isMe ? ' (나)' : '')),
          h('span', { class: 'live' + (r.studying ? ' on' : '') }, status)),
        h('div', { class: 'track' }, fill),
        h('span', { class: 'time' }, H.hms(r.ms)));
    }));
  }
  setInterval(drawList, 1000);

  // 방 밖: 닉네임 + 방 만들기 / 코드로 들어가기
  function drawLobby(prefill = '', err = '') {
    const nickIn = h('input', { type: 'text', maxlength: 12, placeholder: '친구들에게 보일 이름', value: nick(), 'aria-label': '닉네임', id: 'battle-nick' });
    const codeIn = h('input', { type: 'text', maxlength: 6, placeholder: '예: K7M2QX', value: prefill, 'aria-label': '방 코드' });
    const needNick = () => {
      const n = cleanNick(nickIn.value);
      if (!n) { nickIn.focus(); errEl.textContent = '닉네임을 먼저 적어 주세요.'; return null; }
      localStorage.setItem(NICK_KEY, n);
      return n;
    };
    const errEl = h('p', { class: 'battle-msg err', role: 'status' }, err);
    const createBtn = h('button', { class: 'sbtn blue', type: 'button', onclick: async () => {
      if (!needNick()) return;
      createBtn.disabled = true;
      try {
        let code = '';
        for (let i = 0; i < 6; i++) code += CODE_CHARS[crypto.getRandomValues(new Uint32Array(1))[0] % CODE_CHARS.length];
        await setDoc(doc(db, 'rooms', code), { createdBy: uid, createdAt: Date.now() });
        await enter(code);
      } catch (e) {
        console.error(e);
        errEl.textContent = '방을 만들지 못했어요. 잠시 뒤 다시 해 보세요.';
        createBtn.disabled = false;
      }
    } }, '새 방 만들기');
    const joinBtn = h('button', { class: 'sbtn blue', type: 'button', onclick: async () => {
      if (!needNick()) return;
      const code = cleanCode(codeIn.value);
      if (code.length !== 6) { errEl.textContent = '방 코드 6글자를 적어 주세요.'; codeIn.focus(); return; }
      joinBtn.disabled = true;
      await enter(code);
      joinBtn.disabled = false;
    } }, '들어가기');
    codeIn.addEventListener('keydown', e => { if (e.key === 'Enter') joinBtn.click(); });

    show(h('div', { class: 'battle-body' },
      h('div', { class: 'nick-row' }, h('label', { for: 'battle-nick' }, '내 닉네임'), nickIn),
      h('div', { class: 'join-grid' },
        h('div', {}, h('h3', {}, '방 만들고 친구 초대하기'),
          h('p', { class: 'battle-msg', style: 'margin-bottom:10px' }, '방을 만들면 초대 링크가 생겨요. 링크를 친구들에게 보내 주세요.'),
          createBtn),
        h('div', {}, h('h3', {}, prefill ? '초대받은 방에 들어가기' : '받은 코드로 들어가기'),
          h('div', { class: 'join-row' }, codeIn, joinBtn))),
      errEl));
    if (prefill && !nick()) nickIn.focus();
  }

  // 방 안
  async function enter(code) {
    try {
      const snap = await getDoc(doc(db, 'rooms', code));
      if (!snap.exists()) { drawLobby(code, `'${code}' 방을 찾지 못했어요. 코드를 다시 확인해 주세요.`); return; }
    } catch (e) {
      console.error(e);
      drawLobby(code, '방에 들어가지 못했어요. 잠시 뒤 다시 해 보세요.');
      return;
    }
    // 다른 방에 있었다면 거기서는 내 이름을 빼요
    const prev = room || localStorage.getItem(ROOM_KEY);
    if (prev && prev !== code) deleteDoc(doc(db, 'rooms', prev, 'members', uid)).catch(() => {});
    room = code;
    localStorage.setItem(ROOM_KEY, code);
    history.replaceState(null, '', `${location.pathname}?room=${code}${location.hash}`);
    drawRoom();
    push(true);
    unsub?.();
    unsub = onSnapshot(collection(db, 'rooms', code, 'members'), qs => {
      members = qs.docs.map(d => ({ id: d.id, ...d.data() }));
      drawList();
    }, e => {
      console.error(e);
      listEl?.replaceChildren(h('li', {}, h('span', { class: 'battle-msg err' }, '순위를 불러오지 못했어요.')));
    });
  }

  async function leave() {
    if (!confirm('이 방에서 나갈까요? 친구들 순위에서 내 이름이 빠져요.')) return;
    const code = room;
    room = null; members = [];
    unsub?.(); unsub = null;
    localStorage.removeItem(ROOM_KEY);
    history.replaceState(null, '', location.pathname + location.hash);
    try { await deleteDoc(doc(db, 'rooms', code, 'members', uid)); } catch (e) { console.error(e); }
    drawLobby();
  }

  function drawRoom() {
    const copyBtn = h('button', { class: 'sbtn blue', type: 'button', onclick: async () => {
      const link = inviteLink(room);
      try { await navigator.clipboard.writeText(link); copyBtn.textContent = '복사했어요!'; }
      catch { prompt('이 링크를 복사해서 친구에게 보내 주세요', link); }
      setTimeout(() => { copyBtn.textContent = '초대 링크 복사'; }, 1500);
    } }, '초대 링크 복사');
    const nickBtn = h('button', { class: 'sbtn', type: 'button', onclick: () => {
      const n = cleanNick(prompt('새 닉네임 (12글자까지)', nick()) || '');
      if (!n) return;
      localStorage.setItem(NICK_KEY, n);
      push(true); drawList();
    } }, '닉네임 바꾸기');
    const leaveBtn = h('button', { class: 'sbtn', type: 'button', onclick: leave }, '방 나가기');

    const tabs = ['today', 'week'].map(r => h('button', {
      class: 'tab', role: 'tab', type: 'button', 'aria-selected': String(r === range),
      onclick: e => {
        range = r;
        tabs.forEach(t => t.setAttribute('aria-selected', String(t === e.currentTarget)));
        drawList();
      },
    }, r === 'today' ? '오늘 순위' : '이번 주 순위'));

    listEl = h('ol', { class: 'rank' });
    const note = location.protocol === 'file:'
      ? h('p', { class: 'battle-msg err', style: 'margin-top:10px' }, '지금은 내 컴퓨터 파일로 열려 있어서 초대 링크가 친구에게는 열리지 않아요. 인터넷 주소(GitHub Pages)로 열어서 복사해 주세요.')
      : h('p', { class: 'battle-msg', style: 'margin-top:10px' }, '타이머를 켜면 친구들 화면에도 실시간으로 시간이 올라가요.');

    show(
      h('div', { class: 'battle-head' },
        h('span', { class: 'room' }, '대결 방', h('code', {}, room)),
        h('div', { class: 'acts' }, copyBtn, nickBtn, leaveBtn)),
      h('div', { class: 'battle-body' },
        h('div', { class: 'tabs', role: 'tablist', 'aria-label': '순위 범위' }, tabs),
        listEl, note));
    drawList();
  }

  // 시작: 초대 링크로 왔으면 그 방, 아니면 전에 있던 방
  const fromUrl = cleanCode(new URLSearchParams(location.search).get('room'));
  const saved = localStorage.getItem(ROOM_KEY);
  if (fromUrl && fromUrl !== saved) {
    if (nick()) await enter(fromUrl); else drawLobby(fromUrl);
  } else if (saved && nick()) {
    await enter(saved);
  } else {
    drawLobby();
  }
}

main().catch(e => { console.error(e); message('친구 대결을 불러오다 문제가 생겼어요.', true); });
