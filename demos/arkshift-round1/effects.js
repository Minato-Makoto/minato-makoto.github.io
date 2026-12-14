// Adapted from the local Arkshift v3 demo. See TRACE.md for sources.
function createFX(cfg, heroStageWrap) {
function hexToRgb01(hex) {
  const h = String(hex || '#e6192e').replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16) || 0xe6192e;
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

// =======================================================================
// 2. SAKUGA SPRING PHYSICS + HIGH-DPI CANVAS2D SAKUGA VFX ENGINE
//    (Adapted from finktheartist/sakuga-vfx & finktheartist/aura-clash-ui MIT)
// =======================================================================
// Canvas2D Sakuga VFX Engine (Crescent Energy Slash, Stepped-Leader Lightning, Star Glints, Sparks, Shockwaves)
const vfxCanvas = document.getElementById('sakuga-vfx-canvas');
const vfxCtx = vfxCanvas.getContext('2d');
const vfxItems = [];
let vfxDpr = 1;

function resizeVfxCanvas() {
  vfxDpr = Math.min(2, window.devicePixelRatio || 1);
  vfxCanvas.width = Math.floor(window.innerWidth * vfxDpr);
  vfxCanvas.height = Math.floor(window.innerHeight * vfxDpr);
}
resizeVfxCanvas();
window.addEventListener('resize', resizeVfxCanvas);

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

function drawStar4(c, x, y, rLong, rShort, rot = 0) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.beginPath();
  c.moveTo(0, -rLong);
  c.quadraticCurveTo(0, 0, rShort, 0);
  c.quadraticCurveTo(0, 0, 0, rLong);
  c.quadraticCurveTo(0, 0, -rShort, 0);
  c.quadraticCurveTo(0, 0, 0, -rLong);
  c.closePath();
  c.restore();
}

function buildFractalBolt(x1, y1, x2, y2, jag = 0.20, maxBranches = 4) {
  const L = Math.hypot(x2 - x1, y2 - y1) || 1;
  const branches = [];
  let branchCount = 0;
  function subdivide(ax, ay, bx, by, disp, depth, pts, level) {
    if (depth <= 0) { pts.push([bx, by]); return; }
    const dx = bx - ax, dy = by - ay;
    const segLen = Math.hypot(dx, dy) || 1;
    const nx = -dy / segLen, ny = dx / segLen;
    const off = (Math.random() - 0.5) * disp;
    const along = 0.42 + Math.random() * 0.16;
    const mx = ax + dx * along + nx * off;
    const my = ay + dy * along + ny * off;
    subdivide(ax, ay, mx, my, disp * 0.54, depth - 1, pts, level);
    if (level < 2 && depth >= 2 && branchCount < maxBranches && Math.random() < 0.3) {
      branchCount++;
      const baseAng = Math.atan2(by - ay, bx - ax);
      const forkAng = baseAng + (Math.random() < 0.5 ? -1 : 1) * rnd(0.35, 0.85);
      const forkLen = segLen * rnd(0.5, 0.9);
      const bPts = [[mx, my]];
      subdivide(mx, my, mx + Math.cos(forkAng) * forkLen, my + Math.sin(forkAng) * forkLen, disp * 0.55, depth - 1, bPts, level + 1);
      branches.push({ pts: bPts, level: level + 1 });
    }
    subdivide(mx, my, bx, by, disp * 0.54, depth - 1, pts, level);
  }
  const main = [[x1, y1]];
  subdivide(x1, y1, x2, y2, L * jag, 4, main, 0);
  return [{ pts: main, level: 0 }, ...branches];
}

