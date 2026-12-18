/* Снег: canvas 2D. Мягкий непрерывный ветер, плавные завихрения.
   Накопление на кромках со скруглениями: старт после 5 с без прокрутки,
   при прокрутке — осыпание широким спреем. Координаты 1:1 с layout. */
(() => {
  const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
  if (mqReduce.matches) return;

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '60' });
  document.body.appendChild(canvas);
  const ctx = canvas.getContext('2d');

  const isMobile = () => innerWidth < 768;
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const IDLE_MS = 5000;

  const LAYERS = [
    { share: .50, r: [.5, 1.1],  v: [14, 26], a: .40, drift: .45 },
    { share: .34, r: [.9, 1.7],  v: [26, 46], a: .65, drift: .80 },
    { share: .16, r: [1.4, 2.4], v: [44, 72], a: .92, drift: 1.25 }
  ];

  let W = 0, H = 0, DPR = 1, flakes = [], sprites = [], raf = 0, last = 0, running = false;
  let vortices = [], nextVortex = 0;
  let ledges = [], debris = [], lastActivity = performance.now();
  let sx = 0, sb = 0, sk = 0; // scratch: surface() без аллокаций

  /* ---------- спрайты ---------- */
  function dotSprite(rMax) {
    const s = document.createElement('canvas');
    const size = Math.ceil(rMax * 2 * DPR) + 4; s.width = s.height = size;
    const c = s.getContext('2d'), h = size / 2;
    const g = c.createRadialGradient(h, h, 0, h, h, h);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(.55, 'rgba(244,248,255,.85)');
    g.addColorStop(1, 'rgba(244,248,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, size, size);
    return s;
  }
  function starSprite(rMax, rot) {
    const s = document.createElement('canvas');
    const size = Math.ceil(rMax * 2 * DPR) + 6; s.width = s.height = size;
    const c = s.getContext('2d'), h = size / 2;
    c.translate(h, h); c.rotate(rot);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, h);
    g.addColorStop(0, 'rgba(255,255,255,.95)');
    g.addColorStop(.4, 'rgba(244,248,255,.5)');
    g.addColorStop(1, 'rgba(244,248,255,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, h, 0, 7); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineCap = 'round';
    c.lineWidth = Math.max(1, DPR * .7);
    for (let i = 0; i < 3; i++) { c.rotate(Math.PI / 3); c.beginPath(); c.moveTo(-h * .8, 0); c.lineTo(h * .8, 0); c.stroke(); }
    return s;
  }
  function buildSprites() {
    sprites = [
      [dotSprite(LAYERS[0].r[1])],
      [dotSprite(LAYERS[1].r[1])],
      [0, 1, 2, 3].map(i => starSprite(LAYERS[2].r[1], i * Math.PI / 12))
    ];
  }

  /* ---------- снежинки ---------- */
  function spawn(f, top) {
    const L = LAYERS[f.layer];
    f.r = rand(L.r[0], L.r[1]); f.v = rand(L.v[0], L.v[1]);
    f.a = L.a * rand(.7, 1); f.drift = L.drift;
    f.phase = rand(0, 6.283); f.sway = rand(.6, 1.5);
    f.si = (Math.random() * sprites[f.layer].length) | 0;
    f.x = rand(-30, W + 30); f.y = top ? rand(-60, -8) : rand(-20, H);
    f.py = f.y; f.vx = 0; f.vy = f.v; f.noDep = 0; f.blowV = 0;
    return f;
  }
  function buildFlakes() {
    const total = isMobile() ? 170 : 460;
    flakes = [];
    LAYERS.forEach((L, i) => {
      const n = Math.round(total * L.share);
      for (let k = 0; k < n; k++) flakes.push(spawn({ layer: i }, false));
    });
  }

  /* ---------- ветер: непрерывный, мягкий, почти без затишья ---------- */
  function windAt(t) {
    const swell = .55 + .45 * Math.sin(t * .000041 + 1.1);
    return 12 * Math.sin(t * .00021 + 1.3)
         + 20 * Math.sin(t * .000093)
         + 10 * Math.sin(t * .00037 + .5)
         + 26 * swell * Math.sin(t * .00013 + 2.2);
  }

  /* ---------- кромки ---------- */
  function collectLedges() {
    const els = document.querySelectorAll('.help-card, .church-card, .banner, .hero__actions .btn, .concert__content .btn, .about__content .btn');
    ledges = [...els].map(el => ({
      el,
      cap: el.classList.contains('btn') ? 12 : el.classList.contains('banner') ? 16 : 22,
      h: [], x: 0, y: 0, w: 0, cols: 0, rL: 0, rR: 0, vis: false
    }));
    measure(true);
  }
  function measure(force) {
    for (const l of ledges) {
      const r = l.el.getBoundingClientRect();
      l.vis = r.width > 40 && r.height > 8 && r.bottom > -30 && r.top < H + 30;
      if (!l.vis) { if (force) l.h = l.h || []; continue; }
      l.x = r.left; l.y = r.top; l.w = r.width;
      const cols = Math.max(6, Math.round(r.width / 5));
      if (force || cols !== l.cols) {
        l.cols = cols;
        l.h = new Array(cols).fill(0);
        const cs = getComputedStyle(l.el);
        l.rL = Math.min(parseFloat(cs.borderTopLeftRadius) || 0, r.width / 2, r.height / 2);
        l.rR = Math.min(parseFloat(cs.borderTopRightRadius) || 0, r.width / 2, r.height / 2);
      }
    }
  }
  /* профиль верхней кромки со скруглением: sx — x, sb — базовая y, sk — «липкость» 0..1 */
  function surface(l, i) {
    const u = (i + .5) * (l.w / l.cols);
    sx = l.x + u; sb = l.y; sk = 1;
    if (l.rL > 0 && u < l.rL) {
      const d = l.rL - u, s = Math.sqrt(Math.max(0, l.rL * l.rL - d * d));
      sb = l.y + l.rL - s; sk = s / l.rL;
    } else if (l.rR > 0 && u > l.w - l.rR) {
      const d = u - (l.w - l.rR), s = Math.sqrt(Math.max(0, l.rR * l.rR - d * d));
      sb = l.y + l.rR - s; sk = s / l.rR;
    }
  }
  function deposit(l, x, amt) {
    const i = clamp(((x - l.x) / l.w * l.cols) | 0, 0, l.cols - 1);
    surface(l, i);
    const a = amt * sk;
    const add = (j, v) => { if (j >= 0 && j < l.cols) l.h[j] = Math.min(l.cap, l.h[j] + v); };
    add(i, a); add(i - 1, a * .5); add(i + 1, a * .5); add(i - 2, a * .2); add(i + 2, a * .2);
  }
  function updateCap(l, dt, t, windAbs) {
    const decay = 1 - .006 * dt;
    const ero = windAbs > 40 ? (windAbs - 40) / 68 * .10 * dt : 0;
    for (let i = 0; i < l.cols; i++) l.h[i] = Math.max(0, l.h[i] * decay - ero);
    if (windAbs > 48 && Math.random() < dt * .5) {
      const i = (Math.random() * l.cols) | 0;
      if (l.h[i] > 3) {
        l.h[i] -= 1.5;
        const f = flakes[(Math.random() * flakes.length) | 0];
        if (f && f.layer === 2) {
          surface(l, i);
          f.x = sx; f.y = sb - l.h[i] - 2; f.py = f.y;
          f.noDep = t + 600; f.blowV = rand(20, 60) * Math.sign(windAt(t) || 1);
        }
      }
    }
  }
  function drawCap(l) {
    const n = l.cols;
    ctx.beginPath();
    let prevX = 0, prevY = 0;
    for (let i = 0; i < n; i++) {
      surface(l, i);
      const y = sb + 1.5 - l.h[i] * sk;
      if (i === 0) ctx.moveTo(sx, y);
      else ctx.quadraticCurveTo(prevX, prevY, (prevX + sx) / 2, (prevY + y) / 2);
      prevX = sx; prevY = y;
    }
    ctx.lineTo(prevX, prevY);
    for (let i = n - 1; i >= 0; i--) { surface(l, i); ctx.lineTo(sx, sb + 1.5); }
    ctx.closePath();
    const g = ctx.createLinearGradient(0, l.y - l.cap, 0, l.y + Math.max(l.rL, l.rR) + 3);
    g.addColorStop(0, 'rgba(255,255,255,.98)');
    g.addColorStop(1, 'rgba(226,236,248,.92)');
    ctx.fillStyle = g; ctx.fill();
  }
  function snowTotal(l) { let s = 0; for (let i = 0; i < l.cols; i++) s += l.h[i]; return s; }

  /* ---------- стряхивание: широкий спрей осыпающихся частиц ---------- */
  function shakeAll() {
    const now = performance.now(), w = windAt(now);
    for (const l of ledges) {
      if (!l.cols || snowTotal(l) < 4) continue;
      if (l.vis && debris.length < 1200) {
        for (let i = 0; i < l.cols; i += 2) {
          const h = l.h[i];
          if (h < .4) continue;
          surface(l, i);
          const n = 1 + (h > 6 ? 1 : 0) + (Math.random() < .4 ? 1 : 0);
          for (let k = 0; k < n; k++) {
            debris.push({
              x: sx + rand(-4, 4),
              y: sb - h * sk * Math.random(),
              vx: rand(-95, 95) + w * .25,
              vy: rand(-30, 70),
              g: rand(420, 640),
              r: rand(.7, 2.4) * (.6 + h / l.cap),
              a: rand(.5, .95),
              t0: now,
              life: rand(.8, 1.5)
            });
          }
        }
      }
      l.h.fill(0);
    }
  }
  function activity() {
    lastActivity = performance.now();
    shakeAll();
  }

  /* ---------- цикл ---------- */
  function resize() {
    DPR = Math.min(devicePixelRatio || 1, 2);
    /* размер берём у самого canvas (CSS-бокс без скроллбара) — координаты 1:1 с layout */
    W = canvas.clientWidth || document.documentElement.clientWidth;
    H = canvas.clientHeight || innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(canvas.width / W, 0, 0, canvas.height / H, 0, 0);
    buildSprites(); buildFlakes(); measure(true);
  }
  function frame(t) {
    if (!running) return;
    const dt = Math.min((t - last) / 1000 || .016, .05);
    last = t;
    measure(false); // каждый кадр — шапки строго на кромках, без лага
    const idle = t - lastActivity > IDLE_MS;

    const wind = windAt(t), windAbs = Math.abs(wind);
    const tb = 8 + 4 * Math.sin(t * .00007);

    if (t >= nextVortex && vortices.length < (isMobile() ? 1 : 2)) {
      vortices.push({ x: rand(0, W), y: rand(H * .15, H * .85), r: rand(150, 260), s: (wind >= 0 ? 1 : -1) * rand(22, 46), t0: t, life: rand(4200, 7000) });
      nextVortex = t + rand(5000, 9000);
    }
    vortices = vortices.filter(v => t - v.t0 < v.life);

    ctx.clearRect(0, 0, W, H);

    for (const f of flakes) {
      f.py = f.y;
      let tvx = wind * f.drift
        + Math.sin(f.y * .011 + t * .0016 + f.phase) * tb * .5
        + Math.sin(f.x * .006 - t * .0011 + f.phase * 2) * tb * .35;
      let tvy = f.v * (1 + .18 * windAbs / 68) + Math.cos(f.x * .009 + t * .0013 + f.phase) * 5;
      for (const v of vortices) {
        const dx = f.x - v.x, dyy = f.y - v.y, d2 = dx * dx + dyy * dyy;
        if (d2 < v.r * v.r && d2 > 1) {
          const d = Math.sqrt(d2);
          const env = Math.sin(Math.PI * (t - v.t0) / v.life);
          const fall = (1 - d / v.r) * env;
          tvx += -dyy / d * v.s * fall; tvy += dx / d * v.s * fall;
        }
      }
      if (t < f.noDep) tvx += f.blowV;
      f.blowV *= Math.max(0, 1 - 2.5 * dt);
      f.vx += (tvx - f.vx) * Math.min(1, dt * 2.0);   // инерция: без рывков
      f.vy += (tvy - f.vy) * Math.min(1, dt * 1.6);
      f.x += f.vx * dt; f.y += f.vy * dt;
      if (f.x > W + 30) f.x = -28; else if (f.x < -30) f.x = W + 28;
      if (f.y > H + 14) { spawn(f, true); continue; }

      if (idle && t > f.noDep && f.vy > 0) {
        for (const l of ledges) {
          if (!l.vis || f.x < l.x + 2 || f.x > l.x + l.w - 2) continue;
          const i = clamp(((f.x - l.x) / l.w * l.cols) | 0, 0, l.cols - 1);
          surface(l, i);
          if (f.py <= sb + 2 && f.y >= sb + 2) {
            deposit(l, f.x, f.r * 1.35);
            spawn(f, true);
            break;
          }
        }
        if (f.y < 0) continue;
      }

      const sp = Math.hypot(f.vx, f.vy);
      if (f.layer === 2 && sp > 95) {
        const len = Math.min(sp * .022, 7);
        ctx.globalAlpha = f.a * .16;
        ctx.strokeStyle = 'rgba(244,248,255,1)'; ctx.lineWidth = f.r * .9; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(f.x - f.vx / sp * len, f.y - f.vy / sp * len); ctx.lineTo(f.x, f.y); ctx.stroke();
      }
      ctx.globalAlpha = f.a;
      const d = f.r * 2;
      ctx.drawImage(sprites[f.layer][f.si], f.x - f.r, f.y - f.r, d, d);
    }
    ctx.globalAlpha = 1;

    /* осыпавшийся снег: гравитация, затухание, без повторного накопления */
    for (let i = debris.length - 1; i >= 0; i--) {
      const p = debris[i];
      const age = (t - p.t0) / 1000;
      if (age > p.life || p.y > H + 40) { debris.splice(i, 1); continue; }
      p.vy += p.g * dt;
      p.vx *= Math.max(0, 1 - .6 * dt);
      p.x += (p.vx + wind * .15) * dt;
      p.y += p.vy * dt;
      ctx.globalAlpha = p.a * (1 - age / p.life);
      const d = p.r * 2;
      ctx.drawImage(sprites[1][0], p.x - p.r, p.y - p.r, d, d);
    }
    ctx.globalAlpha = 1;

    for (const l of ledges) if (l.vis && l.cols) { updateCap(l, dt, t, windAbs); if (snowTotal(l) > .5) drawCap(l); }
    raf = requestAnimationFrame(frame);
  }
  function start() { if (running || mqReduce.matches) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); }
  function stop() { running = false; cancelAnimationFrame(raf); }

  let rt;
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(resize, 150); }, { passive: true });
  addEventListener('load', () => measure(true));
  addEventListener('scroll', activity, { passive: true });
  addEventListener('wheel', activity, { passive: true });
  addEventListener('touchmove', activity, { passive: true });
  document.addEventListener('visibilitychange', () => document.hidden ? stop() : start());
  mqReduce.addEventListener?.('change', ev => { if (ev.matches) { stop(); canvas.remove(); } });

  nextVortex = performance.now() + rand(1500, 3500);
  lastActivity = performance.now();
  resize(); collectLedges(); start();
})();