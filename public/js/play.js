// Manette (téléphone) : rejoindre une salle, puis afficher ce que le jeu demande.
const socket = io();
const main = document.getElementById('main');
const topBar = document.getElementById('top');
const STORE = 'partyhub.session';

let session = load();
let state = null;
let screenKey = null;
let autoSubmit = null; // envoi automatique juste avant la fin du temps
let account = null; // compte Google connecté (ou null = invité)

function load() {
  try { return JSON.parse(localStorage.getItem(STORE)) || null; } catch { return null; }
}
function save(s) {
  session = s;
  try { s ? localStorage.setItem(STORE, JSON.stringify(s)) : localStorage.removeItem(STORE); } catch { /* navigation privée */ }
}

const urlCode = new URLSearchParams(location.search).get('code')?.toUpperCase() || '';
if (urlCode && session && session.code !== urlCode) save({ name: session.name }); // nouveau code : nouvelle salle

// ---------------------------------------------------------------- Compte Google
function onAccount(user) {
  account = user;
  if (screenKey === 'join') showJoin(); // met à jour la carte "compte"
}
if (window.PartyAuth) PartyAuth.onChange(onAccount);
else window.addEventListener('partyauth-ready', () => PartyAuth.onChange(onAccount), { once: true });

const idToken = () => (window.PartyAuth ? PartyAuth.getIdToken().catch(() => null) : Promise.resolve(null));

// ---------------------------------------------------------------- Connexion
socket.on('connect', async () => {
  if (session?.code && session?.token) {
    socket.emit('player:join', { code: session.code, token: session.token, idToken: await idToken() }, (res) => {
      if (!res?.ok) {
        save({ name: session.name });
        showJoin();
      }
    });
  } else {
    showJoin();
  }
});
socket.on('disconnect', () => toast('Connexion perdue… reconnexion', 3000));
socket.on('player:state', (s) => { state = s; render(); });
socket.on('player:kicked', () => { save({ name: session?.name }); state = null; showJoin(); toast('Vous avez été retiré de la salle'); });
socket.on('room:closed', () => { save({ name: session?.name }); state = null; showJoin(); toast('La salle a été fermée'); });

async function keepAwake() {
  try { await navigator.wakeLock?.request('screen'); } catch { /* pas grave */ }
}
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && keepAwake());

// ---------------------------------------------------------------- Rejoindre
function accountCard() {
  if (!window.PartyAuth) return null; // Firebase indisponible (hors ligne) : mode invité uniquement
  if (!account) {
    return [
      h('button', { class: 'btn block btn-google', type: 'button', onclick: () => PartyAuth.signIn().catch((e) => toast(e.message, 5000)) },
        googleLogo(), h('span', null, 'Se connecter avec Google')),
      h('div', { class: 'divider' }, 'ou jouez en invité'),
    ];
  }
  return [
    h('div', { class: 'panel account' },
      avatarEl({ photo: account.photo, avatar: 'user', color: 'var(--accent)' }),
      h('div', { class: 'info' }, h('b', null, account.name), h('small', null, 'Compte Google connecté')),
      h('button', { class: 'link-btn', type: 'button', title: 'Se déconnecter', onclick: () => PartyAuth.signOut() }, icon('logout'))),
  ];
}

