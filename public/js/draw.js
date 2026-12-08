// Petit outil de dessin tactile (souris et doigt) utilisé par la vue "draw".
function createDrawPad() {
  const SIZE = 480; // résolution interne de l'image envoyée
  const COLORS = ['#1b1b1f', '#ff3b5c', '#ff9f1c', '#ffd60a', '#2ec46d', '#1e90ff', '#8b5cf6', '#ff7ae0', '#8b5a2b', '#ffffff'];
  const WIDTHS = [{ icon: 'dotSmall', w: 5, title: 'Trait fin' }, { icon: 'dotMedium', w: 12, title: 'Trait moyen' }, { icon: 'dotLarge', w: 26, title: 'Trait épais' }];

  const canvas = h('canvas', { class: 'draw-canvas', width: SIZE, height: SIZE });
  const g = canvas.getContext('2d');
  g.lineCap = 'round';
  g.lineJoin = 'round';

  let color = COLORS[0];
  let width = WIDTHS[1].w;
  let strokes = [];
  let current = null;
  let dirty = false;

  function redraw() {
    g.fillStyle = '#fff';
    g.fillRect(0, 0, SIZE, SIZE);
    for (const s of strokes) drawStroke(s);
  }
  function drawStroke(s) {
    g.strokeStyle = s.color;
    g.fillStyle = s.color;
    g.lineWidth = s.width;
    if (s.points.length === 1) {
      const [x, y] = s.points[0];
      g.beginPath(); g.arc(x, y, s.width / 2, 0, Math.PI * 2); g.fill();
      return;
    }
    g.beginPath();
    g.moveTo(...s.points[0]);
    for (const p of s.points.slice(1)) g.lineTo(...p);
    g.stroke();
  }
  function pos(e) {
    const r = canvas.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * SIZE, ((e.clientY - r.top) / r.height) * SIZE];
  }

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    current = { color, width, points: [pos(e)] };
    strokes.push(current);
    dirty = true;
    drawStroke(current);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!current) return;
    e.preventDefault();
    const p = pos(e);
    const last = current.points[current.points.length - 1];
    current.points.push(p);
    g.strokeStyle = current.color;
    g.lineWidth = current.width;
    g.beginPath(); g.moveTo(...last); g.lineTo(...p); g.stroke();
  });
  const end = () => { current = null; };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  const swatches = COLORS.map((c) => {
    const b = h('button', { class: `swatch ${c === color ? 'active' : ''}`, style: { background: c, boxShadow: c === '#ffffff' ? 'inset 0 0 0 1px #999' : '' }, title: c === '#ffffff' ? 'Gomme' : c, type: 'button' });
    b.addEventListener('click', () => { color = c; swatches.forEach((s) => s.classList.toggle('active', s === b)); });
    return b;
  });
  const widthBtns = WIDTHS.map((wd) => {
    const b = h('button', { class: `tool ${wd.w === width ? 'active' : ''}`, type: 'button', title: wd.title }, icon(wd.icon));
    b.addEventListener('click', () => { width = wd.w; widthBtns.forEach((x) => x.classList.toggle('active', x === b)); });
    return b;
  });

  redraw();

  return {
    el: h('div', { class: 'draw-wrap' },
      canvas,
      h('div', { class: 'draw-tools' }, swatches),
      h('div', { class: 'draw-tools' },
        widthBtns,
        h('span', { style: { flex: 1 } }),
        h('button', { class: 'tool', type: 'button', onclick: () => { strokes.pop(); redraw(); } }, icon('undo'), 'Annuler'),
        h('button', { class: 'tool', type: 'button', title: 'Tout effacer', onclick: () => confirm('Tout effacer ?') && (strokes = [], redraw()) }, icon('trash'))),
    ),
    isEmpty: () => !dirty || strokes.length === 0,
    toDataURL: () => canvas.toDataURL('image/png'),
  };
}

// ---------------------------------------------------------------------------
// Trait unique (vue "stroke") : on voit le dessin commun, on ajoute UN trait
// dans sa couleur. Les points sont envoyés entre 0 et 1 (indépendant de l'écran).
const STROKE_BG = '#141416';

function paintStrokes(g, size, strokes) {
  g.fillStyle = STROKE_BG;
  g.fillRect(0, 0, size, size);
  for (const s of strokes) paintStroke(g, size, s);
}

function paintStroke(g, size, s) {
  const pts = s.points || [];
  if (!pts.length) return;
  g.save();
  g.strokeStyle = s.color;
  g.fillStyle = s.color;
  g.lineWidth = size * 0.014;
  g.lineCap = 'round';
  g.lineJoin = 'round';
  g.shadowColor = s.color;
  g.shadowBlur = size * 0.02;
  if (pts.length === 1) {
    g.beginPath(); g.arc(pts[0][0] * size, pts[0][1] * size, g.lineWidth / 2, 0, Math.PI * 2); g.fill();
  } else {
    g.beginPath();
    g.moveTo(pts[0][0] * size, pts[0][1] * size);
    for (const p of pts.slice(1)) g.lineTo(p[0] * size, p[1] * size);
    g.stroke();
  }
  g.restore();
}

function createStrokePad({ strokes = [], color = '#ff7a1a', onChange } = {}) {
  const SIZE = 600;
  const canvas = h('canvas', { class: 'draw-canvas stroke-canvas', width: SIZE, height: SIZE });
  const g = canvas.getContext('2d');
  let mine = null;
  let drawing = false;

  const redraw = () => {
    paintStrokes(g, SIZE, strokes);
    if (mine) paintStroke(g, SIZE, { color, points: mine });
  };
  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    return [Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)), Math.min(1, Math.max(0, (e.clientY - r.top) / r.height))];
  };

  canvas.addEventListener('pointerdown', (e) => {
    if (mine) return; // un seul trait : il faut d'abord recommencer
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    drawing = true;
    mine = [pos(e)];
    redraw();
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!drawing) return;
    e.preventDefault();
    const p = pos(e);
    const last = mine[mine.length - 1];
    if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 0.004 || mine.length >= 400) return;
    mine.push(p);
    redraw();
  });
  const end = () => {
    if (!drawing) return;
    drawing = false;
    onChange?.(true);
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  redraw();
  return {
    el: canvas,
    hasStroke: () => !!mine && !drawing,
    value: () => (mine ? { points: mine } : undefined),
    reset: () => { mine = null; drawing = false; redraw(); onChange?.(false); },
  };
}
