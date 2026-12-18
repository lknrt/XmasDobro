/* Снег: canvas 2D, 3 слоя глубины, ветер с порывами. Без зависимостей. */
(() => {
  const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
  if (mqReduce.matches) return;
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '60' });
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');
  const LAYERS = [
    { share: 0.45, r: [0.8, 1.8], v: [16, 30], alpha: 0.45, drift: 0.5 },
    { share: 0.35, r: [1.8, 3.0], v: [30, 52], alpha: 0.70, drift: 0.9 },
    { share: 0.20, r: [3.0, 4.8], v: [52, 84], alpha: 0.95, drift: 1.4 }
  ];
  let W = 0, H = 0, DPR = 1, flakes = [], sprites = [], raf = 0, last = 0, running = false;
  const rand = (a, b) => a + Math.random() * (b - a);
  function makeSprite(rMax) {
    const s = document.createElement('canvas');
    const size = Math.ceil(rMax * 2 * DPR) + 4;
    s.width = s.height = size;
    const c = s.getContext('2d');
    const g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.85)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, size, size);
    return s;
  }
  function spawn(f, top) {
    const L = LAYERS[f.layer];
    f.r = rand(L.r[0], L.r[1]); f.v = rand(L.v[0], L.v[1]);
    f.a = L.alpha * rand(0.7, 1); f.drift = L.drift;
    f.sway = rand(0.6, 1.4); f.phase = rand(0, Math.PI * 2);
    f.x = rand(-20, W + 20); f.y = top ? rand(-40, -10) : rand(-20, H);
    return f;
  }
  function resize() {
    DPR = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    canvas.width = Math.round(W * DPR); canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    sprites = LAYERS.map(L => makeSprite(L.r[1]));
    const total = W < 768 ? 70 : 180;
    flakes = [];
    LAYERS.forEach((L, i) => {
      const n = Math.round(total * L.share);
      for (let k = 0; k < n; k++) flakes.push(spawn({ layer: i }, false));
    });
  }
  const wind = t => Math.sin(t * 0.00025) * 10 + Math.pow(Math.sin(t * 0.00007), 3) * 34;
  function frame(t) {
    if (!running) return;
    const dt = Math.min((t - last) / 1000 || 0.016, 0.05);
    last = t;
    ctx.clearRect(0, 0, W, H);
    const w = wind(t);
    for (const f of flakes) {
      f.y += f.v * dt;
      f.x += (w * f.drift + Math.sin(t * 0.001 * f.sway + f.phase) * 12 * f.drift) * dt;
      if (f.y > H + 12) spawn(f, true);
      if (f.x > W + 24) f.x = -20; else if (f.x < -24) f.x = W + 20;
      const d = f.r * 2;
      ctx.globalAlpha = f.a;
      ctx.drawImage(sprites[f.layer], f.x - f.r, f.y - f.r, d, d);
    }
    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(frame);
  }
  function start() { if (running || mqReduce.matches) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
  function stop() { running = false; cancelAnimationFrame(raf); }
  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 150); }, { passive: true });
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
  mqReduce.addEventListener?.('change', e => { if (e.matches) { stop(); canvas.remove(); } });
  resize(); start();
})();