function showJoin() {
  const typed = {
    code: document.getElementById('code')?.value,
    name: document.getElementById('name')?.value,
  };
  screenKey = 'join';
  topBar.classList.add('hidden');
  const defaultName = typed.name || session?.name || (account ? account.name.split(' ')[0] : '');
  const code = h('input', { class: 'field', id: 'code', maxLength: 4, autocomplete: 'off', autocapitalize: 'characters', placeholder: 'ABCD', value: typed.code || urlCode || session?.code || '', style: { textTransform: 'uppercase', letterSpacing: '0.3em', fontFamily: 'var(--font-title)', fontSize: '2rem', textAlign: 'center' } });
  const name = h('input', { class: 'field', id: 'name', maxLength: 14, autocomplete: 'nickname', placeholder: 'Votre pseudo', value: defaultName });
  const btn = h('button', { class: 'btn block', type: 'submit' }, 'Rejoindre la partie');

  const form = h('form', {
    onsubmit: async (e) => {
      e.preventDefault();
      const c = code.value.trim().toUpperCase();
      const n = name.value.trim();
      if (c.length !== 4) return toast('Le code fait 4 lettres');
      if (!n) return toast('Choisissez un pseudo');
      btn.disabled = true;
      socket.emit('player:join', { code: c, name: n, idToken: await idToken() }, (res) => {
        btn.disabled = false;
        if (!res?.ok) return toast(res?.error || 'Impossible de rejoindre');
        save({ code: res.code, token: res.token, name: n });
        keepAwake();
      });
    },
  },
  h('label', { class: 'lbl', for: 'code' }, 'Code de la salle'), code,
  h('label', { class: 'lbl', for: 'name' }, 'Pseudo'), name,
  h('div', { style: { height: '20px' } }), btn);

  setChildren(main,
    h('div', { class: 'center', style: { flex: 'none', paddingTop: '4vh' } },
      icon('sparkles', 'icon-hero'),
      h('h1', null, 'Party', h('span', { style: { color: 'var(--accent)' } }, 'Hub')),
      h('p', { class: 'muted' }, 'Entrez le code affiché sur l\'écran principal.')),
    accountCard(),
    form,
    h('p', { class: 'muted', style: { textAlign: 'center', marginTop: 'auto', fontSize: '0.9rem' } },
      'Vous êtes l\'écran principal ? ', h('a', { href: '/host', style: { color: 'var(--accent)' } }, 'Créer une salle')),
  );
  if (!document.activeElement || document.activeElement === document.body) (code.value ? name : code).focus();
}

// ---------------------------------------------------------------- Affichage
function renderTop() {
  topBar.classList.remove('hidden');
  const me = state.me;
  const timer = state.view?.timeLeft ? timerEl(state.view.timeLeft) : null;
  setChildren(topBar,
    h('div', { class: 'who' }, avatarEl(me), h('span', null, me.name), me.vip && h('span', { class: 'crown', title: 'VIP' }, icon('crown')), me.spectator && h('span', { class: 'spect-badge' }, icon('eye'), 'Spectateur')),
    timer,
    h('button', { class: 'btn small secondary', onclick: () => confirm('Quitter la salle ?') && (socket.emit('player:leave'), save({ name: me.name }), state = null, showJoin()) }, 'Quitter'),
  );
}

function render() {
  if (!state) return;
  let key;
  if (state.phase === 'lobby') key = `lobby|${state.me.vip}|${state.playerCount}|${JSON.stringify(state.me)}`;
  else if (state.phase === 'results') key = `results|${state.me.vip}|${JSON.stringify(state.result)}`;
  else key = `play|${state.view?.askId || viewKey(state.view)}`;
  if (key === screenKey) return;
  screenKey = key;

  clearTimeout(autoSubmit);
  renderTop();
  if (state.phase === 'lobby') renderLobby();
  else if (state.phase === 'results') renderResults();
  else setChildren(main, ...renderView(state.view || { type: 'wait' }));
  window.scrollTo(0, 0);
}

function renderLobby() {
  const me = state.me;
  const games = state.games || [];
  setChildren(main,
    h('div', { class: 'center', style: { flex: 'none', padding: '4vh 0 2vh' } },
      h('div', { style: { fontSize: '3.5rem' } }, avatarEl(me)),
      h('h1', null, 'C\'est bon !'),
      h('p', { class: 'muted' }, `Vous êtes dans la salle ${state.code} · ${state.playerCount} joueur${state.playerCount > 1 ? 's' : ''}`)),
    me.vip
      ? [
        h('p', { class: 'p-title', style: { textAlign: 'center', display: 'flex', gap: '8px', justifyContent: 'center', alignItems: 'center' } }, icon('crown'), 'Vous êtes le VIP : choisissez un jeu'),
        h('div', { class: 'game-list' },
          games.map((g) => h('button', {
            class: 'game-btn',
            style: { '--c': g.color },
            disabled: state.playerCount < g.minPlayers || state.playerCount > g.maxPlayers,
            onclick: () => socket.emit('player:start', { gameId: g.id }, (res) => !res?.ok && toast(res?.error || 'Impossible de lancer')),
          },
          h('span', { class: 'gicon' }, icon(g.icon)),
          h('span', null, h('b', null, g.name), h('small', null, state.playerCount < g.minPlayers ? `Il faut ${g.minPlayers} joueurs` : g.description))))),
      ]
      : h('p', { class: 'muted', style: { textAlign: 'center' } }, 'Regardez l\'écran principal : le jeu va bientôt commencer !'),
  );
}