const SakugaEngine = {
  add(dur, delay, draw) {
    vfxItems.push({ t0: performance.now() + delay, dur, draw });
  },

  // Tapered Crescent Energy Slash (Aura Clash tabs/toast signature!)
  slash(x1, y1, x2, y2, { dur = 320, bend = -44, width = 22, delay = 0 } = {}) {
    const mx = (x1 + x2) * 0.5, my = (y1 + y2) * 0.5;
    const dx = x2 - x1, dy = y2 - y1;
    const L = Math.hypot(dx, dy) || 1;
    const cx = mx + (-dy / L) * bend, cy = my + (dx / L) * bend;
    const ptAt = (u) => {
      const iu = 1 - u;
      return [iu * iu * x1 + 2 * iu * u * cx + u * u * x2, iu * iu * y1 + 2 * iu * u * cy + u * u * y2];
    };
    const normAt = (u) => {
      const tx = 2 * (1 - u) * (cx - x1) + 2 * u * (x2 - cx);
      const ty = 2 * (1 - u) * (cy - y1) + 2 * u * (y2 - cy);
      const tl = Math.hypot(tx, ty) || 1;
      return [-ty / tl, tx / tl];
    };
    const ribbon = (c, u0, u1, maxW, fill) => {
      const N = 18, top = [], bot = [];
      for (let i = 0; i <= N; i++) {
        const f = i / N, u = u0 + (u1 - u0) * f;
        const [px, py] = ptAt(u), [nx, ny] = normAt(u);
        const hw = maxW * Math.pow(Math.sin(f * Math.PI), 0.72) * (0.65 + 0.55 * f) * 0.5;
        top.push([px + nx * hw, py + ny * hw]);
        bot.push([px - nx * hw, py - ny * hw]);
      }
      c.beginPath();
      c.moveTo(top[0][0], top[0][1]);
      for (let i = 1; i < top.length; i++) c.lineTo(top[i][0], top[i][1]);
      for (let i = bot.length - 1; i >= 0; i--) c.lineTo(bot[i][0], bot[i][1]);
      c.closePath();
      c.fillStyle = fill;
      c.fill();
    };
    this.add(dur, delay, (c, k) => {
      const head = clamp(Math.pow(k * 1.45, 0.55), 0, 1);
      const tail = clamp((k - 0.16) / 0.84, 0, 1);
      if (head - tail < 0.02) return;
      const fade = k < 0.62 ? 1 : 1 - (k - 0.62) / 0.38;
      const w = width * (1 - k * 0.42);
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = fade * 0.38; ribbon(c, tail, head, w * 2.0, cfg.cCrimson);
      c.globalAlpha = fade * 0.95; ribbon(c, tail, head, w, cfg.cEmber);
      c.globalAlpha = fade;        ribbon(c, tail, head, w * 0.56, '#ffbe2e');
      c.globalAlpha = fade;        ribbon(c, tail, head, w * 0.28, '#ffffff');
      c.restore();
    });
  },

  // Stepped-Leader Plasma Lightning Bolt along Tether Lock!
  bolt(x1, y1, x2, y2, { dur = 290, width = 2.4, delay = 0 } = {}) {
    let paths = buildFractalBolt(x1, y1, x2, y2, 0.18, 4);
    let lastRe = 0;
    this.add(dur, delay, (c, k, T) => {
      if (T - lastRe > 75 && k > 0.2 && k < 0.72) {
        paths = buildFractalBolt(x1, y1, x2, y2, 0.2, 3);
        lastRe = T;
      }
      const a = k < 0.16 ? 1 : (k < 0.28 ? 0.32 : (k < 0.46 ? 0.95 : Math.max(0, 1 - (k - 0.46) / 0.54)));
      if (a <= 0.02) return;
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.lineCap = 'round';
      c.lineJoin = 'round';
      for (const [col, mw, al] of [[cfg.cCrimson, 4.2, 0.24], [cfg.cEmber, 1.9, 0.68], ['#ffffff', 0.75, 1.0]]) {
        c.strokeStyle = col;
        for (const { pts, level } of paths) {
          c.lineWidth = Math.max(0.5, width * mw * (level === 0 ? 1 : 0.48));
          c.globalAlpha = a * al;
          c.beginPath();
          c.moveTo(pts[0][0], pts[0][1]);
          for (let i = 1; i < pts.length; i++) c.lineTo(pts[i][0], pts[i][1]);
          c.stroke();
        }
      }
      if (k < 0.65) {
        const fs = (1 - k / 0.65) * a;
        for (const [ax, ay] of [[x1, y1], [x2, y2]]) {
          c.globalAlpha = fs * 0.85;
          c.fillStyle = cfg.cEmber;
          drawStar4(c, ax, ay, 13 * fs + 3, 3 * fs + 1, 0.25);
          c.fill();
          c.fillStyle = '#ffffff';
          drawStar4(c, ax, ay, 7 * fs + 2, 1.6 * fs + 0.6, 0.25);
          c.fill();
        }
      }
      c.restore();
    });
  },

  // Sakuga Faceted Sparks & Impact Glint
  sparks(x, y, { n = 14, speed = 240, dur = 440, delay = 0 } = {}) {
    const cols = [cfg.cEmber, '#ffbe2e', cfg.cIvory, cfg.cRift];
    const parts = Array.from({ length: n }, (_, i) => {
      const a = (i / n) * Math.PI * 2 + rnd(-0.25, 0.25);
      return { a, v: speed * rnd(0.45, 1.15), sz: rnd(2.5, 5.5), col: cols[i % cols.length] };
    });
    this.add(dur, delay, (c, k) => {
      const t = (k * dur) / 1000;
      const drag = (1 - Math.exp(-t * 4.2)) / 4.2;
      const sc = 1 - Math.pow(clamp((k - 0.45) / 0.55), 2);
      c.save();
      c.globalCompositeOperation = 'lighter';
      for (const p of parts) {
        const px = x + Math.cos(p.a) * p.v * drag;
        const py = y + Math.sin(p.a) * p.v * drag + 160 * t * t;
        const r = p.sz * sc;
        if (r < 0.3) continue;
        c.save();
        c.translate(px, py);
        c.rotate(p.a);
        c.fillStyle = p.col;
        c.beginPath();
        c.moveTo(r * 2.2, 0);
        c.lineTo(0, r * 0.65);
        c.lineTo(-r * 1.4, 0);
        c.lineTo(0, -r * 0.65);
        c.closePath();
        c.fill();
        c.restore();
      }
      c.restore();
    });
  },

  glint(x, y, { r = 34, dur = 280, delay = 0 } = {}) {
    this.add(dur, delay, (c, k) => {
      const s = Math.sin(k * Math.PI);
      if (s <= 0.02) return;
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.fillStyle = cfg.cEmber;
      c.globalAlpha = s * 0.7;
      drawStar4(c, x, y, r * 1.3 * s, r * 0.22 * s, 0.12);
      c.fill();
      c.fillStyle = '#ffffff';
      c.globalAlpha = s;
      drawStar4(c, x, y, r * 0.85 * s, r * 0.13 * s, 0.12);
      c.fill();
      c.restore();
    });
  },

  ring(x, y, { r0 = 30, r1 = 210, dur = 360, delay = 0 } = {}) {
    this.add(dur, delay, (c, k) => {
      const ease = 1 - Math.pow(1 - k, 3);
      const lw = 5.5 * (1 - k);
      if (lw < 0.25) return;
      c.save();
      c.globalCompositeOperation = 'lighter';
      c.beginPath();
      c.ellipse(x, y, r0 + (r1 - r0) * ease, (r0 + (r1 - r0) * ease) * 0.42, -0.08, 0, Math.PI * 2);
      c.strokeStyle = cfg.cEmber;
      c.lineWidth = lw + 2.5;
      c.globalAlpha = (1 - k) * 0.65;
      c.stroke();
      c.strokeStyle = cfg.cIvory;
      c.lineWidth = lw * 0.7;
      c.globalAlpha = 1 - k;
      c.stroke();
      c.restore();
    });
  }
};

