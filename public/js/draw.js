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