function renderResults() {
  const r = state.result;
  setChildren(main,
    h('div', { class: 'center' },
      icon(r?.rank === 1 ? 'trophy' : r?.rank <= 3 ? 'medal' : 'thumbsUp', 'icon-hero'),
      h('h1', null, r ? `${r.rank}${r.rank === 1 ? 'er' : 'e'}` : 'Fin !'),
      r && h('p', { class: 'p-prompt' }, `${r.score} points`),
      !r && h('p', { class: 'p-prompt' }, 'À vous de jouer à la prochaine partie !'),
      state.me.vip
        ? h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px', width: '100%', marginTop: '20px' } },
          iconBtn('replay', 'Rejouer', { class: 'btn block', onclick: () => socket.emit('player:start', { gameId: state.game?.id }, (res) => !res?.ok && toast(res?.error || 'Impossible')) }),
          iconBtn('home', 'Choisir un autre jeu', { class: 'btn block secondary', onclick: () => socket.emit('player:lobby') }))
        : h('p', { class: 'muted' }, 'Regardez l\'écran principal !')),
  );
}

function answer(value) {
  clearTimeout(autoSubmit);
  socket.emit('player:answer', { askId: state.view.askId, value });
}

// Si le temps s'écoule, on envoie quand même ce qui a été écrit / dessiné.
function scheduleAutoSubmit(getValue) {
  const left = state.view?.timeLeft;
  if (!left) return;
  autoSubmit = setTimeout(() => {
    const v = getValue();
    if (v !== undefined) answer(v);
  }, Math.max(0, left - 800));
}

// Encart mis en avant (indice secret, rôle…) : { note, noteTitle, noteIcon, noteTone: 'secret' | 'danger' }
function noteBox(v) {
  if (!v.note) return null;
  return h('div', { class: `note ${v.noteTone || 'secret'}` },
    icon(v.noteIcon || 'sparkles'),
    h('div', null, v.noteTitle && h('b', null, v.noteTitle), h('span', null, v.note)));
}

function header(v) {
  return [
    v.title && h('div', { class: 'p-title' }, v.title),
    v.text && h('div', { class: 'p-prompt' }, v.text),
    noteBox(v),
    v.hint && h('p', { class: 'muted', style: { margin: 0 } }, v.hint),
  ];
}

