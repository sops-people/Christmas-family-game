// Phone controller: join, vote, act, draw, read your secret memory.
(() => {
  const app = document.getElementById('app');
  const conn = document.getElementById('conn');
  const AVATARS = ['🎅', '🤶', '🦌', '⛄', '🎄', '⭐', '🍪', '🧦', '🔔', '🎁', '🐧', '🦊', '🐻', '🐱', '🐶', '🦄', '👑', '🚀', '🍊', '🧁'];
  const COLORS = ['#1d1d1b', '#c0183f', '#1f9d55', '#2b7fc0', '#f2a516'];

  let S = null, offset = 0, lastHtml = '';
  // ?pid=... lets a laptop preview a phone as an existing player (handy for testing).
  const urlPid = new URLSearchParams(location.search).get('pid');
  let pid = urlPid || localStorage.getItem('fd_pid');
  if (!pid || !/^[a-z0-9]{6,24}$/.test(pid)) {
    pid = Array.from(crypto.getRandomValues(new Uint8Array(10)), b => (b % 36).toString(36)).join('');
    localStorage.setItem('fd_pid', pid);
  }
  if (urlPid) document.title += ' · ' + urlPid;
  const draft = {
    name: localStorage.getItem('fd_name') || '',
    avatar: localStorage.getItem('fd_avatar') || '',
    editing: false, error: '', busy: false,
  };
  let penColor = COLORS[0];

  const t = (k, v) => T(S ? S.lang : 'en', k, v);
  const P = id => (S.players.find(p => p.id === id) || { name: '?', avatar: '❔', team: 0 });
  const byName = n => S.players.find(p => norm(p.name) === norm(n));

  // ---------------------------------------------------------- network
  function connect() {
    const es = new EventSource('/events?kind=player&pid=' + pid);
    es.onmessage = e => {
      S = JSON.parse(e.data);
      offset = S.now - Date.now();
      conn.hidden = true;
      render();
    };
    es.onerror = () => { conn.textContent = t('reconnecting'); conn.hidden = false; };
  }

  async function act(action, extra = {}) {
    try {
      const res = await fetch('/api/player', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.assign({ pid, action }, extra)),
      });
      return await res.json();
    } catch (e) {
      return { error: 'offline' };
    }
  }

  // ---------------------------------------------------------- helpers
  function timer(r) {
    return r.endsAt ? `<span class="timer" data-ends="${r.endsAt}"></span>` : '';
  }

  function tick() {
    const now = Date.now() + offset;
    document.querySelectorAll('[data-ends]').forEach(el => {
      const left = Math.max(0, Math.ceil((+el.dataset.ends - now) / 1000));
      el.textContent = left;
      el.classList.toggle('low', left <= 5);
    });
  }
  setInterval(tick, 250);

  const media = f => '/media/' + encodeURIComponent(f);
  const gainHtml = g => (g ? `<p class="gain">+${g}</p>` : '');

  // ---------------------------------------------------------- views
  function header() {
    const m = S.me;
    return `<header class="me team${m.team}"><span class="av-s">${esc(m.avatar)}</span><b>${esc(m.name)}</b>
      <span class="team-tag">${t('team' + m.team)}</span><span class="pts">${m.score} ${t('pts')}</span></header>`;
  }

  function joinView() {
    return `<section class="card">
      <h1 class="brand">🎄 Family Deck</h1>
      <label class="lbl" for="name">${t('yourName')}</label>
      <input id="name" class="input" maxlength="24" autocomplete="given-name" value="${esc(draft.name)}" placeholder="${esc(t('namePh'))}">
      <p class="lbl">${t('pickAvatar')}</p>
      <div class="avatars">${AVATARS.map(a => `<button class="av ${a === draft.avatar ? 'on' : ''}" data-act="avatar" data-v="${a}">${a}</button>`).join('')}</div>
      ${draft.error ? `<p class="err">${t(draft.error)}</p>` : ''}
      <button class="btn big gold" data-act="join">${t('join')}</button>
      <a class="link" href="/add">${t('addCardLink')}</a>
    </section>`;
  }

  function lobbyView() {
    const m = S.me;
    return `<section class="card center">
      <div class="huge">${esc(m.avatar)}</div>
      <h2>${t('hi', { name: esc(m.name) })}</h2>
      <p class="muted">${t('lookAtTv')}</p>
      <div class="row"><a class="btn" href="/add">${t('addCard')}</a><button class="btn ghost" data-act="edit">${t('changeName')}</button></div>
    </section>`;
  }

  function wsiView() {
    const r = S.round, m = S.me;
    const q = r.card.kind === 'quote' && r.card.text ? t('wsiQ') : t('wsiQ2');
    if (r.step === 'vote') {
      if (m.isSubject) {
        return `<section class="card center"><div class="huge">🤫</div><h2>${t('aboutYou')}</h2>
          <p class="muted">${t('aboutYouSub')}</p>${timer(r)}</section>`;
      }
      return `<section class="card"><div class="q-head"><h2>${q}</h2>${timer(r)}</div>
        <div class="options">${r.options.map((o, i) => {
          const p = byName(o);
          return `<button class="opt ${m.vote === o ? 'on' : ''}" data-act="vote" data-v="${esc(o)}">
            <span class="letter">${'ABCD'[i]}</span>${p ? esc(p.avatar) + ' ' : ''}${esc(o)}</button>`;
        }).join('')}</div>
        ${m.vote ? `<p class="muted center">${t('voteLocked')}</p>` : ''}</section>`;
    }
    const who = r.card.who;
    let icon, msg;
    if (m.isSubject) { icon = '🎤'; msg = t('yourStory'); }
    else if (!m.vote) { icon = '⏰'; msg = t('noVote', { who: esc(who) }); }
    else if (norm(m.vote) === norm(who)) { icon = '🎉'; msg = t('gotIt'); }
    else { icon = '🙈'; msg = t('itWas', { who: esc(who) }); }
    return `<section class="card center"><div class="huge">${icon}</div><h2>${msg}</h2>${gainHtml(m.gain)}
      ${r.card.story ? `<div class="story">${esc(r.card.story)}</div>` : ''}</section>`;
  }

  function padHtml(key) {
    return `<canvas id="pad" data-key="${esc(key)}"></canvas>
      <div class="tools">${COLORS.map(c => `<button class="swatch ${c === penColor ? 'on' : ''}" style="background:${c}" data-act="color" data-v="${c}" aria-label="color"></button>`).join('')}
      <button class="btn" data-act="clear">${t('clear')}</button></div>`;
  }

  function chView() {
    const r = S.round, m = S.me, actor = P(r.actor);
    if (m.isActor && r.step === 'ready') {
      return `<section class="card center"><div class="huge">🎭</div><h2>${t('youreUp')}</h2>
        <p class="muted">${t('hideScreen')}</p>
        <div class="seg">${['act', 'draw'].map(md => `<button class="segb ${r.mode === md ? 'on' : ''}" data-act="chMode" data-v="${md}">${t('mode_' + md)}</button>`).join('')}</div>
        <button class="btn big gold" data-act="chStart">${t('startTurn')}</button></section>`;
    }
    if (m.isActor && r.step === 'play') {
      const it = m.item || {};
      return `<section class="card actor">
        <div class="row between" style="margin-top:0">${timer(r)}
          <div class="seg small" style="margin:0">${['act', 'draw'].map(md => `<button class="segb ${r.mode === md ? 'on' : ''}" data-act="chMode" data-v="${md}">${t('mode_' + md)}</button>`).join('')}</div></div>
        <p class="kind">${t('kind_' + (it.kind || 'story'))}</p>
        <h2 class="item">${esc(it.title)}</h2>
        ${r.mode === 'draw' ? padHtml(it.id + '|' + r.mode) : (it.photo ? `<img class="thumb" src="${media(it.photo)}" alt="">` : '')}
        <div class="row"><button class="btn big pass" data-act="pass">⏭ ${t('pass')}</button><button class="btn big got" data-act="got">✅ ${t('gotIt2')}</button></div>
      </section>`;
    }
    const mate = actor.team === m.team;
    if (r.step === 'ready') {
      return `<section class="card center"><div class="huge">${esc(actor.avatar)}</div>
        <h2>${t(mate ? 'chMate' : 'chOpp', { name: esc(actor.name) })}</h2><p class="muted">${t(mate ? 'chMateHint' : 'chOppHint')}</p></section>`;
    }
    if (r.step === 'play') {
      return `<section class="card center"><div class="huge pulse">${mate ? '🗣️' : '🤐'}</div>
        <h2>${mate ? t('shout') : t('quiet')}</h2>${timer(r)}</section>`;
    }
    return `<section class="card center"><div class="huge">⏰</div><h2>${t('turnOver')}</h2>
      <p><b>${t('teamGot', { team: t('team' + r.team), n: r.turnScore })}</b></p>${gainHtml(m.gain)}</section>`;
  }

  function memoryHtml(c, small) {
    return `<div class="memory ${small ? 'small' : ''}">${c.photo && !small ? `<img src="${media(c.photo)}" alt="">` : ''}
      <h3>${esc(c.title)}</h3>${c.text && !small ? `<p>${esc(c.text)}</p>` : ''}</div>`;
  }

  function myView() {
    const r = S.round, m = S.me;
    if (!m.card) return `<section class="card center"><div class="huge">🍿</div><h2>${t('sitOut')}</h2></section>`;
    if (r.step === 'cards') {
      return `<section class="card"><h2>${t('yourMemory')}</h2>${memoryHtml(m.card)}
        <p class="muted">${t('secretHint')}</p>
        ${m.ready ? `<p class="muted center">${t('waitOthers')}</p>` : `<button class="btn big gold" data-act="ready">${t('gotItRead')}</button>`}</section>`;
    }
    if (r.step === 'describe') {
      const sp = r.order[r.speaker], mine = sp === m.id;
      return `<section class="card ${mine ? '' : 'center'}"><div class="q-head"><h2>${mine ? '🎤 ' + t('yourTurn') : t('turnOf', { name: esc(P(sp).avatar + ' ' + P(sp).name) })}</h2>${timer(r)}</div>
        ${mine ? `<p class="muted">${t('yourTurnHint')}</p>` : ''}${memoryHtml(m.card, !mine)}</section>`;
    }
    if (r.step === 'vote') {
      return `<section class="card"><div class="q-head"><h2>${t('whoOdd')}</h2>${timer(r)}</div>
        <div class="options">${r.order.filter(id => id !== m.id).map(id => {
          const p = P(id);
          return `<button class="opt ${m.vote === id ? 'on' : ''}" data-act="vote" data-v="${esc(id)}">${esc(p.avatar)} ${esc(p.name)}</button>`;
        }).join('')}</div>
        ${m.vote ? `<p class="muted center">${t('voteLocked')}</p>` : ''}${memoryHtml(m.card, true)}</section>`;
    }
    const odd = P(r.odd);
    let icon, msg;
    if (m.isOdd) { icon = r.caught ? '🕵️' : '😎'; msg = t(r.caught ? 'youOddCaught' : 'youOddEscaped'); }
    else if (m.vote === r.odd) { icon = '🎯'; msg = t('youCaught'); }
    else { icon = '🙈'; msg = t('youMissed', { name: esc(odd.name) }); }
    return `<section class="card center"><div class="huge">${icon}</div><h2>${msg}</h2>${gainHtml(m.gain)}
      ${memoryHtml(r.real)}${r.real.story ? `<div class="story">${esc(r.real.story)}</div>` : ''}</section>`;
  }

  // ---------------------------------------------------------- render
  function render() {
    if (!S) return;
    document.documentElement.lang = S.lang;
    const m = S.me;
    let html;
    if (!m || !m.joined || draft.editing) html = joinView();
    else if (S.phase !== 'game' || !S.round) html = header() + lobbyView();
    else html = header() + ({ wsi: wsiView, charades: chView, mystery: myView }[S.round.game])();
    if (html === lastHtml) return;
    const oldPad = document.getElementById('pad');
    app.innerHTML = html;
    lastHtml = html;
    const newPad = document.getElementById('pad');
    if (newPad) {
      if (oldPad && oldPad.dataset.key === newPad.dataset.key) newPad.replaceWith(oldPad);
      else setupPad(newPad);
    }
    tick();
  }

  // ---------------------------------------------------------- drawing pad
  function setupPad(cv) {
    const ctx = cv.getContext('2d');
    const size = () => {
      const r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
      cv.width = r.width * dpr; cv.height = r.height * dpr;
      ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    };
    requestAnimationFrame(size);
    let stroke = null, pending = [], last = null;
    const pt = e => {
      const r = cv.getBoundingClientRect();
      return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))];
    };
    const line = (a, b, color) => {
      ctx.strokeStyle = color; ctx.lineWidth = cv.width * 0.014;
      ctx.beginPath(); ctx.moveTo(a[0] * cv.width, a[1] * cv.height); ctx.lineTo(b[0] * cv.width, b[1] * cv.height); ctx.stroke();
    };
    const flush = () => {
      if (!stroke || !pending.length) return;
      act('draw', { seg: { id: stroke.id, c: stroke.c, p: pending.map(v => +v.toFixed(4)) } });
      pending = [];
    };
    const flusher = setInterval(() => { if (!document.body.contains(cv)) clearInterval(flusher); else flush(); }, 90);
    cv.addEventListener('pointerdown', e => {
      cv.setPointerCapture(e.pointerId);
      stroke = { id: Math.random().toString(36).slice(2, 10), c: penColor };
      last = pt(e); pending = [last[0], last[1], last[0], last[1]];
      line(last, last, penColor);
    });
    cv.addEventListener('pointermove', e => {
      if (!stroke) return;
      const p = pt(e);
      if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 0.004) return;
      line(last, p, stroke.c); last = p; pending.push(p[0], p[1]);
    });
    const end = () => { flush(); stroke = null; };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    cv.clearPad = () => ctx.clearRect(0, 0, cv.width, cv.height);
  }

  // ---------------------------------------------------------- events
  app.addEventListener('input', e => {
    if (e.target.id === 'name') draft.name = e.target.value;
  });
  app.addEventListener('keydown', e => {
    if (e.target.id === 'name' && e.key === 'Enter') doJoin();
  });
  app.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const a = b.dataset.act, v = b.dataset.v;
    if (navigator.vibrate) navigator.vibrate(15);
    if (a === 'avatar') { draft.avatar = v; lastHtml = ''; render(); }
    else if (a === 'join') doJoin();
    else if (a === 'edit') { draft.editing = true; draft.name = S.me.name; draft.avatar = S.me.avatar; lastHtml = ''; render(); }
    else if (a === 'vote') act('vote', { choice: v });
    else if (a === 'ready') act('ready');
    else if (a === 'chStart') act('chStart');
    else if (a === 'chMode') act('chMode', { mode: v });
    else if (a === 'got' || a === 'pass') act(a);
    else if (a === 'color') {
      penColor = v;
      document.querySelectorAll('.swatch').forEach(s => s.classList.toggle('on', s.dataset.v === v));
    } else if (a === 'clear') {
      const pad = document.getElementById('pad');
      if (pad && pad.clearPad) pad.clearPad();
      act('draw', { clear: true });
    }
  });

  async function doJoin() {
    if (draft.busy) return;
    const name = draft.name.trim();
    if (!name) { draft.error = 'needName'; lastHtml = ''; render(); return; }
    const avatar = draft.avatar || AVATARS[Math.floor(Math.random() * AVATARS.length)];
    draft.busy = true;
    const res = await act('join', { name, avatar });
    draft.busy = false;
    if (res.error) { draft.error = res.error; lastHtml = ''; render(); return; }
    localStorage.setItem('fd_name', name);
    localStorage.setItem('fd_avatar', avatar);
    draft.editing = false; draft.error = ''; lastHtml = '';
    render();
  }

  // a few snowflakes
  const snow = document.querySelector('.snow');
  for (let i = 0; i < 14; i++) {
    const f = document.createElement('i');
    f.textContent = '❄';
    f.style.left = Math.random() * 100 + '%';
    f.style.fontSize = 8 + Math.random() * 14 + 'px';
    f.style.animationDuration = 8 + Math.random() * 10 + 's';
    f.style.animationDelay = -Math.random() * 18 + 's';
    snow.appendChild(f);
  }

  connect();
})();
