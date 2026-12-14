// English and Castellano text for the TV and the phones.
// {name}-style placeholders are filled in by T().
window.I18N = {
  en: {
    tagline: 'Three games, one deck of family stories',
    team0: 'Team Reindeer 🦌', team1: 'Team Snowman ⛄',
    pts: 'pts', round: 'Round', scores: 'Scores', close: 'Close', menu: 'Menu',
    reconnecting: 'Reconnecting…',

    // phone: join + lobby
    yourName: 'What’s your name?', namePh: 'e.g. Grandma Carmen',
    pickAvatar: 'Pick your festive face', join: 'Join the game',
    addCardLink: '➕ Add a family card instead',
    needName: 'Type your name first.',
    nameTaken: 'Someone is already playing with that name. Add an initial?',
    offline: 'Can’t reach the game. Are you on the home Wi-Fi?',
    hi: 'Hi {name}!', lookAtTv: 'Look at the TV. The next game starts soon.',
    addCard: '➕ Add a card', changeName: '✏️ Change name',
    sitOut: 'You joined mid-round. You’re in from the next one!',
    waitOthers: 'Waiting for the others…',

    // game names
    g_wsi: 'Who Said It?', gd_wsi: 'A quote or story appears. Guess who it’s about.',
    g_charades: 'Family Charades', gd_charades: 'Teams act out or draw family moments.',
    g_mystery: 'Mystery Memory', gd_mystery: 'One player has a different memory. Find them!',
    mix: 'Mix it up', mixDesc: 'Random rounds, back to back',
    mixOn: 'Mix mode',
    cardsN: '{n} cards ready',
    needPlayers: 'Needs {n}+ players on phones',
    needCards: 'Needs {n}+ cards',
    needPeople: 'Needs cards about 2+ people',
    nothingPlayable: 'Nothing is playable yet. Add players and cards!',
    badRequest: 'Something went wrong. Try again.',

    // lobby (TV)
    joinAt: 'Scan or go to', addAt: 'Add family cards at',
    nobodyYet: 'Nobody yet: scan the code!',
    switchTeam: 'Tap a name to switch team',
    lang: 'Language', pace: 'Pace',
    pace_relaxed: '🐢 Relaxed', pace_normal: '🦌 Normal', pace_quick: '⚡ Quick',
    shuffle: '🔀 Shuffle teams', resetScores: '♻️ Reset scores',
    manageCards: '🗂️ Manage cards', remote: '📱 Remote',
    resetConfirm: 'Reset everyone’s score to 0?',
    examplesLeft: '{n} example cards are still in the deck. Replace them with yours in Manage cards.',
    cardsInDeck: '{n} cards in the deck',

    // host bar
    n_reveal: 'Reveal now', n_next: 'Next round', n_start: 'Start timer', n_endTurn: 'End turn',
    n_nextTeam: 'Next team', n_allRead: 'Everyone’s read it', n_nextSpeaker: 'Next speaker',
    skip: '⏭ Skip card', lap: '🔁 One more lap',

    // Who Said It?
    wsiQ: 'Who said it?', wsiQ2: 'Who is this about?',
    playVoice: 'Play voice note', votedN: '{n} voted',
    aboutYou: 'This one is about you!', aboutYouSub: 'Keep a straight face 🤫 You can’t vote this time.',
    voteLocked: 'Vote locked ✓ You can change it until time runs out.',
    itWasLabel: 'It was…', theStory: 'The story', tellUs: 'Over to {who}: tell us the story!',
    tellUsAbsent: 'Who remembers this one? Tell us the story!',
    gotIt: 'You got it!', itWas: 'Nope! It was {who}.', noVote: 'Too slow! It was {who}.',
    yourStory: 'Your turn: tell everyone the story!',
    fooled: 'You fooled {n}!',

    // Charades
    youreUp: 'You’re up!', hideScreen: 'Don’t show your screen. Pick how you’ll play:',
    mode_act: '🎭 Act it out', mode_draw: '✏️ Draw it',
    startTurn: '▶ Start', pass: 'Pass', gotIt2: 'Got it!',
    imitate: 'Imitate this person', kind_quote: 'A family saying', kind_story: 'A family story', kind_tradition: 'A tradition or recipe', kind_person: 'Imitate this person',
    chUp: '{name} is up!', chReadyHint: 'Teammates guess out loud. No words, no sounds!',
    chMate: '{name} is up for your team!', chMateHint: 'Get ready to shout your guesses.',
    chOpp: '{name} is up for the other team.', chOppHint: 'Watch, but no shouting answers!',
    shout: 'Shout your guesses!', quiet: 'Other team’s turn: keep quiet 🤐',
    actItOut: 'Guess what they’re acting!', drawHint: 'Guess the drawing!',
    clear: '🧽 Clear',
    turnOver: 'Time’s up!', teamGot: '{team} got {n}', guessed: 'Guessed', missed: 'Missed',
    noItems: 'No items this turn.',

    // Mystery Memory
    myCheck: 'Check your phones', myCheckSub: 'Read your memory in secret. One of you has a different one…',
    yourMemory: 'Your memory', secretHint: 'Don’t show anyone. One player has a different memory. It might be you!',
    gotItRead: 'Got it', readyN: '{n} of {total} ready',
    myDescribe: 'Describe your memory in one sentence', myDescribeHint: 'Don’t make it too obvious, or the odd one out will blend in!',
    yourTurn: 'Your turn!', yourTurnHint: 'Say one sentence about your memory. Not too obvious!',
    turnOf: '{name} is talking', whoOdd: 'Who has a different memory?',
    caught: 'Caught! 🕵️', escaped: 'Got away! 😎',
    oddWas: '{name} had the different memory',
    theirMemory: 'Their memory', everyoneElse: 'Everyone else’s memory',
    youCaught: 'You found the odd one out!', youMissed: 'Not them! It was {name}.',
    youOddCaught: 'They caught you!', youOddEscaped: 'You blended in! Nobody caught you.',
    votesN: '{n} votes', votes1: '1 vote', lapN: 'Lap {n}',

    // scores
    leader: 'Leader',
  },

  es: {
    tagline: 'Tres juegos, una baraja de historias de familia',
    team0: 'Equipo Reno 🦌', team1: 'Equipo Muñeco ⛄',
    pts: 'ptos', round: 'Ronda', scores: 'Puntos', close: 'Cerrar', menu: 'Menú',
    reconnecting: 'Reconectando…',

    yourName: '¿Cómo te llamas?', namePh: 'p. ej. Abuela Carmen',
    pickAvatar: 'Elige tu cara navideña', join: 'Entrar al juego',
    addCardLink: '➕ Mejor añado una tarjeta',
    needName: 'Primero escribe tu nombre.',
    nameTaken: 'Ya hay alguien jugando con ese nombre. ¿Añades una inicial?',
    offline: 'No llego al juego. ¿Estás en el Wi-Fi de casa?',
    hi: '¡Hola, {name}!', lookAtTv: 'Mira la tele. El próximo juego empieza enseguida.',
    addCard: '➕ Añadir tarjeta', changeName: '✏️ Cambiar nombre',
    sitOut: 'Has entrado a mitad de ronda. ¡Juegas en la siguiente!',
    waitOthers: 'Esperando al resto…',

    g_wsi: '¿Quién lo dijo?', gd_wsi: 'Sale una frase o una historia. Adivina de quién es.',
    g_charades: 'Mímica familiar', gd_charades: 'Por equipos, representa o dibuja momentos de familia.',
    g_mystery: 'Recuerdo misterioso', gd_mystery: 'Alguien tiene un recuerdo distinto. ¡Descúbrelo!',
    mix: 'Mezcla', mixDesc: 'Rondas al azar, una tras otra',
    mixOn: 'Modo mezcla',
    cardsN: '{n} tarjetas listas',
    needPlayers: 'Hacen falta {n}+ jugadores con móvil',
    needCards: 'Hacen falta {n}+ tarjetas',
    needPeople: 'Hacen falta tarjetas de 2+ personas',
    nothingPlayable: 'Todavía no se puede jugar nada. ¡Añadid jugadores y tarjetas!',
    badRequest: 'Algo ha fallado. Prueba otra vez.',

    joinAt: 'Escanea o entra en', addAt: 'Añade tarjetas en',
    nobodyYet: 'Nadie todavía: ¡escanead el código!',
    switchTeam: 'Toca un nombre para cambiar de equipo',
    lang: 'Idioma', pace: 'Ritmo',
    pace_relaxed: '🐢 Tranquilo', pace_normal: '🦌 Normal', pace_quick: '⚡ Rápido',
    shuffle: '🔀 Mezclar equipos', resetScores: '♻️ Poner a cero',
    manageCards: '🗂️ Gestionar tarjetas', remote: '📱 Mando',
    resetConfirm: '¿Poner todos los puntos a 0?',
    examplesLeft: 'Quedan {n} tarjetas de ejemplo. Cámbialas por las vuestras en Gestionar tarjetas.',
    cardsInDeck: '{n} tarjetas en la baraja',

    n_reveal: 'Revelar ya', n_next: 'Siguiente ronda', n_start: 'Empezar', n_endTurn: 'Terminar turno',
    n_nextTeam: 'Siguiente equipo', n_allRead: 'Ya lo han leído', n_nextSpeaker: 'Siguiente',
    skip: '⏭ Saltar tarjeta', lap: '🔁 Otra vuelta',

    wsiQ: '¿Quién lo dijo?', wsiQ2: '¿De quién va esto?',
    playVoice: 'Escuchar nota de voz', votedN: '{n} han votado',
    aboutYou: '¡Esta va de ti!', aboutYouSub: 'Pon cara de póquer 🤫 Esta vez no votas.',
    voteLocked: 'Voto guardado ✓ Puedes cambiarlo hasta que acabe el tiempo.',
    itWasLabel: 'Era…', theStory: 'La historia', tellUs: '{who}, ¡cuéntanos la historia!',
    tellUsAbsent: '¿Quién se acuerda? ¡Contad la historia!',
    gotIt: '¡Acertaste!', itWas: '¡No! Era {who}.', noVote: '¡Demasiado lento! Era {who}.',
    yourStory: 'Te toca: ¡cuenta la historia!',
    fooled: '¡Has despistado a {n}!',

    youreUp: '¡Te toca!', hideScreen: 'No enseñes la pantalla. Elige cómo vas a jugar:',
    mode_act: '🎭 Represéntalo', mode_draw: '✏️ Dibújalo',
    startTurn: '▶ Empezar', pass: 'Pasar', gotIt2: '¡Acertado!',
    imitate: 'Imita a esta persona', kind_quote: 'Una frase de la familia', kind_story: 'Una historia de familia', kind_tradition: 'Una tradición o receta', kind_person: 'Imita a esta persona',
    chUp: '¡Le toca a {name}!', chReadyHint: 'Su equipo adivina en voz alta. ¡Sin palabras ni sonidos!',
    chMate: '¡Le toca a {name} en tu equipo!', chMateHint: 'Prepárate para gritar respuestas.',
    chOpp: 'Le toca a {name}, del otro equipo.', chOppHint: 'Mira, ¡pero sin soplar respuestas!',
    shout: '¡Grita tus respuestas!', quiet: 'Turno del otro equipo: silencio 🤐',
    actItOut: '¡Adivina qué está representando!', drawHint: '¡Adivina el dibujo!',
    clear: '🧽 Borrar',
    turnOver: '¡Se acabó el tiempo!', teamGot: '{team}: {n}', guessed: 'Acertadas', missed: 'Falladas',
    noItems: 'Nada en este turno.',

    myCheck: 'Mirad el móvil', myCheckSub: 'Leed vuestro recuerdo en secreto. Alguien tiene uno distinto…',
    yourMemory: 'Tu recuerdo', secretHint: 'No se lo enseñes a nadie. Alguien tiene un recuerdo distinto. ¡Puedes ser tú!',
    gotItRead: 'Leído', readyN: '{n} de {total} listos',
    myDescribe: 'Describe tu recuerdo en una frase', myDescribeHint: 'No seas demasiado obvio, ¡o quien tenga el distinto pasará desapercibido!',
    yourTurn: '¡Te toca!', yourTurnHint: 'Di una frase sobre tu recuerdo. ¡Sin ser demasiado obvio!',
    turnOf: 'Habla {name}', whoOdd: '¿Quién tiene un recuerdo distinto?',
    caught: '¡Pillado! 🕵️', escaped: '¡Se ha escapado! 😎',
    oddWas: '{name} tenía el recuerdo distinto',
    theirMemory: 'Su recuerdo', everyoneElse: 'El recuerdo del resto',
    youCaught: '¡Has encontrado a quien tenía el distinto!', youMissed: '¡No era! Era {name}.',
    youOddCaught: '¡Te han pillado!', youOddEscaped: '¡Has pasado desapercibido! Nadie te ha pillado.',
    votesN: '{n} votos', votes1: '1 voto', lapN: 'Vuelta {n}',

    leader: 'Líder',
  },
};

window.T = function (lang, key, vars) {
  const dict = window.I18N[lang] || window.I18N.en;
  let s = dict[key] ?? window.I18N.en[key] ?? key;
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] ?? m));
  return s;
};

window.esc = function (s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
};

window.norm = s => String(s || '').trim().toLowerCase();