function renderView(v) {
  switch (v.type) {
    case 'text': {
      const max = v.maxLength || 80;
      const input = v.multiline
        ? h('textarea', { class: 'field', maxLength: max, placeholder: v.placeholder || '' })
        : h('input', { class: 'field', maxLength: max, placeholder: v.placeholder || '', autocomplete: 'off', enterKeyHint: 'send' });
      const counter = h('div', { class: 'counter' }, `0 / ${max}`);
      input.addEventListener('input', () => { counter.textContent = `${input.value.length} / ${max}`; });
      setTimeout(() => input.focus(), 50);
      scheduleAutoSubmit(() => input.value.trim() || undefined);
      return [
        ...header(v),
        h('form', { onsubmit: (e) => { e.preventDefault(); if (input.value.trim()) answer(input.value); else toast('Écrivez quelque chose !'); }, style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
          input, counter, h('button', { class: 'btn block', type: 'submit' }, 'Envoyer')),
      ];
    }

    case 'choice': {
      const hasImages = (v.options || []).some((o) => o.image || o.meme);
      return [
        ...header(v),
        h('div', { class: `options ${hasImages ? 'images' : ''}` },
          (v.options || []).map((o) =>
            h('button', { class: 'option', onclick: (e) => { e.currentTarget.classList.add('selected'); answer(o.value); } },
              o.meme ? memeEl(o.meme, 'small') : o.image && h('img', { src: o.image, alt: '' }),
              o.label && h('span', null, o.label)))),
      ];
    }

    case 'number': {
      const input = h('input', { class: 'field', type: 'number', inputMode: 'numeric', min: v.min, max: v.max, placeholder: v.min !== undefined && v.max !== undefined ? `Entre ${v.min} et ${v.max}` : '' });
      setTimeout(() => input.focus(), 50);
      return [
        ...header(v),
        h('form', { onsubmit: (e) => { e.preventDefault(); if (input.value !== '') answer(Number(input.value)); }, style: { display: 'flex', flexDirection: 'column', gap: '12px' } },
          h('div', { style: { display: 'flex', gap: '10px', alignItems: 'center' } }, input, v.unit && h('b', null, v.unit)),
          h('button', { class: 'btn block', type: 'submit' }, 'Envoyer')),
      ];
    }

    case 'draw': {
      const pad = createDrawPad();
      const caption = v.withText ? h('input', { class: 'field', maxLength: v.textMaxLength || 60, placeholder: v.textPlaceholder || 'Un titre ?' }) : null;
      const value = () => ({ image: pad.toDataURL(), text: caption?.value || '' });
      scheduleAutoSubmit(() => (pad.isEmpty() ? undefined : value()));
      return [
        ...header(v),
        pad.el,
        caption,
        h('button', { class: 'btn block', onclick: () => (pad.isEmpty() ? toast('Dessinez quelque chose !') : answer(value())) }, 'Envoyer le dessin'),
      ];
    }

    case 'photo': {
      // Photo avec l'appareil du téléphone (caméra avant si possible).
      let image = null;
      const preview = h('div', { class: 'photo-preview' }, icon('user', 'photo-placeholder'));
      const input = h('input', { type: 'file', accept: 'image/*', capture: 'user', class: 'hidden' });
      const send = h('button', { class: 'btn block', disabled: true, onclick: () => image && answer({ image }) }, icon('check'), ' Envoyer la photo');
      const take = h('button', { class: 'btn block secondary', onclick: () => input.click() }, icon('eye'), ' Prendre la photo');
      input.addEventListener('change', async () => {
        const file = input.files?.[0];
        if (!file) return;
        try {
          image = await shrinkPhoto(file);
          preview.replaceChildren(h('img', { src: image, alt: '' }));
          send.disabled = false;
          take.lastChild.textContent = ' Reprendre';
        } catch { toast('Impossible de lire cette photo'); }
      });
      scheduleAutoSubmit(() => (image ? { image } : undefined));
      return [...header(v), preview, input, take, send];
    }

    case 'meme': {
      // Légende de mème : texte du haut et du bas, aperçu en direct.
      const max = v.maxLength || 70;
      const topIn = h('input', { class: 'field', maxLength: max, placeholder: 'Texte du haut (facultatif)', autocomplete: 'off' });
      const botIn = h('input', { class: 'field', maxLength: max, placeholder: 'Texte du bas', autocomplete: 'off' });
      const holder = h('div', null);
      const refresh = () => holder.replaceChildren(memeEl({ image: v.image, top: topIn.value, bottom: botIn.value }));
      topIn.addEventListener('input', refresh);
      botIn.addEventListener('input', refresh);
      refresh();
      const value = () => ({ top: topIn.value, bottom: botIn.value });
      scheduleAutoSubmit(() => (topIn.value.trim() || botIn.value.trim() ? value() : undefined));
      return [
        ...header(v),
        holder,
        h('form', { onsubmit: (e) => { e.preventDefault(); if (topIn.value.trim() || botIn.value.trim()) answer(value()); else toast('Écrivez une légende !'); }, style: { display: 'flex', flexDirection: 'column', gap: '10px' } },
          topIn, botIn, h('button', { class: 'btn block', type: 'submit' }, 'Valider mon mème')),
      ];
    }

    case 'stroke': {
      const send = h('button', { class: 'btn block', disabled: true }, icon('check'), ' Valider');
      const redo = h('button', { class: 'btn block secondary', disabled: true }, icon('undo'), ' Recommencer');
      const pad = createStrokePad({
        strokes: v.strokes || [],
        color: v.color || state.me.color,
        onChange: (has) => { send.disabled = !has; redo.disabled = !has; },
      });
      send.onclick = () => pad.hasStroke() && answer(pad.value());
      redo.onclick = () => pad.reset();
      scheduleAutoSubmit(() => pad.value());
      return [
        ...header(v),
        pad.el,
        h('div', { class: 'stroke-actions' }, redo, send),
      ];
    }

    case 'wait':
    default:
      return [
        h('div', { class: 'center' },
          icon(v.icon || (v.title === 'Réponse envoyée !' ? 'checkCircle' : 'eye'), 'icon-hero'),
          h('h1', { style: { fontSize: '1.8rem' } }, v.title || 'Regardez l\'écran !'),
          v.text && h('p', { class: 'muted', style: { fontSize: '1.1rem' } }, v.text),
          noteBox(v)),
      ];
  }
}