function renderSakugaVfxFrame(nowMs) {
  if (vfxItems.length === 0) return;
  const T = cfg.onTwos ? Math.floor(nowMs / 83.333) * 83.333 : nowMs;
  vfxCtx.setTransform(vfxDpr, 0, 0, vfxDpr, 0, 0);
  vfxCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);

  for (let i = vfxItems.length - 1; i >= 0; i--) {
    const it = vfxItems[i];
    const k = (T - it.t0) / it.dur;
    if (k >= 1) {
      vfxItems.splice(i, 1);
      continue;
    }
    if (k >= 0) {
      it.draw(vfxCtx, k, T);
    }
  }
  if (vfxItems.length === 0) {
    vfxCtx.clearRect(0, 0, window.innerWidth, window.innerHeight);
  }
}

// =======================================================================
// 3. Shared AuraGL cel-fire for the hovered card and active Node HUD
//    (Sculpted 3-band anime cel-aura with dark-ink contour from aura-gl.js)
// =======================================================================
const auraCanvas = document.getElementById('main-aura-canvas');
const glAura = auraCanvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true })
            || auraCanvas.getContext('webgl', { alpha: true, premultipliedAlpha: true });
let auraSurge = 0;
const reduceMotion = {get matches(){return cfg.reduced}};
let auraTarget = null;
auraCanvas.hidden = true;

