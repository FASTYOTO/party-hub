// Ambiance animée en fond : lueurs bleutées qui dérivent et braises orangées qui montent.
// Se met en pause quand l'onglet est caché et reste statique si l'utilisateur préfère moins d'animations.
(function () {
  const canvas = document.createElement('canvas');
  canvas.id = 'ambiance';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const g = canvas.getContext('2d');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let W = 0, H = 0, dpr = 1, parts = [];

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    const count = Math.round(Math.min(90, (W * H) / 16000));
    parts = Array.from({ length: count }, () => spawn(true));
  }

  function spawn(anywhere) {
    const ember = Math.random() < 0.45;
    return {
      ember,
      x: Math.random() * W,
      y: anywhere ? Math.random() * H : H + 20,
      r: ember ? 0.8 + Math.random() * 1.8 : 1.2 + Math.random() * 3.2,
      vx: (Math.random() - 0.5) * 0.25,
      vy: ember ? -(0.25 + Math.random() * 0.6) : -(0.05 + Math.random() * 0.25),
      phase: Math.random() * Math.PI * 2,
      speed: 0.01 + Math.random() * 0.03,
    };
  }

  function draw(t) {
    g.clearRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter';
    for (const p of parts) {
      p.phase += p.speed;
      p.x += p.vx + Math.sin(p.phase) * 0.25;
      p.y += p.vy;
      if (p.y < -30 || p.x < -30 || p.x > W + 30) Object.assign(p, spawn(false));

      const flicker = 0.55 + 0.45 * Math.sin(p.phase * 2.3);
      // Les braises s'éteignent en montant, les lueurs restent douces partout.
      const life = p.ember ? Math.max(0, Math.min(1, p.y / H + 0.15)) : 1;
      const alpha = (p.ember ? 0.9 : 0.5) * flicker * life;
      const halo = p.r * (p.ember ? 5 : 7);
      const grad = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, halo);
      if (p.ember) {
        grad.addColorStop(0, `rgba(255, 214, 160, ${alpha})`);
        grad.addColorStop(0.25, `rgba(255, 140, 80, ${alpha * 0.55})`);
      } else {
        grad.addColorStop(0, `rgba(235, 248, 255, ${alpha})`);
        grad.addColorStop(0.3, `rgba(143, 216, 255, ${alpha * 0.45})`);
      }
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(p.x, p.y, halo, 0, Math.PI * 2);
      g.fill();
    }
    g.globalCompositeOperation = 'source-over';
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

  window.addEventListener('resize', () => { resize(); if (reduced) draw(0); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) running = false;
    else start();
  });
  resize();
  start();
})();
