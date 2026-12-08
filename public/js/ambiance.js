// Fond animé : grands éclats de graphite anguleux dont les arêtes brillent
// d'une lueur cuivrée, comme de la tôle pliée éclairée de l'intérieur.
// La lueur "respire" lentement ; tout reste fixe si l'utilisateur préfère moins
// d'animations, et l'animation se met en pause quand l'onglet est caché.
(function () {
  const canvas = document.createElement('canvas');
  canvas.id = 'ambiance';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const g = canvas.getContext('2d');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Plis du décor, en coordonnées relatives à l'écran (0..1).
  // a -> b : la ligne du pli ; glow : portion de l'arête qui brille (début, fin) ;
  // side : de quel côté la lumière se répand ; shade : teinte de l'éclat derrière.
  const FOLDS = [
    { a: [-0.1, 0.18], b: [1.1, 0.72], glow: [0.52, 0.9], side: -1, shade: 0.05 },
    { a: [0.48, 0.42], b: [0.44, 0.98], glow: [0.0, 0.42], side: -1, shade: -0.06 },
    { a: [0.62, 0.48], b: [1.05, 0.68], glow: [0.15, 0.85], side: 1, shade: 0.03 },
    { a: [0.72, -0.05], b: [0.92, 0.35], glow: [0.1, 0.8], side: 1, shade: -0.04 },
    { a: [-0.05, 0.62], b: [0.3, 1.08], glow: [0.35, 0.75], side: 1, shade: 0.04 },
  ];

  let W = 0, H = 0, dpr = 1;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const P = (pt) => [pt[0] * W, pt[1] * H];

  function draw(t) {
    g.clearRect(0, 0, W, H);
    for (let i = 0; i < FOLDS.length; i++) {
      const f = FOLDS[i];
      const [ax, ay] = P(f.a);
      const [bx, by] = P(f.b);
      const dx = bx - ax, dy = by - ay;
      const len = Math.hypot(dx, dy);
      const nx = (-dy / len) * f.side, ny = (dx / len) * f.side; // normale vers la lumière
      const pulse = reduced ? 1 : 0.82 + 0.18 * Math.sin(t / 2400 + i * 1.7);

      // 1) L'éclat : un grand plan légèrement plus clair ou plus sombre d'un côté du pli.
      const far = Math.max(W, H) * 1.6;
      g.beginPath();
      g.moveTo(ax - dx, ay - dy);
      g.lineTo(bx + dx, by + dy);
      g.lineTo(bx + dx - nx * far, by + dy - ny * far);
      g.lineTo(ax - dx - nx * far, ay - dy - ny * far);
      g.closePath();
      g.fillStyle = f.shade > 0 ? `rgba(255, 255, 255, ${f.shade * 0.6})` : `rgba(0, 0, 0, ${-f.shade * 4})`;
      g.fill();

      // Portion lumineuse de l'arête
      const s0 = [ax + dx * f.glow[0], ay + dy * f.glow[0]];
      const s1 = [ax + dx * f.glow[1], ay + dy * f.glow[1]];
      const mid = [(s0[0] + s1[0]) / 2, (s0[1] + s1[1]) / 2];
      const segLen = Math.hypot(s1[0] - s0[0], s1[1] - s0[1]);

      // 2) La lumière orange qui se répand sur l'éclat voisin.
      const spread = Math.min(W, H) * 0.22;
      g.save();
      g.beginPath();
      g.moveTo(s0[0], s0[1]);
      g.lineTo(s1[0], s1[1]);
      g.lineTo(s1[0] + nx * spread, s1[1] + ny * spread);
      g.lineTo(s0[0] + nx * spread, s0[1] + ny * spread);
      g.closePath();
      const wash = g.createLinearGradient(mid[0], mid[1], mid[0] + nx * spread, mid[1] + ny * spread);
      wash.addColorStop(0, `rgba(224, 128, 64, ${0.12 * pulse})`);
      wash.addColorStop(0.35, `rgba(180, 90, 40, ${0.04 * pulse})`);
      wash.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = wash;
      g.fill();
      g.restore();

      // 3) L'arête incandescente, plus vive au centre et qui s'éteint aux bouts.
      const edge = g.createLinearGradient(s0[0], s0[1], s1[0], s1[1]);
      edge.addColorStop(0, 'rgba(224, 138, 79, 0)');
      edge.addColorStop(0.5, `rgba(246, 208, 173, ${0.8 * pulse})`);
      edge.addColorStop(1, 'rgba(224, 138, 79, 0)');
      g.save();
      g.strokeStyle = edge;
      g.lineCap = 'round';
      g.shadowColor = `rgba(224, 128, 64, ${0.7 * pulse})`;
      g.shadowBlur = Math.max(10, segLen * 0.04);
      g.lineWidth = 1.2;
      g.beginPath();
      g.moveTo(s0[0], s0[1]);
      g.lineTo(s1[0], s1[1]);
      g.stroke();
      g.restore();
    }
  }

  let running = false;
  function loop(t) {
    if (!running) return;
    draw(t);
    requestAnimationFrame(loop);
  }
  function start() {
    if (reduced) { draw(0); return; }
    if (running) return;
    running = true;
    requestAnimationFrame(loop);
  }

  window.addEventListener('resize', () => { resize(); draw(performance.now()); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) running = false;
    else start();
  });
  resize();
  draw(0);
  start();
})();
