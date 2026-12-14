// TV / laptop screen: lobby, the three games, scores and host controls.
(() => {
  const stage = document.getElementById('stage');
  const bar = document.getElementById('bar');
  const overlay = document.getElementById('overlay');
  const conn = document.getElementById('conn');
  const REMOTE = new URLSearchParams(location.search).has('remote');
  if (REMOTE) document.body.classList.add('remote');

  let S = null, offset = 0;
  const last = { stage: '', bar: '', overlay: '', step: '', audio: '', sec: -1 };
  const t = (k, v) => T(S ? S.lang : 'en', k, v);
  const P = id => (S.players.find(p => p.id === id) || { name: '?', avatar: '❔', team: 0 });
  const byName = n => S.players.find(p => norm(p.name) === norm(n));
  const media = f => '/media/' + encodeURIComponent(f);
  const GAME_ICON = { wsi: '💬', charades: '🎭', mystery: '🕵️' };

  // ---------------------------------------------------------- network
  function connect() {
    const es = new EventSource('/events?kind=tv');
    es.onmessage = e => {
      S = JSON.parse(e.data);
      offset = S.now - Date.now();
      conn.hidden = true;
      render();
    };
    es.addEventListener('draw', e => drawEvent(JSON.parse(e.data)));
    es.onerror = () => { conn.textContent = t('reconnecting'); conn.hidden = false; };
  }

  function host(action, extra = {}) {
    unlockAudio();
    return fetch('/api/host', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.assign({ action }, extra)),
    }).catch(() => {});
  }

  // ---------------------------------------------------------- sound
  let actx = null;
  function unlockAudio() {
    if (REMOTE) return;
    try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); actx.resume(); } catch (e) { /* no sound */ }
  }
  function beep(freq, dur = 0.12, when = 0, type = 'sine', vol = 0.15) {
    if (!actx || REMOTE) return;
    const o = actx.createOscillator(), g = actx.createGain(), t0 = actx.currentTime + when;
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g).connect(actx.destination); o.start(t0); o.stop(t0 + dur);
  }
  const chime = () => [784, 988, 1175, 1568].forEach((f, i) => beep(f, 0.35, i * 0.09, 'triangle'));
  const buzz = () => beep(180, 0.5, 0, 'sawtooth', 0.08);

  // ---------------------------------------------------------- timers
  function timer(r, cls = '') {
    return r.endsAt ? `<span class="timer ${cls}" data-ends="${r.endsAt}"></span>` : '';
  }
  function tick() {
    const now = Date.now() + offset;
    document.querySelectorAll('[data-ends]').forEach(el => {
      const left = Math.max(0, Math.ceil((+el.dataset.ends - now) / 1000));
      el.textContent = left;
      el.classList.toggle('low', left <= 5);
      if (left !== last.sec && left <= 5 && left > 0) beep(left === 1 ? 880 : 660, 0.08);
      if (left !== last.sec && left === 0) buzz();
      last.sec = left;
    });
  }
  setInterval(tick, 200);

  // ---------------------------------------------------------- pieces
  function personBadge(name) {
    const p = byName(name);
    return p ? esc(p.avatar) : '👤';
  }
  function gainsHtml(gains) {
    const ids = Object.keys(gains || {}).filter(id => gains[id] > 0);
    if (!ids.length) return '';
    return `<div class="gains">${ids.sort((a, b) => gains[b] - gains[a]).map(id => `<span>${esc(P(id).avatar)} ${esc(P(id).name)} +${gains[id]}</span>`).join('')}</div>`;
  }
  function qrSvg(url) {
    try {
      const qr = qrcode(0, 'M');
      qr.addData(url); qr.make();
      return qr.createSvgTag({ cellSize: 8, margin: 0, scalable: true });
    } catch (e) { return ''; }
  }

  // ---------------------------------------------------------- lobby
  function lobbyView() {
    const chip = p => `<span class="chip ${p.online ? '' : 'off'}">
        <button class="chip" style="padding:0;background:none" data-act="team" data-v="${p.id}">${esc(p.avatar)} ${esc(p.name)} <span class="sc">${p.score}</span></button>
        ${p.online ? '' : `<button class="x" data-act="remove" data-v="${p.id}" aria-label="remove">✕</button>`}</span>`;
    const tile = g => {
      const el = S.games[g];
      return `<button class="game" data-act="start" data-v="${g}" ${el.ok ? '' : 'disabled'}>
        <span class="gi">${GAME_ICON[g]}</span><b>${t('g_' + g)}</b><span>${t('gd_' + g)}</span>
        <small>${el.ok ? t('cardsN', { n: el.cards }) : t(el.why, { n: el.n })}</small></button>`;
    };
    const anyOk = ['wsi', 'charades', 'mystery'].some(g => S.games[g].ok);
    const grp = (act, opts, cur) => `<span class="grp">${opts.map(([v, label]) => `<button class="${v === cur ? 'on' : ''}" data-act="${act}" data-v="${v}">${label}</button>`).join('')}</span>`;
    return `<div class="lobby">
      <div class="join-panel">
        <h1 class="brand">🎄 Family Deck</h1>
        <p class="tag">${t('tagline')}</p>
        <div class="qr">${qrSvg(S.joinUrl)}</div>
        <p class="join-url">${t('joinAt')} <b>${esc(S.joinUrl.replace(/^https?:\/\//, '').replace(/\/$/, ''))}</b></p>
        <p class="add-url">${t('addAt')} ${esc(S.joinUrl.replace(/^https?:\/\//, ''))}add</p>
      </div>
      <div>
        <div class="teams">${[0, 1].map(tm => {
          const ps = S.players.filter(p => p.team === tm);
          return `<div class="team team${tm}"><h3>${t('team' + tm)}</h3><div class="chips">${ps.map(chip).join('') || `<span class="muted">${t('nobodyYet')}</span>`}</div></div>`;
        }).join('')}</div>
        ${S.players.length ? `<p class="hint">${t('switchTeam')}</p>` : ''}
        <div class="games">${['wsi', 'charades', 'mystery'].map(tile).join('')}
          <button class="game mix" data-act="start" data-v="mix" ${anyOk ? '' : 'disabled'}><span class="gi">🎲</span><b>${t('mix')}</b><span>${t('mixDesc')}</span><small>${t('cardsInDeck', { n: S.cardCount })}</small></button>
        </div>
        <div class="settings">
          <span class="lbl">${t('lang')}</span>${grp('lang', [['en', 'English'], ['es', 'Castellano']], S.lang)}
          <span class="lbl">${t('pace')}</span>${grp('pace', ['relaxed', 'normal', 'quick'].map(p => [p, t('pace_' + p)]), S.pace)}
          <button class="btn" data-act="shuffle">${t('shuffle')}</button>
          <button class="btn" data-act="resetScores">${t('resetScores')}</button>
          <a class="btn" href="/cards" target="_blank">${t('manageCards')}</a>
          ${REMOTE ? '' : `<span class="lbl">${t('remote')}: ${esc(S.joinUrl.replace(/^https?:\/\//, ''))}tv?remote</span>`}
        </div>
        ${S.examples ? `<p class="note">💡 ${t('examplesLeft', { n: S.examples })}</p>` : ''}
      </div>
    </div>`;
  }

  // ---------------------------------------------------------- Who Said It?
  function wsiView(r) {
    const c = r.card;
    const q = c.kind === 'quote' && c.text ? t('wsiQ') : t('wsiQ2');
    const clue = `${c.photo ? `<img class="photo" src="${media(c.photo)}" alt="">` : ''}
      ${c.text ? `<blockquote>“${esc(c.text)}”</blockquote>` : c.title ? `<h1>${esc(c.title)}</h1>` : ''}
      ${c.audio ? `<button class="btn gold" data-act="playAudio">🔊 ${t('playVoice')}</button><audio id="aud" src="${media(c.audio)}" preload="auto"></audio>` : ''}`;
    if (r.step === 'vote') {
      return `<div class="screen">
        <div class="top"><span class="pill">${t('round')} ${S.n}</span><h2>${q}</h2>${timer(r, 'big')}</div>
        <div class="clue">${clue}</div>
        <div class="opts">${r.options.map((o, i) => `<div class="opt"><span class="letter">${'ABCD'[i]}</span>${personBadge(o)} ${esc(o)}</div>`).join('')}</div>
        <div class="voted">${r.voted.map(id => `<span title="${esc(P(id).name)}">${esc(P(id).avatar)}</span>`).join('')}
          <span class="muted">${t('votedN', { n: r.voted.length })}</span></div>
      </div>`;
    }
    const present = byName(c.who);
    return `<div class="screen reveal">
      <span class="pill">${t('itWasLabel')}</span>
      <h1 class="who">${personBadge(c.who)} ${esc(c.who)}</h1>
      <div class="clue" style="flex:0">${c.text ? `<blockquote style="font-size:2.2rem">“${esc(c.text)}”</blockquote>` : c.title ? `<h1 style="font-size:2.2rem">${esc(c.title)}</h1>` : ''}</div>
      ${c.story ? `<div class="storybox"><h3>${t('theStory')}</h3><p>${esc(c.story)}</p></div>` : ''}
      <p class="prompt">${present ? t('tellUs', { who: esc(c.who) }) : t('tellUsAbsent')}</p>
      <div class="tally">${r.options.map(o => {
        const voters = Object.keys(r.votes).filter(id => r.votes[id] === o);
        return `<div class="trow ${norm(o) === norm(c.who) ? 'right' : ''}"><b>${esc(o)}</b> ${voters.map(id => esc(P(id).avatar)).join(' ')}</div>`;
      }).join('')}</div>
      ${gainsHtml(r.gains)}
    </div>`;
  }

  // ---------------------------------------------------------- Charades
  function chView(r) {
    const a = P(r.actor);
    if (r.step === 'ready') {
      return `<div class="screen ch team${r.team}">
        <span class="pill">${t('round')} ${S.n} · ${t('team' + r.team)}</span>
        <div class="huge">${esc(a.avatar)}</div>
        <h1>${t('chUp', { name: esc(a.name) })}</h1>
        <p class="mode">${t('mode_' + r.mode)}</p>
        <p class="sub">${t('chReadyHint')}</p>
      </div>`;
    }
    if (r.step === 'play') {
      return `<div class="screen ch team${r.team}">
        <div class="top"><span class="pill">${t('team' + r.team)} · ${esc(a.avatar)} ${esc(a.name)}</span>${timer(r, 'big')}<span class="pill" style="font-size:1.6rem">✅ ${r.turnScore}</span></div>
        ${r.mode === 'draw'
          ? `<p class="sub">${t('drawHint')}</p><canvas id="board" class="board" data-key="${esc(r.itemKey)}"></canvas>`
          : `<div class="huge pulse" style="margin-top:6vh">🎭</div><h1>${t('actItOut')}</h1>`}
      </div>`;
    }
    const done = r.done || [];
    return `<div class="screen ch team${r.team}">
      <h1 class="big-title">${t('turnOver')} ${t('teamGot', { team: t('team' + r.team), n: r.turnScore })}</h1>
      <div class="recap">${done.map(i => `<div class="ritem ${i.ok ? '' : 'miss'}">
          <b>${i.ok ? '✅' : '⏭'} ${i.kind === 'person' ? '🎭 ' : ''}${esc(i.title)}</b>
          ${i.story ? `<p>${esc(i.story)}</p>` : ''}</div>`).join('') || `<p>${t('noItems')}</p>`}</div>
      <div class="scoreline"><span class="team0">${t('team0')} ${S.teamScores[0]}</span><span class="team1">${t('team1')} ${S.teamScores[1]}</span></div>
      ${gainsHtml(r.gains)}
    </div>`;
  }

  // ---------------------------------------------------------- Mystery Memory
  function myView(r) {
    const person = (id, cls = '') => `<div class="spk ${cls}"><span class="a">${esc(P(id).avatar)}</span><b>${esc(P(id).name)}</b></div>`;
    if (r.step === 'cards') {
      return `<div class="screen">
        <span class="pill">${t('round')} ${S.n} · ${t('g_mystery')}</span>
        <div class="huge">📱🤫</div>
        <h1 class="big-title">${t('myCheck')}</h1><p class="sub">${t('myCheckSub')}</p>
        <div class="people">${r.order.map(id => person(id, r.ready.includes(id) ? 'on' : '')).join('')}</div>
        <p class="sub">${t('readyN', { n: r.ready.length, total: r.order.length })}</p>
      </div>`;
    }
    if (r.step === 'describe') {
      return `<div class="screen">
        <div class="top"><span class="pill">${t('lapN', { n: r.lap })}</span><h2>${t('myDescribe')}</h2>${timer(r, 'big')}</div>
        <div class="people" style="margin-top:4vh">${r.order.map((id, i) => person(id, i === r.speaker ? 'now' : i < r.speaker ? 'done' : '')).join('')}</div>
        <p class="sub" style="margin-top:4vh">${t('myDescribeHint')}</p>
      </div>`;
    }
    if (r.step === 'vote') {
      return `<div class="screen">
        <div class="top"><span class="pill">${t('g_mystery')}</span><h2>${t('whoOdd')}</h2>${timer(r, 'big')}</div>
        <div class="huge" style="margin-top:4vh">🕵️</div>
        <div class="people">${r.order.map(id => person(id, r.voted.includes(id) ? 'on' : '')).join('')}</div>
        <p class="sub">${t('votedN', { n: r.voted.length })}</p>
      </div>`;
    }
    const odd = P(r.odd);
    return `<div class="screen reveal">
      <span class="pill" style="font-size:1.4rem">${t(r.caught ? 'caught' : 'escaped')}</span>
      <h1 class="big-title">${esc(odd.avatar)} ${t('oddWas', { name: esc(odd.name) })}</h1>
      <div class="tally">${r.order.map(id => `<div class="trow ${id === r.odd ? 'right' : ''}">${esc(P(id).avatar)} <b>${esc(P(id).name)}</b> · ${(r.tally[id] || 0) === 1 ? t('votes1') : t('votesN', { n: r.tally[id] || 0 })}</div>`).join('')}</div>
      <div class="two">
        <div class="mem fake"><small>${t('theirMemory')}</small><h3>${esc(r.fake.title)}</h3>${r.fake.text ? `<p>${esc(r.fake.text)}</p>` : ''}</div>
        <div class="mem"><small>${t('everyoneElse')}</small><h3>${esc(r.real.title)}</h3>
          ${r.real.photo ? `<img src="${media(r.real.photo)}" alt="">` : ''}
          ${r.real.story ? `<p>${esc(r.real.story)}</p>` : r.real.text ? `<p>${esc(r.real.text)}</p>` : ''}</div>
      </div>
      ${gainsHtml(r.gains)}
    </div>`;
  }

  // ---------------------------------------------------------- bar + overlay
  function nextLabel(r) {
    const map = {
      'wsi:vote': 'n_reveal', 'wsi:reveal': 'n_next',
      'charades:ready': 'n_start', 'charades:play': 'n_endTurn', 'charades:recap': 'n_nextTeam',
      'mystery:cards': 'n_allRead', 'mystery:describe': 'n_nextSpeaker', 'mystery:vote': 'n_reveal', 'mystery:reveal': 'n_next',
    };
    return t(map[r.game + ':' + r.step] || 'n_next');
  }

  function barView() {
    const r = S.round;
    const left = r
      ? `<span class="pill">${GAME_ICON[r.game]} ${t('g_' + r.game)}</span>${S.mix ? `<span class="pill">🎲 ${t('mixOn')}</span>` : ''}`
      : `<span class="pill">${t('cardsInDeck', { n: S.cardCount })}</span>`;
    let mid = '';
    if (r) {
      if (r.game === 'wsi' && r.step === 'vote') mid += `<button class="btn" data-act="skip">${t('skip')}</button>`;
      if (r.game === 'mystery' && r.step === 'vote') mid += `<button class="btn" data-act="lap">${t('lap')}</button>`;
      if (r.game === 'charades' && r.step !== 'recap') {
        mid += ['act', 'draw'].map(m => `<button class="btn ${r.mode === m ? 'gold' : ''}" data-act="mode" data-v="${m}">${t('mode_' + m)}</button>`).join('');
      }
      mid += `<button class="btn gold" data-act="next">${nextLabel(r)} <kbd>␣</kbd></button>`;
    }
    return `${left}<span class="spacer"></span>${mid}
      <button class="btn" data-act="scores">🏆 ${t('scores')}</button>
      ${r ? `<button class="btn" data-act="menu">🏠 ${t('menu')}</button>` : ''}`;
  }

  function overlayView() {
    let html = '';
    if (S.showScores) {
      const ranked = [...S.players].sort((a, b) => b.score - a.score);
      const medal = i => ['🥇', '🥈', '🥉'][i] || i + 1;
      html += `<div class="overlay" data-act="scores"><div class="scorecard">
        <h1>🏆 ${t('scores')}</h1>
        ${ranked.map((p, i) => `<div class="srow"><span class="rank">${medal(i)}</span><span>${esc(p.avatar)}</span><span class="nm">${esc(p.name)}</span><b>${p.score}</b></div>`).join('')}
        <div class="scoreline"><span class="team0" style="background:var(--team)">${t('team0')} ${S.teamScores[0]}</span><span class="team1" style="background:var(--team)">${t('team1')} ${S.teamScores[1]}</span></div>
      </div></div>`;
    }
    if (S.notice && Date.now() + offset - S.notice.at < 6000) {
      html += `<div class="toast">${t(S.notice.key, { n: S.notice.n })}</div>`;
      setTimeout(render, 6100);
    }
    return html;
  }

  // ---------------------------------------------------------- drawing board
  function boardCtx() {
    const cv = document.getElementById('board');
    if (!cv) return null;
    const r = cv.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    if (cv.width !== Math.round(r.width * dpr)) {
      cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    }
    const ctx = cv.getContext('2d');
    ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.lineWidth = cv.width * 0.014;
    return { cv, ctx };
  }
  function drawPoints(b, color, pts, from) {
    const { cv, ctx } = b;
    ctx.strokeStyle = color;
    ctx.beginPath();
    let px = from ? from[0] : pts[0], py = from ? from[1] : pts[1];
    ctx.moveTo(px * cv.width, py * cv.height);
    for (let i = 0; i < pts.length; i += 2) ctx.lineTo(pts[i] * cv.width, pts[i + 1] * cv.height);
    ctx.stroke();
  }
  function redrawBoard() {
    const b = boardCtx();
    if (!b || !S.round || !S.round.strokes) return;
    b.ctx.clearRect(0, 0, b.cv.width, b.cv.height);
    S.round.strokes.forEach(s => s.p.length && drawPoints(b, s.c, s.p));
  }
  function drawEvent(d) {
    const r = S && S.round;
    if (!r || r.game !== 'charades' || !r.strokes) return;
    const b = boardCtx();
    if (d.clear) { r.strokes = []; if (b) b.ctx.clearRect(0, 0, b.cv.width, b.cv.height); return; }
    let s = r.strokes.find(x => x.id === d.id), from = null;
    if (s) { from = s.p.slice(-2); s.p.push(...d.p); }
    else r.strokes.push({ id: d.id, c: d.c, p: d.p.slice() });
    if (b && d.p.length) drawPoints(b, d.c, d.p, from);
  }
  window.addEventListener('resize', () => { const cv = document.getElementById('board'); if (cv) { cv.width = 0; redrawBoard(); } });

  // ---------------------------------------------------------- render
  function render() {
    if (!S) return;
    document.documentElement.lang = S.lang;
    const r = S.round;
    const html = !r ? lobbyView() : ({ wsi: wsiView, charades: chView, mystery: myView }[r.game])(r);
    if (html !== last.stage) {
      const oldBoard = document.getElementById('board');
      stage.innerHTML = html;
      last.stage = html;
      const nb = document.getElementById('board');
      if (nb && oldBoard && oldBoard.dataset.key === nb.dataset.key) nb.replaceWith(oldBoard);
      requestAnimationFrame(redrawBoard);
    }
    const b = barView();
    if (b !== last.bar) { bar.innerHTML = b; last.bar = b; }
    const o = overlayView();
    if (o !== last.overlay) { overlay.innerHTML = o; last.overlay = o; }

    const step = r ? `${S.n}:${r.game}:${r.step}` : 'lobby';
    if (step !== last.step) {
      if (r && /reveal|recap/.test(r.step)) chime();
      last.step = step;
    }
    const aud = document.getElementById('aud');
    const audKey = r && r.game === 'wsi' && r.step === 'vote' && r.card.audio ? S.n + r.card.audio : '';
    if (aud && audKey && audKey !== last.audio && !REMOTE) { last.audio = audKey; aud.play().catch(() => {}); }
    tick();
  }

  // ---------------------------------------------------------- input
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const a = b.dataset.act, v = b.dataset.v;
    if (a === 'start') host('start', { game: v });
    else if (a === 'lang') host('lang', { lang: v });
    else if (a === 'pace') host('pace', { pace: v });
    else if (a === 'team' || a === 'remove') host(a, { pid: v });
    else if (a === 'mode') host('mode', { mode: v });
    else if (a === 'resetScores') { if (confirm(t('resetConfirm'))) host('resetScores'); }
    else if (a === 'playAudio') { const au = document.getElementById('aud'); if (au) { au.currentTime = 0; au.play().catch(() => {}); } }
    else host(a);
  });
  document.addEventListener('keydown', e => {
    if (!S || e.target.matches('input, textarea')) return;
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') { e.preventDefault(); if (S.round) host('next'); }
    else if (e.key === 'Escape') host(S.showScores ? 'scores' : 'menu');
    else if (e.key.toLowerCase() === 's') host('scores');
    else if (e.key.toLowerCase() === 'p') { const au = document.getElementById('aud'); if (au) au.play().catch(() => {}); }
  });
  document.addEventListener('pointerdown', unlockAudio, { once: true });

  const snow = document.querySelector('.snow');
  for (let i = 0; i < 26; i++) {
    const f = document.createElement('i');
    f.textContent = '❄';
    f.style.left = Math.random() * 100 + '%';
    f.style.fontSize = 10 + Math.random() * 18 + 'px';
    f.style.animationDuration = 10 + Math.random() * 14 + 's';
    f.style.animationDelay = -Math.random() * 24 + 's';
    snow.appendChild(f);
  }

  connect();
})();