// Only one station can own the flame. Move its canvas with the card so
// the shader follows perspective, hover scaling and Studio adjustments.
function setAuraTarget(target) {
  if (auraTarget === target) return;
  auraTarget?.classList.remove('is-lit');
  ink.remove();
  auraTarget = target;
  auraCanvas.hidden = true;
  if (!target) return;
  if (target !== heroStageWrap) {
    target.classList.add('is-lit');
    auraSurge = 0.9;
  }
  target.prepend(auraCanvas);
}

// A second canvas can take over even after a WebGL context loss.
const ink=document.createElement('canvas');
ink.id='ink-aura';
ink.setAttribute('aria-hidden','true');
const brush=ink.getContext('2d');
function inkFire(now){
  const w=ink.clientWidth,h=ink.clientHeight;
  const dpr=Math.min(1.5,devicePixelRatio);
  if(ink.width!==Math.round(w*dpr)||ink.height!==Math.round(h*dpr)){
    ink.width=Math.round(w*dpr);ink.height=Math.round(h*dpr);
  }
  const c=brush,t=(cfg.onTwos?Math.floor(now*.012)/12:now/1000);
  const width=w-240,height=h-236;
  c.setTransform(dpr,0,0,dpr,0,0);
  c.clearRect(0,0,w,h);
  c.translate(120,132);
  const wave=(i,phase)=>.5+.28*Math.sin(i*2.17+phase*8)+.22*Math.cos(i*5.7-phase*13);
  c.globalAlpha=Math.min(1,cfg.auraIntensity);
  for(const [color,depth] of [['#0a0510',1.1],[cfg.cRift,1],[cfg.cCrimson,.79],[cfg.cIvory,.46]]){
    c.fillStyle=color;
    c.beginPath();
    c.moveTo(0,0);
    // Draw four continuous edges clockwise. Only the upper edge throws tall crests.
    for(let side=0;side<4;side++){
      c.save();
      c.translate(side===1||side===2?width:0,side>=2?height:0);
      c.rotate(side*Math.PI/2);
      const length=side%2?height:width, n=Math.ceil(length/(side===0?19:15)),s=length/n;
      const rise=side===0?cfg.auraHeight:side===2?6:12;
      for(let i=0;i<n;i++){
        const j=i+side*19,x=i*s;
        const peak=depth*(10+rise*wave(j,t)*Math.min(1.36,cfg.auraIntensity));
        const notch=depth*(5+rise*.28*wave(j+1,t));
        const tip=x+s*(.45+.54*Math.sin(t*7+j));
        c.bezierCurveTo(x+s*.42,-notch,x+s*.55,-peak*.78,tip,-peak);
        c.quadraticCurveTo(x+s*.92,-peak*.73,x+s,-notch);
      }
      c.restore();
    }
    c.closePath();c.fill();
  }
}

let drawAura = null;
function renderAura(nowMs) {
  if (!auraTarget) return;
  const enabled = cfg.auraIntensity > 0.01 && !document.body.classList.contains('viewing');
  const fallback = !drawAura || glAura.isContextLost();
  if (auraCanvas.hidden !== (fallback || !enabled)) auraCanvas.hidden = fallback || !enabled;
  if(ink.isConnected&&(!enabled||!fallback))ink.remove();
  if (!enabled) return;
  if (fallback) {
    if(!ink.isConnected)auraTarget.prepend(ink);
    inkFire(cfg.reduced?0:nowMs);
    return;
  }
  if (reduceMotion.matches) auraSurge = 0;
  drawAura(reduceMotion.matches ? 0 : nowMs);
}

