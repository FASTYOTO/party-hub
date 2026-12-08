// Outils partagés par l'écran principal et les téléphones.

/** Crée un élément : h('div', { class: 'x', onclick }, enfant1, 'texte', ...) */
function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'style' && typeof v === 'object') {
      for (const [prop, val] of Object.entries(v)) {
        if (prop.startsWith('--')) el.style.setProperty(prop, val);
        else el.style[prop] = val;
      }
    }
    else if (k === 'class') el.className = v;
    else if (k in el && k !== 'list') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

/** Remplace le contenu d'un élément en ignorant les valeurs vides (null, false…) et en aplatissant les tableaux. */
function setChildren(el, ...children) {
  el.replaceChildren(...children.flat(Infinity)
    .filter((c) => c !== null && c !== undefined && c !== false && c !== '')
    .map((c) => (c instanceof Node ? c : document.createTextNode(String(c)))));
}

// Avatar : photo du compte Google si le joueur est connecté, sinon une icône colorée.
function avatarEl(p) {
  if (p.photo) {
    return h('span', { class: 'avatar photo', style: { color: p.color } },
      h('img', { src: p.photo, alt: '', referrerPolicy: 'no-referrer' }));
  }
  return h('span', { class: 'avatar', style: { color: p.color } }, icon(p.avatar || 'star'));
}

// Bouton avec icône : iconBtn('replay', 'Rejouer', { class: 'btn', onclick })
function iconBtn(name, label, attrs = {}) {
  return h('button', { type: 'button', ...attrs }, icon(name), label ? h('span', null, label) : null);
}

function playerChip(p, extra = {}) {
  return h('span', { class: `pchip ${extra.class || ''}`, title: extra.title, onclick: extra.onclick },
    avatarEl(p), h('span', null, p.name), extra.after || null);
}

// ---------- Minuteurs : tout élément [data-deadline] est mis à jour automatiquement ----------
function timerEl(timeLeft) {
  if (!timeLeft && timeLeft !== 0) return null;
  const el = h('span', { class: 'timer' });
  el.dataset.deadline = String(Date.now() + timeLeft);
  updateTimer(el);
  return el;
}
function updateTimer(el) {
  const left = Math.max(0, Math.ceil((Number(el.dataset.deadline) - Date.now()) / 1000));
  el.textContent = left;
  el.classList.toggle('urgent', left <= 5);
}
setInterval(() => document.querySelectorAll('[data-deadline]').forEach(updateTimer), 250);

// ---------- Petites notifications ----------
function toast(msg, ms = 3000) {
  document.querySelector('.toast')?.remove();
  const el = h('div', { class: 'toast' }, msg);
  document.body.append(el);
  setTimeout(() => el.remove(), ms);
}

// Clé de comparaison d'une vue (pour éviter de tout redessiner à chaque mise à jour).
function viewKey(view, ignore = []) {
  if (!view) return 'none';
  const copy = { ...view };
  delete copy.timeLeft;
  for (const k of ignore) delete copy[k];
  return JSON.stringify(copy);
}

// ---------- Mème : image + texte du haut et du bas, façon affiche ----------
function memeEl({ image, top, bottom }, extraClass = '') {
  return h('div', { class: `meme ${extraClass}` },
    h('img', { src: image, alt: '' }),
    top ? h('div', { class: 'meme-text top' }, top) : null,
    bottom ? h('div', { class: 'meme-text bottom' }, bottom) : null);
}

// Réduit une photo (fichier choisi ou prise) en JPEG léger : renvoie une data URL.
function shrinkPhoto(file, max = 720) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Image illisible')); };
    img.src = url;
  });
}
