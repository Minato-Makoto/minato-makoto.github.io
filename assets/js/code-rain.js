// One projected glyph field, shared between the start screen and station 00.
(() => {
  'use strict';
  const body = document.body;
  if (body.dataset.sceneState !== '3d') return;
  const gate = document.querySelector('#intro-gate .rain-field');
  const profile = document.querySelector('#profile-cover .rain-field');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // Pre-render the glyphs and the luminous tips. No font rasterization in the loop.
  const glyphs = '01ARKSHIFT25789<>+=:ΣΔΩπλΨϜ∴イウエオカキサシスナホマミラリルレロワヲン';
  const colors = ['#ff1947', '#ff516a', '#ad69ff', '#ffba74', '#fff4eb'];
  const tile = 40;
  const atlas = document.createElement('canvas');
  atlas.width = glyphs.length * tile;
  atlas.height = colors.length * tile;
  const ink = atlas.getContext('2d');
  ink.font = 'bold 28px Consolas, "Yu Gothic", monospace';
  ink.textAlign = 'center';
  ink.textBaseline = 'middle';
  colors.forEach((color, row) => {
    ink.fillStyle = color;
    ink.shadowColor = row === 4 ? '#ff3557' : color;
    ink.shadowBlur = row === 4 ? 8 : 3;
    for (let i = 0; i < glyphs.length; i++) {
      ink.fillText(glyphs[i], (i + .5) * tile, (row + .52) * tile);
    }
  });

  let width, height, surface, frame = 0, last = 0, elapsed = 0;
  let targetX = 0, targetY = 0, eyeX = 0, eyeY = 0;
  const streams = [];
  const isReduced = () => body.dataset.motion === 'reduced';

  function fit() {
    if (!surface) return;
    width = surface.clientWidth;
    height = surface.clientHeight;
    if (!width || !height) return;
    const ratio = Math.min(devicePixelRatio, 2, Math.sqrt(3000000 / (width * height)));
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    const rand = window.PortfolioData.createSeededRandom(29031997);
    streams.length = 0;
    // Camera looks down -Z. At unit depth one world unit projects to one CSS px.
    // Distribute columns across each depth slice, including overscan for parallax.
    const pitch = Math.min(20, Math.max(13, height / 50));
    for (const depth of [1.95, 1.18, .74]) {
      const count = Math.ceil((width + 100) * depth / (pitch * 1.33));
      for (let i = 0; i < count; i++) {
        const z = depth * (.89 + rand() * .22);
        const step = pitch / z;
        const length = Math.floor(9 + rand() * 21);
        const span = height + step * (length + 5);
        streams.push({
          x: ((i + rand() * .76) / count - .5) * (width + 100) * z,
          z, step, span, length, start: rand() * span,
          rate: 5 + rand() * 7,
          color: rand() < .26 ? 2 : rand() < .08 ? 3 : rand() < .62 ? 0 : 1,
          seed: Math.floor(rand() * 65536),
          gain: Math.min(1, (.50 + rand() * .48) / z)
        });
      }
    }
    draw();
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    const drift = isReduced() ? 0 : 7 * Math.sin(elapsed * .42);
    for (let i = 0; i < streams.length; i++) {
      const s = streams[i];
      const x = width / 2 + (s.x - eyeX - drift) / s.z;
      if (x < -s.step || x > width + s.step) continue;
      const progress = (s.start + elapsed * s.rate * s.step) % s.span;
      const head = Math.floor(progress / s.step);
      const size = s.step * 1.22;
      for (let j = 0; j < s.length; j++) {
        const row = head - j;
        const y = row * s.step - eyeY / s.z - size;
        if (y > height) continue;
        if (y < -size) break;
        // Stable cells behind the bright leading edge, with staggered mutations.
        const key = Math.imul(row + s.seed, 2654435761) >>> 0;
        const tick = Math.floor(elapsed * (j === 0 ? 14 : 1.3) + (key & 255) / 256);
        const letter = (key + tick * 13) % glyphs.length;
        const fade = 1 - j / s.length;
        ctx.globalAlpha = j === 0 ? Math.min(1, s.gain * 1.35) : s.gain * fade * fade;
        ctx.drawImage(atlas, letter * tile, (j === 0 ? 4 : s.color) * tile,
          tile, tile, x - size * .5, y, size, size);
      }
    }
  }

  function animate(now) {
    frame = requestAnimationFrame(animate);
    if (now - last < 1000 / 32) return;
    const dt = Math.min(.1, (now - last) / 1000);
    last = now;
    elapsed += dt;
    const ease = 1 - Math.exp(-5 * dt);
    eyeX += (targetX - eyeX) * ease;
    eyeY += (targetY - eyeY) * ease;
    draw();
  }

  const resize = new ResizeObserver(() => {
    if (surface && (width !== surface.clientWidth || height !== surface.clientHeight)) fit();
  });
  function sync() {
    const next = body.dataset.intro === 'open' ? gate :
      body.hasAttribute('data-profile') && body.dataset.mode === 'node' ? profile : null;
    if (next !== surface) {
      resize.disconnect();
      canvas.remove();
      surface = next;
      if (surface) {
        surface.append(canvas);
        resize.observe(surface);
        fit();
      } else {
        canvas.width = canvas.height = 0;
        streams.length = 0;
      }
    }
    const paused = !surface || isReduced() || document.hidden ||
      body.classList.contains('viewing');
    if (paused && frame) {
      cancelAnimationFrame(frame);
      frame = 0;
      if (surface && width && height) draw();
    } else if (!paused && !frame) {
      last = performance.now();
      frame = requestAnimationFrame(animate);
    }
  }

  window.addEventListener('pointermove', e => {
    if (!frame || e.pointerType === 'touch') return;
    targetX = (e.clientX / innerWidth - .5) * 58;
    targetY = (e.clientY / innerHeight - .5) * 22;
  }, { passive: true });
  new MutationObserver(sync).observe(body, {
    attributeFilter: ['data-profile', 'data-mode', 'data-intro', 'data-motion', 'class']
  });
  document.addEventListener('visibilitychange', sync);
  sync();
})();
