// Background grid that bends around the pointer, like a lens moving over graph paper.
// Draws only while the pointer moves or the bend is settling; idle cost is zero.
// Static grid for touch devices and prefers-reduced-motion.
(function () {
  const canvas = document.createElement('canvas');
  canvas.id = 'grid';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const ctx = canvas.getContext('2d');

  const CELL = 28;      // grid spacing, px
  const STEP = 7;       // segment length along each line, px
  const RADIUS = 110;   // falloff radius of the bend, px
  const PUSH = 14;      // max displacement, px

  const still = matchMedia('(prefers-reduced-motion: reduce)').matches || !matchMedia('(hover: hover)').matches;

  let w = 0, h = 0, dpr = 1, color = '';
  const target = { x: -9999, y: -9999, a: 0 };
  const cur = { x: -9999, y: -9999, a: 0 };
  let raf = 0;

  function readColor() {
    color = getComputedStyle(document.documentElement).getPropertyValue('--grid').trim() || 'rgba(128,128,128,0.08)';
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  // Displace a point away from the pointer with a smooth gaussian falloff.
  function warp(x, y) {
    if (cur.a < 0.01) return [x, y];
    const dx = x - cur.x, dy = y - cur.y;
    const d2 = dx * dx + dy * dy;
    if (d2 > RADIUS * RADIUS * 4) return [x, y];
    const d = Math.sqrt(d2) || 1;
    const f = PUSH * cur.a * Math.exp(-d2 / (2 * RADIUS * RADIUS / 2.2));
    return [x + (dx / d) * f, y + (dy / d) * f];
  }

  function line(x0, y0, x1, y1) {
    const len = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(1, Math.round(len / STEP));
    let p = warp(x0, y0);
    ctx.moveTo(p[0], p[1]);
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      p = warp(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t);
      ctx.lineTo(p[0], p[1]);
    }
  }

  function draw() {
    ctx.clearRect(0, 0, w, h);
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.beginPath();
    const ox = (w / 2) % CELL, oy = 0;
    for (let x = ox; x <= w; x += CELL) line(x + 0.5, 0, x + 0.5, h);
    for (let y = oy; y <= h; y += CELL) line(0, y + 0.5, w, y + 0.5);
    ctx.stroke();
  }

  function tick() {
    // Ease toward the pointer so the bend trails it a little, like liquid.
    cur.x += (target.x - cur.x) * 0.14;
    cur.y += (target.y - cur.y) * 0.14;
    cur.a += (target.a - cur.a) * 0.08;
    draw();
    const settled = Math.abs(target.x - cur.x) < 0.3 && Math.abs(target.y - cur.y) < 0.3 && Math.abs(target.a - cur.a) < 0.005;
    raf = settled ? 0 : requestAnimationFrame(tick);
  }
  function kick() { if (!raf) raf = requestAnimationFrame(tick); }

  readColor();
  resize();
  addEventListener('resize', resize);

  // Re-read the color when the theme toggles.
  new MutationObserver(() => { readColor(); draw(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  if (still) return;

  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    if (cur.a < 0.01) { cur.x = e.clientX; cur.y = e.clientY; }
    target.x = e.clientX; target.y = e.clientY; target.a = 1;
    kick();
  }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { target.a = 0; kick(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { target.a = 0; cur.a = 0; draw(); } });
})();
