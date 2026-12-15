(() => {
  'use strict';
  const canvas = document.getElementById('hero-canvas');
  const stage = document.getElementById('hero-art');
  if (!canvas || !stage) return;
  let ctx;
  try { ctx = canvas.getContext('2d', { alpha: true }); } catch (_) { return; }
  if (!ctx) return;

  const fallback = document.getElementById('hero-fallback');
  const button = document.getElementById('motion-toggle');
  const symbol = button?.querySelector('.motion-symbol');
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const chinese = document.documentElement.lang.startsWith('zh');
  const FRAME_INTERVAL = 1000 / 60;
  let width = 0, height = 0, elapsed = 0;
  let playing = !preference.matches;
  let inView = true, frame = 0, previous = 0, ready = false;
  let compact = false;

  function controls() {
    button?.setAttribute('aria-label', chinese ? (playing ? '暂停背景动画' : '播放背景动画') : (playing ? 'Pause background animation' : 'Play background animation'));
    button?.removeAttribute('aria-pressed');
    if (symbol) symbol.textContent = playing ? 'Ⅱ' : '▷';
  }

  let rows, strands, scale, dpr;
  let grid = [], order = [], glow = [];
  const hero = stage.closest('.hero');
  const hover = window.matchMedia('(hover: hover) and (pointer: fine)');
  let pointer = null, targetX = 0, targetY = 0, tiltX = 0, tiltY = 0;

  function release() {
    pointer = null;
    targetX = targetY = 0;
  }

  hero?.addEventListener('pointermove', event => {
    if (!playing || !inView || document.hidden || preference.matches || !hover.matches ||
        event.pointerType === 'touch') return;
    pointer = event;
  }, { passive: true });
  hero?.addEventListener('pointerleave', release);
  hero?.addEventListener('pointercancel', release);
  window.addEventListener('blur', release);
  hover.addEventListener('change', release);

  function followPointer(dt) {
    if (pointer) {
      const rect = hero.getBoundingClientRect();
      const x = (pointer.clientX - rect.left) / rect.width;
      const y = (pointer.clientY - rect.top) / rect.height;
      pointer = null;
      if (x >= 0 && x <= 1 && y >= 0 && y <= 1) {
        targetX = (x - 0.5) * 0.20;
        targetY = (0.5 - y) * 0.14;
      } else release();
    }
    const weight = 1 - Math.exp(-dt / 0.22);
    tiltX += (targetX - tiltX) * weight;
    tiltY += (targetY - tiltY) * weight;
  }

  // The knot's centreline and local normal/binormal are fixed across frames.
  function section(u) {
    const angle = u * Math.PI * 2;
    const cos = Math.cos(2 * angle), sin = Math.sin(2 * angle);
    const c3 = Math.cos(3 * angle), s3 = Math.sin(3 * angle);
    const r = (2 + c3) / 3;
    let tx = -s3 * cos - 2 * r * sin;
    let ty = -s3 * sin + 2 * r * cos;
    let tz = c3;
    const length = Math.hypot(tx, ty, tz);
    tx /= length; ty /= length; tz /= length;
    const horizontal = Math.hypot(tx, ty);
    const nx = -ty / horizontal, ny = tx / horizontal;
    return {
      angle, x: r * cos, y: r * sin, z: s3 / 3,
      nx, ny, bx: -tz * ny, by: tz * nx, bz: horizontal
    };
  }

  function makeMesh() {
    const grains = compact ? 3 : 7;
    grid = Array.from({ length: rows + 1 }, (_, i) => ({
      base: section(i / rows),
      points: Array.from({ length: strands + 1 }, (_, j) => ({ v: j * 2 / strands - 1 }))
    }));
    glow = grid.map(row => row.points[Math.floor(strands * 0.68)]);
    order = Array.from({ length: rows }, (_, i) => {
      const a = grid[i].points, b = grid[i + 1].points;
      const dust = Array.from({ length: grains }, (_, g) => {
        const seed = Math.sin(i * 127.1 + g * 311.7) * 43758.5453;
        const v = (seed - Math.floor(seed)) * 2 - 1;
        const base = section((i + (g + 0.5) / grains) / rows);
        return { base, v, edge: Math.pow(Math.abs(v), 9) };
      });
      return { i, a, b, dust, corners: [a[0], a[strands], b[strands], b[0]], z: 0 };
    });
  }

  const cosRoll = Math.cos(-0.23), sinRoll = Math.sin(-0.23);
  function camera() {
    const phase = elapsed * 0.15;
    const sway = Math.sin(phase * 0.6);
    const yaw = -0.36 + sway * 0.13 + tiltX;
    const cp = Math.cos(tiltY), sp = Math.sin(tiltY);
    return {
      phase, twist: sway * 0.14, breath: 1 + Math.sin(phase * 0.55) * 0.028,
      cy: Math.cos(yaw), sy: Math.sin(yaw),
      cp: 0.978 * cp - 0.208 * sp, sp: 0.208 * cp + 0.978 * sp
    };
  }

  // Resolve the changing width and twist once for all strands on a cross-section.
  function orient(s, view) {
    const twist = s.angle * 1.5 + view.twist;
    const breadth = 0.20 + Math.cos(3 * s.angle + view.phase * 0.35) * 0.018;
    const c = Math.cos(twist) * breadth, t = Math.sin(twist) * breadth;
    s.dx = s.nx * c + s.bx * t;
    s.dy = s.ny * c + s.by * t;
    s.dz = s.bz * t;
    s.wave = Math.sin(4 * s.angle - view.phase) * 0.018;
  }

  function project(s, point, view) {
    const v = point.v;
    const x = s.x * view.breath + v * s.dx;
    const y = s.y * view.breath + v * s.dy;
    const z = s.z + v * s.dz + (1 - v * v) * s.wave;
    const turnX = x * view.cy + z * view.sy;
    const turnZ = -x * view.sy + z * view.cy;
    const pitchY = y * view.cp - turnZ * view.sp;
    point.z = y * view.sp + turnZ * view.cp;
    point.perspective = 4.8 / (4.8 - point.z);
    point.x = width * 0.51 + (turnX * cosRoll - pitchY * sinRoll) * scale * point.perspective;
    point.y = height * 0.50 + (turnX * sinRoll + pitchY * cosRoll) * scale * point.perspective;
  }

  function path(points) {
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
  }

  function draw() {
    if (!width || !height) return;
    ctx.clearRect(0, 0, width, height);
    const view = camera();
    for (const row of grid) {
      orient(row.base, view);
      for (const point of row.points) project(row.base, point, view);
    }
    for (const strip of order) strip.z = (strip.a[strands / 2].z + strip.b[strands / 2].z) / 2;
    order.sort((a, b) => a.z - b.z);
    ctx.save();
    ctx.lineCap = 'round';

    // The softly lit silhouette sits behind the folded, depth-sorted fabric.
    ctx.filter = `blur(${compact ? 10 : 18}px)`;
    ctx.strokeStyle = 'rgba(105,156,196,0.12)';
    ctx.lineWidth = compact ? 15 : 26;
    path(glow); ctx.stroke();
    ctx.filter = 'none';

    for (const strip of order) {
      const { i, a, b, dust } = strip;
      const front = Math.max(0, Math.min(1, (strip.z + 1.0) / 2));
      const fade = 0.92;
      // A dark translucent body lets nearer folds obscure the distant threads.
      path(strip.corners); ctx.closePath();
      ctx.fillStyle = `rgba(13,23,35,${0.67 * fade})`; ctx.fill();
      const tint = ctx.createLinearGradient(a[0].x, a[0].y, a[strands].x, a[strands].y);
      tint.addColorStop(0, 'rgba(108,155,191,0)');
      tint.addColorStop(0.28, `rgba(111,151,188,${0.06 * fade})`);
      tint.addColorStop(0.55, `rgba(174,185,208,${(0.07 + front * 0.11) * fade})`);
      tint.addColorStop(0.78, `rgba(92,132,168,${0.06 * fade})`);
      tint.addColorStop(1, 'rgba(88,128,167,0)');
      ctx.fillStyle = tint; ctx.fill();

      for (let group = 0; group < 4; group += 1) {
        ctx.beginPath();
        for (let j = group; j <= strands; j += 4) {
          ctx.moveTo(a[j].x, a[j].y); ctx.lineTo(b[j].x, b[j].y);
        }
        const alpha = (0.16 + front * 0.38 + group * 0.035) * fade;
        ctx.strokeStyle = group === 2 ? `rgba(199,211,226,${alpha})` : `rgba(125,172,209,${alpha})`;
        ctx.lineWidth = compact ? 0.40 : 0.48; ctx.stroke();
      }
      // A narrow warm seam, embedded in the fabric rather than an orbit or trace.
      const seam = Math.round(strands * 0.77);
      ctx.beginPath();ctx.moveTo(a[seam].x,a[seam].y);ctx.lineTo(b[seam].x,b[seam].y);
      ctx.strokeStyle = `rgba(218,180,138,${(0.23 + front * 0.45) * fade})`;
      ctx.lineWidth = compact ? 0.65 : 0.8;ctx.stroke();

      const loosen = 0.5 + 0.5 * Math.sin(elapsed * 0.24 + i * 0.37);
      const offsetX = Math.sin(i * 2.1 + elapsed * 0.20) * loosen * scale * 0.032;
      const offsetY = Math.cos(i * 1.7 - elapsed * 0.17) * loosen * scale * 0.025;
      ctx.fillStyle = `rgba(204,224,239,${(0.27 + front * 0.53) * fade})`;
      for (const p of dust) {
        orient(p.base, view);
        project(p.base, p, view);
        const size = (compact ? 0.55 : 0.68) * p.perspective;
        ctx.fillRect(p.x + offsetX * p.edge - size / 2, p.y + offsetY * p.edge - size / 2, size, size);
      }
    }
    ctx.restore();
    if (!ready) {
      ready = true;
      stage.classList.add('is-ready');
      canvas.style.opacity = '1';
      if (fallback) fallback.hidden = true;
      if (button) button.hidden = false;
    }
  }

  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, w < 500 ? 1.5 : 2);
    if (!w || !h || (width === w && height === h && dpr === ratio)) return;
    width = w; height = h; dpr = ratio;
    if (!grid.length || compact !== (width < 500)) {
      compact = width < 500;
      rows = compact ? 64 : 92; strands = compact ? 28 : 48;
      makeMesh();
    }
    scale = Math.min(width * 0.255, height * 0.375);
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }

  function tick(now) {
    frame = 0;
    if (!playing || !inView || document.hidden) { previous = 0; return; }
    const delta = previous ? now - previous : FRAME_INTERVAL;
    if (delta + 0.5 >= FRAME_INTERVAL) {
      const dt = Math.min(delta, 80) / 1000;
      followPointer(dt);
      elapsed += dt;
      previous = now;
      draw();
    }
    frame = requestAnimationFrame(tick);
  }
  function stop() { release(); if (frame) cancelAnimationFrame(frame); frame = 0; previous = 0; }
  function start() { if (!frame && playing && inView && !document.hidden) { previous = 0; frame = requestAnimationFrame(tick); } }

  button?.addEventListener('click', () => {
    playing = !playing; controls();
    if (playing) start(); else stop();
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else start(); });
  preference.addEventListener('change', () => {
    if (preference.matches) { playing = false; stop(); tiltX = tiltY = 0; controls(); draw(); }
  });
  if ('IntersectionObserver' in window) new IntersectionObserver(entries => {
    inView = entries[0].isIntersecting;
    if (inView) start(); else stop();
  }, { threshold: 0 }).observe(stage);
  if ('ResizeObserver' in window) new ResizeObserver(resize).observe(stage);
  window.addEventListener('resize', resize, { passive: true });
  resize(); controls(); start();
})();