if (glAura) {
  const vs = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;
  const fs = `
    precision highp float;
    varying vec2 vUv;
    uniform vec2 uRes;
    uniform float uTime;
    uniform float uLevel;
    uniform float uReach;
    uniform vec3 uOuter;
    uniform vec3 uMid;
    uniform vec3 uCore;

    vec3 mod289v3(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec2 mod289v2(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
    vec3 permute(vec3 x) { return mod289v3(((x * 34.0) + 1.0) * x); }

    float snoise(vec2 v) {
      const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
      vec2 i = floor(v + dot(v, C.yy));
      vec2 x0 = v - i + dot(i, C.xx);
      vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
      vec4 x12 = x0.xyxy + C.xxzz;
      x12.xy -= i1;
      i = mod289v2(i);
      vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
      vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
      m = m * m; m = m * m;
      vec3 x = 2.0 * fract(p * C.www) - 1.0;
      vec3 h = abs(x) - 0.5;
      vec3 ox = floor(x + 0.5);
      vec3 a0 = x - ox;
      m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
      vec3 g;
      g.x = a0.x * x0.x + h.x * x0.y;
      g.yz = a0.yz * x12.xz + h.yz * x12.yw;
      return 130.0 * dot(m, g);
    }

    float fbm2(vec2 p) {
      mat2 R = mat2(0.8, 0.6, -0.6, 0.8);
      float f = 0.64 * (snoise(p) * 0.5 + 0.5);
      p = R * p * 2.03 + vec2(11.3, 7.1);
      f += 0.36 * (snoise(p) * 0.5 + 0.5);
      return f;
    }

    float sdBox(vec2 p, vec2 b) {
      vec2 d = abs(p) - b;
      return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
    }

    void main() {
      if (uLevel <= 0.01) { gl_FragColor = vec4(0.0); return; }
      vec2 px = vec2(vUv.x * uRes.x, (1.0 - vUv.y) * uRes.y);
      vec2 center = vec2(uRes.x * 0.5, uRes.y * 0.5 + 14.0);
      vec2 halfBox = vec2(uRes.x * 0.5 - 120.0, uRes.y * 0.5 - 118.0);

      vec2 rel = px - center;
      float d = sdBox(rel, halfBox);
      if (d <= -2.0) { gl_FragColor = vec4(0.0); return; }

      // Subtractive canvas-edge taper so flame tongues always terminate organically inside bounds!
      float edgeMask = smoothstep(0.0, 48.0, px.x) * smoothstep(uRes.x, uRes.x - 48.0, px.x)
                     * smoothstep(0.0, 52.0, px.y) * smoothstep(uRes.y, uRes.y - 40.0, px.y);

      // Upward rising Sakuga cel-flames around perimeter (taller crown licks, tight crisp flanks)
      float topBias = smoothstep(halfBox.y * 0.9, -halfBox.y * 0.9, rel.y);
      float crownBoost = smoothstep(40.0, -halfBox.y * 0.7, rel.y) * (1.0 - smoothstep(halfBox.x * 0.7, halfBox.x * 1.15, abs(rel.x)));
      float reach = uReach * (0.38 + 0.62 * topBias + 0.35 * crownBoost) * min(1.5, uLevel);

      vec2 flowUv = vec2(rel.x * 0.017, rel.y * 0.020 + uTime * 1.55);
      float curl = snoise(flowUv * 0.85) * 0.38;
      float n = fbm2(flowUv + vec2(curl, 0.0));
      float licks = abs(snoise(flowUv * 1.9 + vec2(-curl, uTime * 0.45)));

      float normDist = max(0.0, d) / max(8.0, reach);
      float field = (1.0 - normDist) - (1.0 - n) * 0.54 - licks * 0.22;
      field -= (1.0 - edgeMask) * 0.95;

      float aa = 0.04;
      float body = smoothstep(-aa, aa, field);
      float inner = smoothstep(0.09 - aa, 0.09 + aa, field);

      float temp = clamp(field * 1.55 + (1.0 - normDist) * 0.42, 0.0, 1.0);
      float b1 = smoothstep(0.22, 0.28, temp);
      float b2 = smoothstep(0.54, 0.60, temp);
      float b3 = smoothstep(0.80, 0.86, temp);

      vec3 col = mix(uOuter * 0.68, uOuter, b1);
      col = mix(col, uMid, b2);
      col = mix(col, uCore, b3);
      // Crisp dark-ink anime contour around every flame tongue!
      col = mix(vec3(0.06, 0.02, 0.08), col, inner);

      float halo = exp(-max(0.0, -field) * 4.6) * (1.0 - smoothstep(0.0, reach * 1.25, max(0.0, d))) * 0.38 * edgeMask;
      float alpha = clamp(body + halo * (1.0 - body), 0.0, 1.0) * min(1.0, uLevel);
      vec3 outRgb = col * body + mix(uOuter, uMid, 0.4) * halo * (1.0 - body);
      gl_FragColor = vec4(outRgb, alpha);
    }
  `;
  const mk = (t, s) => { const sh = glAura.createShader(t); glAura.shaderSource(sh, s); glAura.compileShader(sh); return sh; };
  const prog = glAura.createProgram();
  glAura.attachShader(prog, mk(glAura.VERTEX_SHADER, vs));
  glAura.attachShader(prog, mk(glAura.FRAGMENT_SHADER, fs));
  glAura.linkProgram(prog);
  glAura.useProgram(prog);

  const buf = glAura.createBuffer();
  glAura.bindBuffer(glAura.ARRAY_BUFFER, buf);
  glAura.bufferData(glAura.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), glAura.STATIC_DRAW);
  const aPos = glAura.getAttribLocation(prog, 'aPos');
  glAura.enableVertexAttribArray(aPos);
  glAura.vertexAttribPointer(aPos, 2, glAura.FLOAT, false, 0, 0);

  const uRes = glAura.getUniformLocation(prog, 'uRes');
  const uTime = glAura.getUniformLocation(prog, 'uTime');
  const uLevel = glAura.getUniformLocation(prog, 'uLevel');
  const uReach = glAura.getUniformLocation(prog, 'uReach');
  const uOuter = glAura.getUniformLocation(prog, 'uOuter');
  const uMid = glAura.getUniformLocation(prog, 'uMid');
  const uCore = glAura.getUniformLocation(prog, 'uCore');

  if (glAura.getProgramParameter(prog, glAura.LINK_STATUS)) drawAura = (nowMs) => {
    const cw = auraCanvas.clientWidth || 700;
    const ch = auraCanvas.clientHeight || 520;
    const dpr = Math.min(1.75, window.devicePixelRatio || 1);
    const W = Math.round(cw * dpr), H = Math.round(ch * dpr);
    if (auraCanvas.width !== W || auraCanvas.height !== H) {
      auraCanvas.width = W;
      auraCanvas.height = H;
    }
    glAura.viewport(0, 0, W, H);
    const T = cfg.onTwos ? Math.floor(nowMs / 83.333) * 83.333 : nowMs;
    auraSurge *= 0.93;

    glAura.uniform2f(uRes, cw, ch);
    glAura.uniform1f(uTime, T * 0.001);
    glAura.uniform1f(uLevel, cfg.auraIntensity + auraSurge * 0.95);
    glAura.uniform1f(uReach, cfg.auraHeight + auraSurge * 24);
    glAura.uniform3fv(uOuter, hexToRgb01(cfg.cRift));
    glAura.uniform3fv(uMid, hexToRgb01(cfg.cCrimson));
    glAura.uniform3fv(uCore, hexToRgb01(cfg.cIvory));
    glAura.drawArrays(glAura.TRIANGLES, 0, 6);
  };
}

// =======================================================================

  function cancel() {
    vfxItems.length=0;
    vfxCtx.clearRect(0,0,vfxCanvas.width,vfxCanvas.height);
    setAuraTarget(null);
  }
  function frame(now) {
    renderAura(now);
    if (!cfg.reduced) renderSakugaVfxFrame(now);
  }
  return {frame, cancel, light:setAuraTarget, ...SakugaEngine};
}
