/* =========================================================================
   MINATO MAKOTO — PRODUCTION ARKSHIFT × P3R × LIVING 3D SCENE ENGINE
   Architecture:
   - CSS3D Tactical Circuit Map (13 Crawlable Station Cards + 45° Routes)
   - 39mm Normal-Lens Optical Perspective (d = 1600px) & Aerial Intro Dolly-In
   - Tactical Role/Category Constellation Filter & Origin Hub 00 Recenter
   - Plumb (0° Tilt) Hero Main Stage + Inward-Tilted 2.5D Left & Right Wings
   - Bidirectional Rail Radar Preview & Visibility-Aware Frame Loop
   - Canonical History & Google Video / Profile Watch-Page Indexing Compliance
   Exports: window.SceneEngine
   ========================================================================= */
(function (global) {
  'use strict';

  const Data = global.PortfolioData;
  const FXLib = global.ArkshiftFX;
  const TextFX = global.TextFX;
  const SubHud = global.SubHudController;

  const $ = (id) => document.getElementById(id);
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * clamp(t, 0, 1)));
  const easeInCubic = (t) => Math.pow(clamp(t, 0, 1), 3);

  function canInitializeScene() {
    if (!Data || !FXLib || !SubHud || !global.PortfolioRoutes) return false;
    try {
      const params = new URLSearchParams(global.location.search || '');
      if (params.get('scene') === 'fallback') return false;
    } catch {
      // Ignore query parse error
    }
    if (typeof CSS !== 'undefined' && typeof CSS.supports === 'function') {
      if (!CSS.supports('transform', 'perspective(1000px) rotateY(15deg)')) {
        return false;
      }
    }
    return Boolean(
      $('viewport') &&
      $('plane') &&
      $('routes') &&
      $('cards') &&
      $('detail') &&
      $('hero') &&
      $('dossier') &&
      $('chat-dock')
    );
  }

  if (!canInitializeScene()) {
    document.body.dataset.sceneState = 'fallback';
    return;
  }

  const {
    SITE,
    NODES,
    DEFAULT_POINTS,
    MAP_EDGES,
    OUTBOUND_ARMS,
    SAVED_LAYOUT,
    escapeHtml,
    getNodeById,
    getNodeIndexById,
    getNodeIndexBySlug,
    buildStillHTML,
    renderLeftWingData,
    renderMainMediaSheetHTML
  } = Data;

  const narrowQuery = global.matchMedia('(max-width: 960px)');

  const layout = {
    refViewport: { ...SAVED_LAYOUT.refViewport },
    cards: Object.fromEntries(
      Object.entries(SAVED_LAYOUT.cards).map(([k, v]) => [k, { ...v }])
    ),
    scene: {
      ...SAVED_LAYOUT.scene,
      reduced: document.body.dataset.motion === 'reduced'
    },
    hud: { ...SAVED_LAYOUT.hud }
  };

  const scene = layout.scene;
  const hud = layout.hud;

  const xRange = Math.max(1300, ...DEFAULT_POINTS.map(([x]) => Math.abs(x - 800) + 390));
  const yRange = Math.max(840, ...DEFAULT_POINTS.map(([, y]) => Math.abs(y - 450) + 310));
  const zoomMin = Math.max(0.01, Math.min(0.38, Math.floor(40000 / Math.max(xRange, yRange * 1.8)) / 100));
  const zoomMax = 3;

  const viewportEl = $('viewport');
  const planeEl = $('plane');
  const routesSvgEl = $('routes');
  const cardsHostEl = $('cards');
  const detailEl = $('detail');
  const tethersSvgEl = $('tethers');
  const heroEl = $('hero');
  const dossierEl = $('dossier');
  const chatDockEl = $('chat-dock');
  const mediaEl = $('media');
  const mediaBodyEl = $('media-body');
  const shutterSeamEl = $('media-shutter-seam');
  const closeMediaBtn = $('close-media');
  const playBtn = $('play');
  const railEl = $('rail');
  const railPreviewEl = $('rail-preview');
  const prevBtn = $('btn-prev-node');
  const nextBtn = $('btn-next-node');
  const brandLink = $('brand');
  const backOverviewLink = $('btn-overview-mode');
  const mapFilterBarEl = $('map-filter-bar');
  const focusHubBtn = $('btn-focus-hub');
  const crownNode00Icon = $('crown-node00-icon');

  const wingVessels = {
    left: {
      panel: dossierEl,
      vessel: $('left-wipe-vessel'),
      laser: $('left-laser-edge'),
      glitch: $('left-glitch-slices')
    },
    right: {
      panel: chatDockEl,
      vessel: $('right-wipe-vessel'),
      laser: $('right-laser-edge'),
      glitch: $('right-glitch-slices')
    }
  };

  const fx = FXLib.createFX(scene, heroEl);
  const heroSpringScale = new FXLib.Spring(1, 380, 23);
  const heroSpringY = new FXLib.Spring(0, 380, 23);

  const initialIntroVeiled = document.body.dataset.intro === 'open';

  const state = {
    active: -1,
    hover: -1,
    mapFilter: 'all',
    introVeiled: initialIntroVeiled,
    arrivedNodeId: null,
    playingNodeId: null,
    stageMoving: false,
    tetherPhase: 'HIDDEN',
    fit: 1,
    ui: 1,
    hudRx: 1,
    hudRy: 1,
    hudR: 1,
    tx: 0,
    ty: 0,
    px: 0,
    py: 0,
    zoom: initialIntroVeiled && !scene.reduced ? scene.zoom * 0.72 : scene.zoom,
    pitch: initialIntroVeiled && !scene.reduced ? 20.5 : scene.pitch,
    roll: initialIntroVeiled && !scene.reduced ? -4.2 : scene.roll,
    camX: scene.x,
    camY: scene.y,
    transition: null,
    shutter: null,
    dragging: null,
    blockClick: false
  };

  const cards = [];
  const ticks = [];
  const routes = [];
  const stateListeners = [];
  let tetherLinks = [];

  const pad2 = (n) => String(n).padStart(2, '0');
  const pointAt = (i) => layout.cards[NODES[i].id];

  function isOverlayBlockingScene() {
    return document.body.dataset.intro === 'open' || $('bp-viewer').open;
  }

  function notifyStateListeners() {
    for (let i = 0; i < stateListeners.length; i++) {
      try {
        stateListeners[i](state.active, state.mapFilter);
      } catch {
        // Ignore subscriber error
      }
    }
  }

  function svgEl(tag, attrs, host) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    host.appendChild(el);
    return el;
  }

  // Missing image fallback -> Arkshift mark.svg
  document.addEventListener(
    'error',
    (ev) => {
      const img = ev.target;
      if (img instanceof HTMLImageElement && img.hasAttribute('data-code')) {
        img.removeAttribute('data-code');
        img.src = '/assets/images/arkshift/mark.svg';
      }
    },
    true
  );

  function chamferRoute(ax, ay, bx, by) {
    const dx = bx - ax;
    const dy = by - ay;
    const cut = Math.min(Math.abs(dx), Math.abs(dy));
    const x = (dx - Math.sign(dx) * cut) * 0.5;
    const y = (dy - Math.sign(dy) * cut) * 0.5;
    return `M${ax} ${ay}L${ax + x} ${ay + y}L${bx - x} ${by - y}L${bx} ${by}`;
  }

  function tetherRoute(ax, ay, bx, by, side) {
    const dir = side === 'left' ? -1 : 1;
    const span = (bx - ax) * dir;
    if (span <= 20) {
      return { d: chamferRoute(ax, ay, bx, by), jx: (ax + bx) * 0.5, jy: (ay + by) * 0.5 };
    }
    const stub = Math.min(24 * Math.max(0.62, state.hudR), span * 0.24);
    const sx = ax + dir * stub;
    const ex = bx - dir * stub;
    const mid = chamferRoute(sx, ay, ex, by).replace(/^M/, 'L');
    return {
      d: `M${ax.toFixed(1)} ${ay.toFixed(1)}${mid}L${bx.toFixed(1)} ${by.toFixed(1)}`,
      jx: (sx + ex) * 0.5,
      jy: (ay + by) * 0.5
    };
  }

  function isPlainLeftClick(ev) {
    return ev.button === 0 && !ev.metaKey && !ev.ctrlKey && !ev.shiftKey && !ev.altKey;
  }

  function showRailPreview(html) {
    if (!railPreviewEl || narrowQuery.matches) return;
    if (!html) {
      railPreviewEl.hidden = true;
      railPreviewEl.innerHTML = '';
      return;
    }
    railPreviewEl.innerHTML = html;
    railPreviewEl.hidden = false;
  }

  function formatStationPreviewHTML(idx, prefix = '') {
    if (idx < 0 || idx >= NODES.length) {
      return `<em>↙</em><strong>Về Bản đồ toàn cảnh</strong><span>13 TRẠM</span>`;
    }
    const n = NODES[idx];
    const lead = prefix ? `${escapeHtml(prefix)} ${escapeHtml(n.code)}` : escapeHtml(n.code);
    return `<em>${lead}</em><strong>${escapeHtml(n.title)}</strong><span>${escapeHtml(n.shortCategory)} · ${escapeHtml(n.year)} · ${escapeHtml(n.mediaBadge)}</span>`;
  }

  function buildMapAndTethers() {
    let markers = '';
    for (let y = -950; y <= 1850; y += 100) {
      for (let x = -1350; x <= 2950; x += 100) {
        markers += `M${x - 4} ${y}h8m-4 -4v8`;
      }
    }
    svgEl('path', { d: markers, stroke: '#ffcae14a', 'stroke-width': 1.25 }, routesSvgEl);

    const tracks = [
      ...MAP_EDGES,
      ...OUTBOUND_ARMS.map(([a, dx, dy]) => [a, null, dx, dy]),
      [3, null, -1, 0],
      [1, null, 1, 0]
    ];

    tracks.forEach(([a, b, dx, dy], idx) => {
      const wire = svgEl('path', { class: 'wire' }, routesSvgEl);
      const packet = svgEl('path', { class: 'packet' }, routesSvgEl);
      packet.style.animationDelay = `${(-idx * 0.37).toFixed(2)}s`;
      if (b === null) {
        wire.classList.add('outbound');
        packet.classList.add('outbound');
      }
      const joint = svgEl('path', { class: 'junction', d: 'M0 -6 L6 0 L0 6 L-6 0 Z' }, routesSvgEl);
      routes.push({ a, b, pair: [wire, packet], dx, dy, joint });
    });

    const existingCards = Array.from(cardsHostEl.querySelectorAll('.card'));
    const existingTicks = Array.from(railEl.querySelectorAll('.rail-tick'));

    NODES.forEach((node, idx) => {
      let card = existingCards[idx];
      if (!card) {
        card = document.createElement('a');
        card.className = `card${idx === 0 ? ' hub' : ''}`;
        card.href = node.permalink;
        card.dataset.nodeId = node.id;
        card.dataset.index = String(idx);
        card.dataset.group = node.group;
        card.dataset.mediaKind = node.mediaType;
        card.setAttribute('aria-label', `${node.code} ${node.title}`);
        const hubIcon = idx === 0
          ? '<img class="hub-strip-icon" src="/assets/images/arkshift/node-00-icon.svg" alt="" width="16" height="16" draggable="false">'
          : '';
        card.innerHTML =
          `<span class="chassis">` +
          `<span class="strip"><em>${escapeHtml(node.code)}</em>${hubIcon}${escapeHtml(node.shortCategory)}</span>` +
          `<span class="still">${buildStillHTML(node)}<span class="card-kind-pill${node.mediaType === 'sheet' ? ' is-sheet' : ''}">${escapeHtml(node.mediaBadge)}</span></span>` +
          `<span class="date">${escapeHtml(node.year)}</span>` +
          `<span class="name">${escapeHtml(node.title)}</span>` +
          `</span>`;
        cardsHostEl.appendChild(card);
      }

      card.addEventListener('pointerenter', () => {
        if (state.active < 0 && !state.dragging) highlightCard(idx);
      });
      card.addEventListener('pointerleave', () => {
        if (state.active < 0 && state.hover === idx && !state.dragging) highlightCard(-1);
      });
      card.addEventListener('focus', () => {
        if (card.matches(':focus-visible') && state.active < 0) highlightCard(idx);
      });
      card.addEventListener('blur', () => {
        if (state.active < 0 && state.hover === idx) highlightCard(-1);
      });
      card.addEventListener('click', (ev) => {
        if (!isPlainLeftClick(ev)) return;
        ev.preventDefault();
        if (!state.blockClick) {
          goToStation(node.id, { historyMode: 'push' });
        }
      });
      cards.push(card);

      let tick = existingTicks[idx];
      if (!tick) {
        tick = document.createElement('a');
        tick.className = `rail-tick${idx === 0 ? ' rail-hub' : ''}`;
        tick.href = node.permalink;
        tick.dataset.nodeId = node.id;
        tick.dataset.index = String(idx);
        tick.title = `${node.code} · ${node.title}`;
        tick.setAttribute('aria-label', `${node.code} ${node.title}`);
        tick.textContent = node.code;
        railEl.appendChild(tick);
      }

      // Bidirectional Rail <-> Map Radar Highlight & Station Preview Pill
      const onTickPreviewIn = () => {
        showRailPreview(formatStationPreviewHTML(idx));
        if (state.active < 0 && !state.dragging) {
          highlightCard(idx);
        }
      };
      const onTickPreviewOut = () => {
        showRailPreview('');
        if (state.active < 0 && state.hover === idx && !state.dragging) {
          highlightCard(-1);
        }
      };

      tick.addEventListener('pointerenter', onTickPreviewIn);
      tick.addEventListener('pointerleave', onTickPreviewOut);
      tick.addEventListener('focus', () => {
        if (tick.matches(':focus-visible')) onTickPreviewIn();
      });
      tick.addEventListener('blur', onTickPreviewOut);

      tick.addEventListener('click', (ev) => {
        if (!isPlainLeftClick(ev)) return;
        ev.preventDefault();
        showRailPreview('');
        goToStation(node.id, { historyMode: 'push' });
      });
      ticks.push(tick);
    });

    tetherLinks = ['left', 'right'].map((side) => {
      const glow = svgEl('path', { class: 'tether-glow', pathLength: 1 }, tethersSvgEl);
      const ghost = svgEl('path', { class: 'tether-ghost', pathLength: 1 }, tethersSvgEl);
      const wave = svgEl('path', { stroke: 'var(--red)', 'stroke-width': 4.5, fill: 'none', pathLength: 1 }, tethersSvgEl);
      const core = svgEl('path', { stroke: 'var(--paper)', 'stroke-width': 1.9, fill: 'none', pathLength: 1 }, tethersSvgEl);
      const pulse = svgEl('path', { class: 'tether-pulse' }, tethersSvgEl);
      const elbow = svgEl('path', { class: 'tether-elbow', d: 'M0 -4.5 L4.5 0 L0 4.5 L-4.5 0 Z' }, tethersSvgEl);
      const head = svgEl('circle', { r: 5.5, fill: 'var(--paper)' }, tethersSvgEl);
      return {
        side,
        glow,
        ghost,
        wave,
        core,
        pulse,
        elbow,
        head,
        src: side === 'left' ? $('main-socket-left') : $('main-socket-right'),
        dst: side === 'left' ? $('left-wing-socket') : $('right-wing-socket')
      };
    });
  }

  function setMapFilter(groupId = 'all') {
    const valid = ['all', 'dossier', 'producer', 'postvfx', 'brand'].includes(groupId) ? groupId : 'all';
    state.mapFilter = valid;

    if (mapFilterBarEl) {
      mapFilterBarEl.querySelectorAll('.filter-pill').forEach((btn) => {
        const active = btn.getAttribute('data-filter') === valid;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      });
    }

    cards.forEach((card, idx) => {
      const match = valid === 'all' || NODES[idx].group === valid;
      card.classList.toggle('is-filter-match', valid !== 'all' && match);
      card.classList.toggle('is-filter-dim', valid !== 'all' && !match);
    });

    for (const { a, b, pair, joint } of routes) {
      if (valid === 'all') {
        pair[0].classList.remove('filter-hot', 'filter-dim');
        pair[1].classList.remove('filter-dim');
        joint.classList.remove('filter-dim');
        continue;
      }
      const matchA = NODES[a] && NODES[a].group === valid;
      const matchB = b !== null && NODES[b] && NODES[b].group === valid;
      const bothMatch = matchA && matchB;
      const eitherMatch = matchA || (b !== null ? matchB : false);
      pair[0].classList.toggle('filter-hot', bothMatch);
      pair[0].classList.toggle('filter-dim', !eitherMatch);
      pair[1].classList.toggle('filter-dim', !eitherMatch);
      joint.classList.toggle('filter-dim', !eitherMatch);
    }

    syncChromeNavigation();
    notifyStateListeners();
  }

  function placeCardsAndRoutes() {
    cards.forEach((card, i) => {
      const pt = pointAt(i);
      card.style.left = `${pt.x}px`;
      card.style.top = `${pt.y}px`;
      card.style.setProperty('--width', `${pt.width}px`);
      card.style.setProperty('--scale', String(pt.scale * scene.size));
    });

    for (const { a, b, pair, dx, dy, joint } of routes) {
      const u = pointAt(a);
      let d;
      let mx;
      let my;
      if (b === null) {
        mx = u.x + dx * (dy ? 182 : 234);
        my = u.y + (dx ? 0 : dy * 150);
        const bevel = dx * dy ? 120 : 0;
        d = `M${u.x} ${u.y}L${mx} ${my}l${dx * bevel} ${dy * bevel}l${dx * 2800} ${dx ? 0 : dy * 2000}`;
      } else {
        const v = pointAt(b);
        d = chamferRoute(u.x, u.y, v.x, v.y);
        mx = (u.x + v.x) * 0.5;
        my = (u.y + v.y) * 0.5;
      }
      pair[0].setAttribute('d', d);
      pair[1].setAttribute('d', d);
      joint.setAttribute('transform', `translate(${mx} ${my})`);
    }
  }

  function updateZoomHud() {
    const magEl = $('magnification');
    if (magEl) magEl.textContent = `${Math.round(scene.zoom * 100)}%`;
    const zOut = $('zoom-out');
    const zIn = $('zoom-in');
    if (zOut) zOut.disabled = scene.zoom <= zoomMin;
    if (zIn) zIn.disabled = scene.zoom >= zoomMax;
  }

  function applyLayout() {
    const vw = global.innerWidth || 1440;
    const vh = global.innerHeight || 900;
    state.fit = Math.min((vw - 48) / 1680, (vh - 104) / 926);
    state.hudRx = vw / (layout.refViewport.width || 2552);
    state.hudRy = vh / (layout.refViewport.height || 1320);
    state.hudR = Math.min(state.hudRx, state.hudRy);
    state.ui = (layout.refViewport.ui || 1.35) * state.hudR;

    const css = document.body.style;
    const write = (k, v) => css.setProperty(`--${k}`, String(v));

    write('ui', state.ui.toFixed(5));
    for (const [k, v] of Object.entries(hud)) {
      if (k === 'hudScale') continue;
      if (k.endsWith('Scale')) {
        write(k, k === 'mainScale' ? v : (v * hud.hudScale).toFixed(4));
      } else if (k.endsWith('Ry') || k.endsWith('Rz')) {
        write(k, `${v}deg`);
      } else if (k === 'socketY') {
        write(k, `${v}%`);
      } else if (k.endsWith('X')) {
        write(k, `${(v * state.hudRx).toFixed(2)}px`);
      } else if (k.endsWith('Y')) {
        write(k, `${(v * state.hudR).toFixed(2)}px`);
      } else {
        write(k, `${v}px`);
      }
    }

    write('red', scene.cCrimson);
    write('hot', scene.cEmber);
    write('violet', scene.cRift);
    write('paper', scene.cIvory);
    write('dim', scene.dim);
    write('blur', `${scene.blur}px`);

    placeCardsAndRoutes();
    updateZoomHud();

    if (state.active >= 0 && !state.transition) {
      drawTethers(1, false);
    }
  }

  function highlightCard(idx) {
    state.hover = idx;
    fx.light(idx >= 0 ? cards[idx] : null);
    for (const { a, b, pair, joint } of routes) {
      const isHot = a === idx || b === idx;
      pair[0].classList.toggle('hot', isHot);
      pair[1].classList.toggle('hot', isHot);
      joint.classList.toggle('hot', isHot);
    }
    syncChromeNavigation();
  }

  function syncChromeNavigation() {
    const idx = state.active >= 0 ? state.active : state.hover;
    ticks.forEach((t, i) => t.classList.toggle('active', i === idx));
    cards.forEach((c, i) => c.classList.toggle('is-active', i === state.active));

    if (idx >= 0 && railEl && ticks[idx]) {
      const item = ticks[idx];
      if (
        item.offsetLeft < railEl.scrollLeft ||
        item.offsetLeft + item.offsetWidth > railEl.scrollLeft + railEl.clientWidth
      ) {
        railEl.scrollLeft = item.offsetLeft - (railEl.clientWidth - item.offsetWidth) * 0.5;
      }
    }

    if (prevBtn) prevBtn.disabled = state.active < 0;
    if (nextBtn) nextBtn.disabled = state.active === NODES.length - 1;

    const levelEl = $('level');
    const counterEl = $('counter');
    const bleedEl = $('bleed');
    const captionEl = $('caption');

    if (levelEl) {
      levelEl.textContent = state.active < 0 ? 'BẢN ĐỒ' : state.active === 0 ? 'HỒ SƠ' : NODES[state.active].id === 'blueprint-node' ? 'BLUEPRINT' : 'TÁC PHẨM';
    }
    if (counterEl) {
      counterEl.textContent =
        state.active < 0
          ? `${NODES.length} TRẠM`
          : state.active === 0
            ? '00'
            : `${pad2(state.active)} / ${pad2(NODES.length - 1)}`;
    }
    if (bleedEl) {
      bleedEl.textContent = state.active < 0 ? 'ARKSHIFT' : pad2(state.active);
    }
    if (captionEl && captionEl.firstElementChild && captionEl.lastElementChild) {
      captionEl.firstElementChild.textContent = idx < 0 ? 'CHỌN TÁC PHẨM' : NODES[idx].title;
      captionEl.lastElementChild.textContent =
        state.active >= 0
          ? 'Cuộn / ← →  Chuyển trạm   ·   Esc  Quay lại'
          : idx < 0
            ? 'Cuộn để zoom · Kéo để di chuyển · Lọc theo vai trò phía trên'
            : `${NODES[idx].code} · ${NODES[idx].shortCategory} (${NODES[idx].year}) · Click để mở`;
    }
  }

  function centerOf(el) {
    const r = el.getBoundingClientRect();
    return [r.left + r.width * 0.5, r.top + r.height * 0.5];
  }

  // Batched DOM reads before SVG writes (living-3d compositor discipline)
  function drawTethers(progress, fireBolt = false) {
    const p = clamp(progress, 0, 1);
    state.tetherPhase = p <= 0 ? 'HIDDEN' : p >= 1 ? 'CONNECTED' : 'CONNECTING';
    if (narrowQuery.matches) return;

    const endpoints = [];
    for (let i = 0; i < tetherLinks.length; i++) {
      const link = tetherLinks[i];
      if (!link.src || !link.dst) {
        endpoints.push(null);
      } else {
        endpoints.push([centerOf(link.src), centerOf(link.dst)]);
      }
    }

    for (let i = 0; i < tetherLinks.length; i++) {
      const link = tetherLinks[i];
      const coords = endpoints[i];
      if (!coords) continue;
      const [[x, y], [u, v]] = coords;
      const { d: path, jx, jy } = tetherRoute(x, y, u, v, link.side);

      for (const seg of [link.glow, link.ghost, link.wave, link.core]) {
        seg.setAttribute('d', path);
        seg.style.strokeDasharray = '1';
        seg.style.strokeDashoffset = String((1 - p).toFixed(4));
        seg.style.opacity = p <= 0.001 ? '0' : '1';
      }

      link.pulse.setAttribute('d', path);
      link.pulse.style.display = p >= 0.995 && !scene.reduced ? '' : 'none';

      link.elbow.setAttribute('transform', `translate(${jx.toFixed(1)} ${jy.toFixed(1)})`);
      link.elbow.style.display = p >= 0.52 ? '' : 'none';

      const showHead = p > 0.01 && p < 0.995;
      link.head.style.display = showHead ? '' : 'none';
      if (showHead) {
        try {
          const total = link.core.getTotalLength();
          const pt = link.core.getPointAtLength(total * p);
          link.head.setAttribute('cx', pt.x.toFixed(1));
          link.head.setAttribute('cy', pt.y.toFixed(1));
        } catch {
          link.head.style.display = 'none';
        }
      }

      if (fireBolt && !scene.reduced) {
        fx.bolt(x, y, u, v, { dur: 235, width: 2.3 });
        fx.sparks(u, v, { n: 10, speed: 215, dur: 300 });
        fx.glint(u, v, { r: 28, dur: 220 });
      }
    }
  }

  // Digital Laser Blade Wipe + Chromatic Glitch on Both 2.5D Wings
  function applyWingWipe(progress, showGlitch = false) {
    const p = clamp(progress, 0, 1);
    if (narrowQuery.matches || p >= 0.999) {
      for (const side of ['left', 'right']) {
        const w = wingVessels[side];
        if (!w.panel || !w.vessel) continue;
        w.vessel.style.removeProperty('--wipe-clip');
        w.panel.style.setProperty('--plate-op', '1');
        w.panel.style.setProperty('--plate-sc', '1');
        if (w.laser) w.laser.style.opacity = '0';
        if (w.glitch) w.glitch.style.opacity = '0';
      }
      return;
    }

    if (p <= 0.001) {
      wingVessels.left.vessel.style.setProperty(
        '--wipe-clip',
        'polygon(115% -12%, 115% -12%, 115% 112%, 115% 112%)'
      );
      wingVessels.right.vessel.style.setProperty(
        '--wipe-clip',
        'polygon(-15% -12%, -15% -12%, -15% 112%, -15% 112%)'
      );
      for (const side of ['left', 'right']) {
        const w = wingVessels[side];
        w.panel.style.setProperty('--plate-op', '0');
        w.panel.style.setProperty('--plate-sc', '0.88');
        if (w.laser) w.laser.style.opacity = '0';
        if (w.glitch) w.glitch.style.opacity = '0';
      }
      return;
    }

    const lCut = (1 - p) * 126 - 14;
    const lEdgePct = clamp((1 - p) * 104, 0, 100);
    wingVessels.left.vessel.style.setProperty(
      '--wipe-clip',
      `polygon(${(lCut + 14).toFixed(1)}% -12%, 115% -12%, 115% 112%, ${lCut.toFixed(1)}% 112%)`
    );

    const rCut = p * 126 - 2;
    const rEdgePct = clamp(p * 104, 0, 100);
    wingVessels.right.vessel.style.setProperty(
      '--wipe-clip',
      `polygon(-15% -12%, ${rCut.toFixed(1)}% -12%, ${(rCut - 14).toFixed(1)}% 112%, -15% 112%)`
    );

    const laserOp = Math.sin(p * Math.PI) * 0.96;
    const plateOp = clamp(p * 1.25, 0, 1);
    const plateSc = 0.88 + 0.12 * p;

    for (const [side, edgePct] of [['left', lEdgePct], ['right', rEdgePct]]) {
      const w = wingVessels[side];
      w.panel.style.setProperty('--plate-op', plateOp.toFixed(3));
      w.panel.style.setProperty('--plate-sc', plateSc.toFixed(3));
      if (w.laser) {
        w.laser.style.opacity = laserOp.toFixed(3);
        w.laser.style.background = `linear-gradient(104deg, transparent ${(edgePct - 4.2).toFixed(1)}%, var(--hot) ${(edgePct - 1.1).toFixed(1)}%, #ffffff ${edgePct.toFixed(1)}%, var(--red) ${(edgePct + 1.3).toFixed(1)}%, transparent ${(edgePct + 4.5).toFixed(1)}%)`;
      }
      if (w.glitch) {
        if (showGlitch && p > 0.04 && p < 0.44) {
          const bandY = 18 + ((Math.floor(p * 23) * 37) % 56);
          w.glitch.style.opacity = ((0.44 - p) * 1.75).toFixed(3);
          w.glitch.style.clipPath = `polygon(0% ${bandY}%, 100% ${bandY}%, 100% ${bandY + 14}%, 0% ${bandY + 14}%)`;
        } else {
          w.glitch.style.opacity = '0';
        }
      }
    }
  }

  function chargeStatusBars(immediate = false) {
    const descEl = $('description');
    if (!descEl) return;
    const fills = descEl.querySelectorAll('.status-fill');
    if (!fills.length) return;
    fills.forEach((bar) => bar.classList.add('is-charged'));
    if (!immediate && !scene.reduced && TextFX) {
      descEl.querySelectorAll('.status-meter-val[data-text-fx]').forEach((valEl) => {
        TextFX.run(valEl, 'telemetry', { duration: 460 });
      });
    }
  }

  function syncLeftWingMediaButton(node, isOpen) {
    const btn = $('actions') && $('actions').querySelector('[data-act="toggle-media"]');
    if (!btn || !node) return;
    if (node.dossier) {
      btn.textContent = isOpen ? '✕ Đóng hồ sơ' : '◆ Mở hồ sơ';
    } else {
      btn.textContent = isOpen ? '✕ Đóng video' : '▶ Phát ngay';
    }
  }

  function populateNodeCockpit(node, opts = {}) {
    const codeEl = $('code');
    const fileNoEl = $('file-no');
    delete codeEl.dataset.fxRaw;
    delete fileNoEl.dataset.fxRaw;
    codeEl.textContent = node.code;
    if (crownNode00Icon) {
      crownNode00Icon.hidden = node.code !== '00';
    }
    const profile = node.dossier?.kind === 'profile';
    $('category').textContent = profile ? 'Hồ sơ' : node.category;
    $('year').textContent = node.year;
    $('hero-title').textContent = node.title;
    $('credit').innerHTML = `<span>${escapeHtml(node.role)}</span><b>${escapeHtml(node.client)}</b>`;
    document.body.toggleAttribute('data-profile', profile);
    const blueprint = node.dossier?.kind === 'blueprint';
    document.body.toggleAttribute('data-blueprint', blueprint);
    $('blueprint').hidden = !blueprint;
    global.Blueprint.reset();
    $('poster').innerHTML = (profile || blueprint) ? '' : buildStillHTML(node);
    playBtn.textContent = node.dossier ? '◆  Mở hồ sơ' : '▶  Xem phim';

    const leftData = renderLeftWingData(node, false);
    $('file-heading').textContent = leftData.heading;
    fileNoEl.textContent = `Nº ${node.code}`;
    $('description').innerHTML = leftData.descriptionHTML;
    $('description').scrollTop = 0;
    $('actions').innerHTML = leftData.actionsHTML;

    const actToggle = $('actions').querySelector('[data-act="toggle-media"]');
    if (actToggle) {
      actToggle.addEventListener('click', () => toggleNodeMedia(actToggle));
    }

    if (opts.immediateBars || scene.reduced) {
      chargeStatusBars(true);
    }

    SubHud.announceStation(node, {
      immediate: Boolean(opts.immediateChat) || scene.reduced,
      preserveSSR: Boolean(opts.preserveSSR),
      mediaIsOpen: false
    });
  }

  // Cyber-Shutter Diagonal Iris IN (320ms) / OUT (230ms) on Plumb Main Stage
  function applyShutterClip(progress) {
    const p = clamp(progress, 0, 1);
    if (p >= 0.999) {
      mediaEl.style.removeProperty('--shutter-clip');
      if (shutterSeamEl) shutterSeamEl.style.opacity = '0';
      return;
    }
    const halfSpan = p * 64;
    const skew = (1 - p) * 11;
    const LTop = 50 - halfSpan - skew;
    const RTop = 50 + halfSpan - skew;
    const RBot = 50 + halfSpan + skew;
    const LBot = 50 - halfSpan + skew;
    mediaEl.style.setProperty(
      '--shutter-clip',
      `polygon(${LTop.toFixed(1)}% 0%, ${RTop.toFixed(1)}% 0%, ${RBot.toFixed(1)}% 100%, ${LBot.toFixed(1)}% 100%)`
    );
    if (shutterSeamEl) {
      const seamOp = Math.sin(p * Math.PI) * 0.92;
      shutterSeamEl.style.opacity = seamOp.toFixed(3);
      shutterSeamEl.style.background =
        `linear-gradient(102deg, ` +
        `transparent ${Math.max(0, LTop - 3).toFixed(1)}%, var(--hot) ${LTop.toFixed(1)}%, transparent ${(LTop + 3.2).toFixed(1)}%, ` +
        `transparent ${Math.max(0, RTop - 3.2).toFixed(1)}%, #ffffff ${RTop.toFixed(1)}%, var(--red) ${(RTop + 1.8).toFixed(1)}%, transparent ${(RTop + 4).toFixed(1)}%)`;
    }
  }

  let mediaOpener = null;

  function unmountMediaDom(restoreFocus = false) {
    const opener = mediaOpener;
    mediaOpener = null;
    state.shutter = null;
    state.playingNodeId = null;
    mediaBodyEl.replaceChildren();
    mediaEl.hidden = true;
    mediaEl.style.removeProperty('--shutter-clip');
    if (shutterSeamEl) shutterSeamEl.style.opacity = '0';
    closeMediaBtn.hidden = true;
    document.body.classList.remove('viewing');
    document.body.removeAttribute('data-media-playing');
    if (state.active >= 0) {
      const node = NODES[state.active];
      SubHud.syncMediaState(false, node);
      syncLeftWingMediaButton(node, false);
    }
    if (restoreFocus && opener?.isConnected) {
      opener.focus({ preventScroll: true });
      if (narrowQuery.matches && opener !== playBtn) {
        opener.scrollIntoView({ block: 'center' });
      }
    }
  }

  function closeNodeMedia(opts = {}) {
    if (mediaEl.hidden && !state.shutter) return;
    const immediate = Boolean(opts.immediate) || scene.reduced;
    state.playingNodeId = null;
    document.body.removeAttribute('data-media-playing');
    closeMediaBtn.hidden = true;

    if (state.active >= 0) {
      const node = NODES[state.active];
      SubHud.syncMediaState(false, node);
      syncLeftWingMediaButton(node, false);
    }

    if (immediate) {
      unmountMediaDom(true);
      return;
    }

    const r = mediaEl.getBoundingClientRect();
    fx.slash(r.right - 16, r.top + 14, r.left + 16, r.bottom - 14, {
      dur: 250,
      width: 15,
      bend: 26
    });
    state.shutter = {
      kind: 'out',
      t0: performance.now(),
      dur: 230
    };
    ensureFrameLoop();
  }

  function openNodeMedia(nodeIdOrOpt, opts = {}) {
    if (state.active < 0) return;
    const node = typeof nodeIdOrOpt === 'string' ? getNodeById(nodeIdOrOpt) : NODES[state.active];
    if (!node || node.index !== state.active) return;
    cancelPendingWheel();

    if (node.dossier?.kind === 'blueprint') return;

    const autoplay = opts.autoplay !== undefined ? Boolean(opts.autoplay) : true;
    const immediate = Boolean(opts.immediate) || scene.reduced;

    mediaBodyEl.replaceChildren();
    mediaBodyEl.scrollTop = 0;

    if (node.dossier) {
      mediaBodyEl.innerHTML = renderMainMediaSheetHTML(node);
      document.body.removeAttribute('data-media-playing');
    } else if (node.video && node.video.embedUrl) {
      const frameEl = document.createElement('iframe');
      let embedHref = node.video.embedUrl;
      if (autoplay && node.video.provider === 'youtube') {
        const u = new URL(node.video.embedUrl);
        u.searchParams.set('autoplay', '1');
        embedHref = u.href;
      }
      frameEl.src = embedHref;
      frameEl.title = node.title;
      frameEl.setAttribute('allow', 'autoplay; encrypted-media; fullscreen; picture-in-picture');
      frameEl.allowFullscreen = true;
      frameEl.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
      mediaBodyEl.appendChild(frameEl);
      document.body.setAttribute('data-media-playing', 'true');
    } else {
      return;
    }

    state.playingNodeId = node.id;
    document.body.classList.add('viewing');
    mediaEl.hidden = false;
    closeMediaBtn.hidden = false;
    closeMediaBtn.textContent = node.dossier ? '✕ Đóng hồ sơ' : '✕ Đóng';
    SubHud.syncMediaState(true, node);
    syncLeftWingMediaButton(node, true);
    mediaOpener = opts.opener || playBtn;
    if (opts.opener) {
      if (narrowQuery.matches) detailEl.scrollTop = 0;
      closeMediaBtn.focus({ preventScroll: true });
    }

    if (immediate) {
      state.shutter = null;
      applyShutterClip(1);
      return;
    }

    const r = heroEl.getBoundingClientRect();
    const cx = r.left + r.width * 0.5;
    const cy = r.top + r.height * 0.48;
    fx.ring(cx, cy, { r0: 28, r1: 210, dur: 320 });
    fx.sparks(cx, cy, { n: 14, speed: 230, dur: 360 });
    applyShutterClip(0.02);
    state.shutter = {
      kind: 'in',
      t0: performance.now(),
      dur: 320
    };
    ensureFrameLoop();
  }

  function toggleNodeMedia(opener = playBtn) {
    if (state.active < 0) return;
    if (!mediaEl.hidden && (!state.shutter || state.shutter.kind !== 'out')) {
      closeNodeMedia({ immediate: false });
    } else {
      openNodeMedia(NODES[state.active].id, { autoplay: true, immediate: false, opener });
    }
  }

  function syncLocationUrl(historyMode) {
    const inOverview = state.active < 0;
    const targetPath = inOverview ? '/' : NODES[state.active].permalink;
    const canonicalHref = new URL(targetPath, SITE.url).href;
    const route = global.PortfolioRoutes[targetPath];
    document.title = route.title;
    document.querySelector('meta[name="description"]').content = route.description;
    document.querySelector('meta[property="og:type"]').content = route.type;
    for (const field of ['title', 'description', 'image']) {
      document.querySelector(`meta[property="og:${field}"]`).content = route[field];
      document.querySelector(`meta[name="twitter:${field}"]`).content = route[field];
    }
    document.querySelector('script[type="application/ld+json"]').textContent = JSON.stringify(route.schema);

    const canonicalEl = document.querySelector('link[rel="canonical"]');
    if (canonicalEl) canonicalEl.href = canonicalHref;
    const ogUrlEl = document.querySelector('meta[property="og:url"]');
    if (ogUrlEl) ogUrlEl.content = canonicalHref;

    if (!historyMode || historyMode === 'none') return;
    const searchStr = global.location.search || '';
    const desired = targetPath + searchStr;
    if (global.location.pathname === targetPath && !global.location.hash) return;

    const stateObj = inOverview
      ? { mode: 'OVERVIEW' }
      : { mode: 'JOURNEY', nodeId: NODES[state.active].id };

    try {
      if (historyMode === 'push') {
        history.pushState(stateObj, '', desired);
      } else {
        history.replaceState(stateObj, '', desired);
      }
    } catch {
      // Ignore file:// origin history error
    }
  }

  function finishNodeSettled() {
    state.transition = null;
    state.stageMoving = false;
    document.body.classList.remove('is-exiting-node');
    heroSpringScale.snap(1);
    heroSpringY.snap(0);
    heroEl.style.setProperty('--sp-sc', '1');
    heroEl.style.setProperty('--sp-y', '0px');
    heroEl.style.setProperty('--hero-op', '1');

    if (state.active >= 0) {
      state.arrivedNodeId = NODES[state.active].id;
      applyWingWipe(1, false);
      drawTethers(1, false);
      chargeStatusBars(true);
    } else {
      state.arrivedNodeId = null;
      document.body.removeAttribute('data-profile');
      document.body.removeAttribute('data-blueprint');
      $('bp-viewer').close();
      $('blueprint').hidden = true;
      detailEl.inert = true;
      viewportEl.inert = false;
      drawTethers(0, false);
    }
  }

  function goToStation(nodeIdOrIdx, opts = {}) {
    cancelPendingWheel();
    showRailPreview('');

    if (document.body.dataset.intro === 'open' && global.IntroGate) {
      global.IntroGate.dismissImmediate();
    }

    let targetIdx = -1;
    if (typeof nodeIdOrIdx === 'string') {
      targetIdx = getNodeIndexById(nodeIdOrIdx);
    } else if (Number.isFinite(nodeIdOrIdx)) {
      targetIdx = Math.round(Number(nodeIdOrIdx));
    }

    if (targetIdx < 0) {
      enterOverviewMode(opts);
      return;
    }
    if (targetIdx >= NODES.length) {
      targetIdx = NODES.length - 1;
    }

    const immediate = Boolean(opts.immediate) || scene.reduced;
    const historyMode = opts.historyMode !== undefined ? opts.historyMode : 'push';
    const wasInOverview = state.active < 0;
    const prevIdx = state.active;

    if (!wasInOverview && targetIdx === prevIdx && !opts.force) {
      syncLocationUrl(historyMode);
      return;
    }

    unmountMediaDom();
    SubHud.cancelActiveStream(false);
    document.body.classList.remove('is-exiting-node');
    highlightCard(-1);

    state.active = targetIdx;
    const node = NODES[targetIdx];

    document.body.dataset.mode = 'node';
    detailEl.inert = false;
    viewportEl.inert = true;
    detailEl.scrollTop = 0;

    populateNodeCockpit(node, {
      immediateBars: immediate,
      immediateChat: immediate,
      preserveSSR: Boolean(opts.preserveSSR)
    });

    syncChromeNavigation();
    syncLocationUrl(historyMode);
    notifyStateListeners();
    fx.light(heroEl);

    if (immediate) {
      finishNodeSettled();
      return;
    }

    state.stageMoving = true;
    state.arrivedNodeId = null;
    const now = performance.now();
    const r = heroEl.getBoundingClientRect();

    if (wasInOverview) {
      heroSpringScale.snap(0.9);
      heroSpringScale.set(1);
      heroSpringScale.impulse(2.15);
      heroSpringY.snap(18);
      heroSpringY.set(0);
      heroEl.style.setProperty('--hero-op', '0.6');

      applyWingWipe(0, false);
      drawTethers(0, false);
      fx.surge(1.18);

      fx.slash(r.left - 24, r.bottom - 18, r.right + 22, r.top + 14, {
        dur: 300,
        width: 19,
        bend: -36
      });
      fx.ring(r.left + r.width * 0.5, r.top + r.height * 0.48, {
        r0: 36,
        r1: 235,
        dur: 360
      });
      fx.sparks(r.right - 8, r.top + 12, { n: 16, speed: 250, dur: 420 });
      fx.glint(r.left + 16, r.top + 14, { r: 34, dur: 260, delay: 55 });

      if (TextFX) {
        TextFX.run($('code'), 'telemetry', { text: node.code, duration: 360 });
        TextFX.run($('file-no'), 'telemetry', { text: `Nº ${node.code}`, duration: 380 });
      }

      state.transition = {
        kind: 'in',
        t0: now,
        dur: 565,
        dir: 1,
        boltFired: false,
        barsCharged: false
      };
    } else {
      const dir = targetIdx > prevIdx ? 1 : -1;
      heroSpringScale.snap(0.925);
      heroSpringScale.set(1);
      heroSpringScale.impulse(2.25);
      heroSpringY.snap(dir * 26);
      heroSpringY.set(0);
      heroEl.style.setProperty('--hero-op', '1');

      applyWingWipe(0.16, true);
      drawTethers(0, false);
      fx.surge(0.95);

      if (dir > 0) {
        fx.slash(r.left - 16, r.bottom - 12, r.right + 18, r.top + 12, {
          dur: 280,
          width: 16,
          bend: -38
        });
      } else {
        fx.slash(r.right + 16, r.top + 12, r.left - 18, r.bottom - 12, {
          dur: 280,
          width: 16,
          bend: 38
        });
      }
      fx.sparks(r.left + r.width * 0.5, dir > 0 ? r.top + 10 : r.bottom - 10, {
        n: 11,
        speed: 210,
        dur: 320
      });

      if (TextFX) {
        TextFX.run($('code'), 'telemetry', { text: node.code, duration: 320 });
        TextFX.run($('file-no'), 'telemetry', { text: `Nº ${node.code}`, duration: 340 });
      }

      state.transition = {
        kind: 'step',
        t0: now,
        dur: 440,
        dir,
        boltFired: false,
        barsCharged: false
      };
    }
    ensureFrameLoop();
  }

  function enterOverviewMode(opts = {}) {
    cancelPendingWheel();
    showRailPreview('');
    const immediate = Boolean(opts.immediate) || scene.reduced;
    const historyMode = opts.historyMode !== undefined ? opts.historyMode : 'push';
    const wasInNode = state.active >= 0;

    unmountMediaDom();
    SubHud.cancelActiveStream(false);
    fx.light(null);

    state.active = -1;
    state.arrivedNodeId = null;
    document.body.dataset.mode = 'map';
    viewportEl.inert = false;

    syncChromeNavigation();
    syncLocationUrl(historyMode);
    notifyStateListeners();

    if (!wasInNode || immediate) {
      finishNodeSettled();
      return;
    }

    state.stageMoving = true;
    document.body.classList.add('is-exiting-node');
    const r = heroEl.getBoundingClientRect();
    fx.slash(r.right - 10, r.top + 14, r.left + 10, r.bottom - 14, {
      dur: 240,
      width: 14,
      bend: 28
    });

    state.transition = {
      kind: 'out',
      t0: performance.now(),
      dur: 260,
      dir: -1,
      boltFired: true,
      barsCharged: true
    };
    ensureFrameLoop();
  }

  function stepJourney(delta, historyMode = 'push') {
    const step = Math.trunc(Number(delta) || 0);
    if (!step) return;
    if (document.body.dataset.intro === 'open' && global.IntroGate) {
      global.IntroGate.dismissImmediate();
    }
    if (state.active < 0) {
      if (step > 0) {
        goToStation(0, { historyMode });
      }
      return;
    }
    const next = state.active + step;
    if (next < 0) {
      enterOverviewMode({ historyMode });
      return;
    }
    const clamped = clamp(next, 0, NODES.length - 1);
    if (clamped !== state.active) {
      goToStation(clamped, { historyMode });
    }
  }

  // Inverse perspective projection onto the 1600x900 3D map plane for cursor-anchored zoom & pan
  function planeOffset(clientX, clientY) {
    const m = new DOMMatrix(getComputedStyle(planeEl).transform);
    const p = parseFloat(getComputedStyle(viewportEl).perspective) || 1600;
    const x = clientX - global.innerWidth * 0.5;
    const y = clientY - global.innerHeight * 0.5;
    const a = m.m11 + (x * m.m13) / p;
    const b = m.m21 + (x * m.m23) / p;
    const c = m.m12 + (y * m.m13) / p;
    const d = m.m22 + (y * m.m23) / p;
    const det = a * d - b * c || 1;
    return {
      x: (state.zoom * (x * d - y * b)) / det,
      y: (state.zoom * (y * a - x * c)) / det
    };
  }

  function moveMapCamera(x, y, z) {
    scene.zoom = clamp(z, zoomMin, zoomMax);
    scene.x = clamp(x, -xRange, xRange);
    scene.y = clamp(y, -yRange, yRange);
    updateZoomHud();
  }

  function zoomAt(factor, clientX = global.innerWidth * 0.5, clientY = global.innerHeight * 0.5) {
    const z = clamp(Math.round(scene.zoom * factor * 100) / 100, zoomMin, zoomMax);
    if (z === scene.zoom) return;
    const offset = planeOffset(clientX, clientY);
    const delta = 1 / z - 1 / scene.zoom;
    moveMapCamera(scene.x + offset.x * delta, scene.y + offset.y * delta, z);
  }

  function fitMap() {
    let left = Infinity;
    let top = Infinity;
    let right = -Infinity;
    let bottom = -Infinity;
    cards.forEach((card, i) => {
      const { x, y, width, scale } = pointAt(i);
      const w = (width * 0.5 + 18) * scale * scene.size;
      const h = ((card.offsetHeight || 156) * 0.5 + 20) * scale * scene.size;
      left = Math.min(left, x - w);
      right = Math.max(right, x + w);
      top = Math.min(top, y - h);
      bottom = Math.max(bottom, y + h);
    });
    const z = Math.min(1, 1560 / Math.max(1, right - left), 885 / Math.max(1, bottom - top));
    moveMapCamera(800 - (left + right) * 0.5, 450 - (top + bottom) * 0.5, Math.floor(z * 100) / 100);
  }

  function focusHub() {
    const hubPt = pointAt(0);
    const targetZoom = Math.max(scene.zoom, 0.76);
    moveMapCamera(800 - hubPt.x, 450 - hubPt.y, targetZoom);
    highlightCard(0);
    if (!scene.reduced && cards[0]) {
      const r = cards[0].getBoundingClientRect();
      fx.glint(r.left + r.width * 0.5, r.top + r.height * 0.5, { r: 34, dur: 280 });
    }
  }

  function setIntroVeil(isOpen, opts = {}) {
    state.introVeiled = Boolean(isOpen);
    if (opts.immediate || scene.reduced) {
      state.pitch = state.introVeiled ? 20.5 : scene.pitch;
      state.roll = state.introVeiled ? -4.2 : scene.roll;
      state.zoom = state.introVeiled ? scene.zoom * 0.72 : scene.zoom;
    }
    ensureFrameLoop();
  }

  function fireIntroLaunchFx(cx = global.innerWidth * 0.5, cy = global.innerHeight * 0.5) {
    if (scene.reduced) return;
    fx.slash(cx - 260, cy + 88, cx + 260, cy - 88, { dur: 340, width: 22, bend: -32 });
    fx.ring(cx, cy, { r0: 42, r1: 310, dur: 420 });
    fx.sparks(cx, cy, { n: 18, speed: 275, dur: 450 });
    fx.glint(cx, cy, { r: 44, dur: 280 });
    ensureFrameLoop();
  }

  function resolveUrlDestination() {
    const rawHash = (global.location.hash || '').replace(/^#+/, '').trim();
    if (rawHash) {
      const segs = rawHash.split('/').filter(Boolean);
      const last = segs[segs.length - 1] || '';
      if (last.toLowerCase() === 'overview') {
        return { index: -1, canonicalizeHash: true };
      }
      const hashIdx = getNodeIndexById(decodeURIComponent(last));
      if (hashIdx !== -1) {
        return { index: hashIdx, canonicalizeHash: true };
      }
    }

    const pathMatch = (global.location.pathname || '').match(/\/work\/([^/]+?)(?:\/index\.html)?\/?$/);
    if (pathMatch) {
      const slugIdx = getNodeIndexBySlug(decodeURIComponent(pathMatch[1]));
      if (slugIdx !== -1) {
        return { index: slugIdx, canonicalizeHash: false };
      }
    }

    const initialId = document.body.getAttribute('data-initial-node-id');
    if (initialId && (global.location.pathname || '').startsWith('/work/')) {
      const attrIdx = getNodeIndexById(initialId);
      if (attrIdx !== -1) {
        return { index: attrIdx, canonicalizeHash: false };
      }
    }

    return { index: -1, canonicalizeHash: false };
  }

  let nodeWheelAccum = 0;
  let nodeWheelTimer = 0;

  function cancelPendingWheel() {
    clearTimeout(nodeWheelTimer);
    nodeWheelTimer = 0;
    nodeWheelAccum = 0;
  }

  function bindInteractions() {
    SubHud.bindCallbacks({
      onToggleMedia: toggleNodeMedia,
      onPromptGlint: (x, y) => fx.glint(x, y, { r: 24, dur: 220 })
    });

    if (playBtn) playBtn.addEventListener('click', () => toggleNodeMedia());
    if (closeMediaBtn) closeMediaBtn.addEventListener('click', () => closeNodeMedia({ immediate: false }));

    if (brandLink) {
      brandLink.addEventListener('click', (ev) => {
        if (!isPlainLeftClick(ev)) return;
        ev.preventDefault();
        enterOverviewMode({ historyMode: 'push' });
      });
    }

    if (backOverviewLink) {
      backOverviewLink.addEventListener('click', (ev) => {
        if (!isPlainLeftClick(ev)) return;
        ev.preventDefault();
        enterOverviewMode({ historyMode: 'push' });
      });
    }

    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        showRailPreview('');
        stepJourney(-1, 'push');
      });
      prevBtn.addEventListener('pointerenter', () => {
        if (!prevBtn.disabled) {
          showRailPreview(formatStationPreviewHTML(state.active - 1, '◀'));
        }
      });
      prevBtn.addEventListener('pointerleave', () => showRailPreview(''));
    }

    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        showRailPreview('');
        stepJourney(1, 'push');
      });
      nextBtn.addEventListener('pointerenter', () => {
        if (!nextBtn.disabled) {
          const nextIdx = state.active < 0 ? 0 : state.active + 1;
          showRailPreview(formatStationPreviewHTML(nextIdx, '▶'));
        }
      });
      nextBtn.addEventListener('pointerleave', () => showRailPreview(''));
    }

    if (mapFilterBarEl) {
      mapFilterBarEl.addEventListener('click', (ev) => {
        const pill = ev.target instanceof Element ? ev.target.closest('.filter-pill') : null;
        if (!pill) return;
        const nextFilter = pill.getAttribute('data-filter') || 'all';
        setMapFilter(state.mapFilter === nextFilter && nextFilter !== 'all' ? 'all' : nextFilter);
      });
    }

    const zIn = $('zoom-in');
    const zOut = $('zoom-out');
    const fitBtn = $('fit');
    if (zIn) zIn.addEventListener('click', () => zoomAt(1.2));
    if (zOut) zOut.addEventListener('click', () => zoomAt(1 / 1.2));
    if (fitBtn) fitBtn.addEventListener('click', () => fitMap());
    if (focusHubBtn) focusHubBtn.addEventListener('click', () => focusHub());

    // Desktop Node Mode Wheel Stepping (debounced 75ms, preserves [data-hud-scroll] & #media scroll)
    global.addEventListener(
      'wheel',
      (ev) => {
        if (isOverlayBlockingScene()) return;
        if (state.active < 0 || ev.ctrlKey || ev.metaKey || narrowQuery.matches || !ev.deltaY || state.dragging) {
          return;
        }
        if (ev.target instanceof Element && ev.target.closest('[data-hud-scroll], .scroll, #media')) {
          return;
        }
        ev.preventDefault();
        const pxDelta = ev.deltaY * (ev.deltaMode === 1 ? 32 : ev.deltaMode === 2 ? global.innerHeight : 1);
        if (Math.abs(pxDelta) < 1) return;

        if (scene.reduced) {
          const rStep = Math.sign(pxDelta);
          if (state.active === 0 && rStep < 0) {
            enterOverviewMode({ historyMode: 'replace' });
          } else {
            stepJourney(rStep, 'replace');
          }
          return;
        }

        nodeWheelAccum += pxDelta;
        if (nodeWheelTimer) clearTimeout(nodeWheelTimer);
        nodeWheelTimer = setTimeout(() => {
          const tot = nodeWheelAccum;
          nodeWheelAccum = 0;
          nodeWheelTimer = 0;
          const step = Math.sign(tot) * Math.max(1, Math.min(4, Math.round(Math.abs(tot) / 160)));
          if (state.active === 0 && step < 0) {
            enterOverviewMode({ historyMode: 'replace' });
            return;
          }
          const next = clamp(state.active + step, 0, NODES.length - 1);
          if (next !== state.active) {
            goToStation(next, { historyMode: 'replace' });
          }
        }, 75);
      },
      { passive: false }
    );

    // Desktop Map Mode Cursor-Targeted Wheel Zoom
    viewportEl.addEventListener(
      'wheel',
      (ev) => {
        if (isOverlayBlockingScene()) return;
        if (state.active >= 0 || ev.ctrlKey || ev.metaKey || narrowQuery.matches || !ev.deltaY || state.dragging) {
          return;
        }
        ev.preventDefault();
        const pxDelta = ev.deltaY * (ev.deltaMode === 1 ? 18 : ev.deltaMode === 2 ? global.innerHeight : 1);
        zoomAt(Math.exp(-clamp(pxDelta, -320, 320) * 0.00165), ev.clientX, ev.clientY);
      },
      { passive: false }
    );

    // Map Drag Panning + Pointer Parallax
    global.addEventListener('pointerdown', (ev) => {
      if (isOverlayBlockingScene()) return;
      if (ev.button !== 0 || state.dragging || state.active >= 0 || narrowQuery.matches) return;
      if (ev.target instanceof Element && ev.target.closest('.card, header, footer, #map-filter-bar')) return;
      if (!(ev.target instanceof Element) || !ev.target.closest('#viewport')) return;

      viewportEl.setPointerCapture(ev.pointerId);
      const anchor = planeOffset(ev.clientX, ev.clientY);
      state.dragging = {
        id: ev.pointerId,
        x: ev.clientX,
        y: ev.clientY,
        ox: scene.x,
        oy: scene.y,
        anchor,
        moved: false
      };
    });

    global.addEventListener('pointermove', (ev) => {
      if (!state.dragging) {
        state.tx = (ev.clientX / Math.max(1, global.innerWidth)) * 2 - 1;
        state.ty = (ev.clientY / Math.max(1, global.innerHeight)) * 2 - 1;
        return;
      }
      const d = state.dragging;
      if (ev.pointerId !== d.id) return;
      const dx = ev.clientX - d.x;
      const dy = ev.clientY - d.y;
      if (!d.moved && Math.hypot(dx, dy) < 4) return;
      d.moved = true;
      viewportEl.classList.add('is-panning');
      const here = planeOffset(ev.clientX, ev.clientY);
      moveMapCamera(d.ox + (here.x - d.anchor.x) / scene.zoom, d.oy + (here.y - d.anchor.y) / scene.zoom, scene.zoom);
    });

    function endDrag(ev) {
      if (!state.dragging || state.dragging.id !== ev.pointerId) return;
      if (state.dragging.moved) {
        state.blockClick = true;
        setTimeout(() => {
          state.blockClick = false;
        }, 0);
      }
      viewportEl.classList.remove('is-panning');
      state.dragging = null;
    }

    global.addEventListener('pointerup', endDrag);
    global.addEventListener('pointercancel', endDrag);
    global.addEventListener('blur', () => {
      if (state.dragging) {
        viewportEl.classList.remove('is-panning');
        state.dragging = null;
      }
    });

    // Keyboard Shortcuts (0/+/-/H Map Tools, Esc Close Media/Reset Filter/Back to Map, Arrows Step Stations)
    global.addEventListener('keydown', (ev) => {
      if (isOverlayBlockingScene()) return;
      if (ev.target instanceof Element && ev.target.closest('input, select, textarea')) return;
      if (state.active < 0 && !narrowQuery.matches && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
        if (ev.key === '0') {
          fitMap();
          return;
        }
        if (ev.key === 'h' || ev.key === 'H') {
          focusHub();
          return;
        }
        if (ev.key === '+' || ev.key === '=') {
          zoomAt(1.2);
          return;
        }
        if (ev.key === '-') {
          zoomAt(1 / 1.2);
          return;
        }
      }
      if (ev.key === 'Escape') {
        if (!mediaEl.hidden) {
          closeNodeMedia({ immediate: false });
        } else if (state.active >= 0) {
          enterOverviewMode({ historyMode: 'push' });
        } else if (state.mapFilter !== 'all') {
          setMapFilter('all');
        }
        return;
      }
      if (['ArrowLeft', 'ArrowUp', 'ArrowRight', 'ArrowDown'].includes(ev.key) && !ev.altKey && !ev.ctrlKey && !ev.metaKey) {
        if ((ev.key === 'ArrowUp' || ev.key === 'ArrowDown') &&
            ev.target instanceof Element && ev.target.closest('[data-hud-scroll], #media')) return;
        ev.preventDefault();
        const delta = ev.key === 'ArrowLeft' || ev.key === 'ArrowUp' ? -1 : 1;
        stepJourney(delta, 'push');
      }
    });

    global.addEventListener('popstate', () => {
      const dest = resolveUrlDestination();
      if (dest.index >= 0) {
        goToStation(dest.index, { historyMode: 'none' });
      } else {
        enterOverviewMode({ historyMode: 'none' });
      }
    });

    global.addEventListener('resize', () => {
      cancelPendingWheel();
      if (state.transition) finishNodeSettled();
      applyLayout();
      if (state.active >= 0) drawTethers(1, false);
    });

    if (typeof ResizeObserver === 'function') {
      const ro = new ResizeObserver(() => {
        if (state.active >= 0 && !state.transition) {
          drawTethers(1, false);
        }
      });
      ro.observe(heroEl);
      ro.observe(dossierEl);
      ro.observe(chatDockEl);
    }
  }

  function stepTransitions(now) {
    if (state.shutter) {
      const sh = state.shutter;
      const k = clamp((now - sh.t0) / sh.dur, 0, 1);
      if (sh.kind === 'in') {
        applyShutterClip(easeOutExpo(k));
        if (k >= 1) {
          state.shutter = null;
          applyShutterClip(1);
        }
      } else {
        applyShutterClip(1 - easeInCubic(k));
        if (k >= 1) {
          unmountMediaDom(true);
          fx.surge(0.75);
        }
      }
    }

    if (!state.transition) return;
    const tr = state.transition;
    const elapsed = Math.max(0, now - tr.t0);

    if (tr.kind === 'in') {
      const heroOp = clamp(0.6 + (elapsed / 190) * 0.4, 0, 1);
      heroEl.style.setProperty('--hero-op', heroOp.toFixed(3));

      const tProg = easeOutExpo((elapsed - 75) / 340);
      const fireBolt = !tr.boltFired && tProg >= 0.65;
      if (fireBolt) tr.boltFired = true;
      drawTethers(tProg, fireBolt);

      const wProg = easeOutExpo((elapsed - 185) / 380);
      applyWingWipe(wProg, true);

      if (!tr.barsCharged && elapsed >= 210) {
        tr.barsCharged = true;
        chargeStatusBars(false);
      }
    } else if (tr.kind === 'step') {
      const tProg = easeOutExpo((elapsed - 20) / 220);
      const fireBolt = !tr.boltFired && tProg >= 0.7;
      if (fireBolt) tr.boltFired = true;
      drawTethers(tProg, fireBolt);

      const wProg = 0.16 + 0.84 * easeOutExpo((elapsed - 70) / 280);
      applyWingWipe(wProg, true);

      if (!tr.barsCharged && elapsed >= 120) {
        tr.barsCharged = true;
        chargeStatusBars(false);
      }
    } else if (tr.kind === 'out') {
      const wRev = 1 - easeInCubic(elapsed / 180);
      applyWingWipe(wRev, false);
      drawTethers(wRev, false);

      const hK = clamp((elapsed - 30) / 230, 0, 1);
      const hEase = easeInCubic(hK);
      heroEl.style.setProperty('--sp-sc', (1 - 0.12 * hEase).toFixed(4));
      heroEl.style.setProperty('--sp-y', `${(14 * hEase).toFixed(2)}px`);
      heroEl.style.setProperty('--hero-op', (1 - hEase).toFixed(3));
    }
    if (elapsed >= tr.dur) finishNodeSettled();
  }

  let lastFrameMs = 0;
  let lastPoseStr = '';
  let rafId = 0;

  function frame(now) {
    if (document.hidden) {
      rafId = 0;
      lastFrameMs = 0;
      return;
    }

    const dtMs = lastFrameMs > 0 ? Math.min(64, Math.max(1, now - lastFrameMs)) : 16.667;
    lastFrameMs = now;
    const dtFrames = dtMs / 16.667;

    if (!state.transition || state.transition.kind !== 'out') {
      if (scene.reduced) {
        heroSpringScale.snap(1);
        heroSpringY.snap(0);
      } else {
        heroSpringScale.step(dtMs * 0.001);
        heroSpringY.step(dtMs * 0.001);
      }
      const calm = document.body.classList.contains('viewing') || document.body.hasAttribute('data-blueprint') || scene.reduced ? 0 : 1;
      const idleFloatY = calm * Math.sin(now * 0.0016) * 1.6;
      heroEl.style.setProperty('--sp-sc', heroSpringScale.x.toFixed(4));
      heroEl.style.setProperty('--sp-y', `${(heroSpringY.x + idleFloatY).toFixed(2)}px`);
    }

    const camAlpha = scene.reduced || state.dragging ? 1 : 1 - Math.pow(1 - 0.125, dtFrames);
    const ptrAlpha = scene.reduced || state.dragging ? 1 : 1 - Math.pow(1 - 0.08, dtFrames);
    const focus = state.active >= 0 ? pointAt(state.active) : null;
    const followPtr = !scene.reduced && !state.dragging && !focus;

    if (!state.dragging) {
      const ptrScale = state.introVeiled ? 0.55 : scene.parallax;
      state.px += ((followPtr ? state.tx * ptrScale : 0) - state.px) * ptrAlpha;
      state.py += ((followPtr ? state.ty * ptrScale : 0) - state.py) * ptrAlpha;
    }

    const mapFloatY = !scene.reduced && !state.dragging && !focus ? Math.sin(now * 0.0012) * 4.2 : 0;
    const targetCamX = focus ? 800 - focus.x : scene.x;
    const targetCamY = (focus ? 450 - focus.y : scene.y) + mapFloatY;
    const targetZoom = focus ? 1.75 : (state.introVeiled && !scene.reduced ? scene.zoom * 0.72 : scene.zoom);
    const targetPitch = state.introVeiled && !focus && !scene.reduced ? 20.5 : scene.pitch;
    const targetRoll = state.introVeiled && !focus && !scene.reduced ? -4.2 : scene.roll;

    state.camX += (targetCamX - state.camX) * camAlpha;
    state.camY += (targetCamY - state.camY) * camAlpha;
    state.pitch += (targetPitch - state.pitch) * camAlpha;
    state.roll += (targetRoll - state.roll) * camAlpha;
    state.zoom = 1 / (1 / state.zoom + (1 / targetZoom - 1 / state.zoom) * camAlpha);

    if (!narrowQuery.matches) {
      // Lusion Invariant: pointer parallax capped strictly <= 1.8 deg yaw, <= 1.2 deg pitch
      const pose =
        `rotateX(${(state.pitch - state.py * 1.2).toFixed(3)}deg) ` +
        `rotateY(${(state.px * 1.8).toFixed(3)}deg) ` +
        `rotateZ(${state.roll.toFixed(3)}deg) ` +
        `scale(${(state.fit * state.zoom).toFixed(6)}) ` +
        `translate(${state.camX.toFixed(2)}px, ${state.camY.toFixed(2)}px)`;
      if (pose !== lastPoseStr) {
        planeEl.style.transform = pose;
        lastPoseStr = pose;
      }
    }

    stepTransitions(now);
    fx.frame(now);
    rafId = requestAnimationFrame(frame);
  }

  function ensureFrameLoop() {
    if (!rafId && !document.hidden) {
      lastFrameMs = 0;
      rafId = requestAnimationFrame(frame);
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      lastFrameMs = 0;
    } else {
      ensureFrameLoop();
    }
  });

  function rectsOverlap(a, b, pad = 0) {
    return !(
      a.right + pad <= b.left ||
      a.left - pad >= b.right ||
      a.bottom + pad <= b.top ||
      a.top - pad >= b.bottom
    );
  }

  function boxRect(el) {
    if (!el) return null;
    const r = el.getBoundingClientRect();
    return {
      left: Math.round(r.left),
      top: Math.round(r.top),
      right: Math.round(r.right),
      bottom: Math.round(r.bottom),
      width: Math.round(r.width),
      height: Math.round(r.height)
    };
  }

  function getDiagnostics() {
    const heroRect = boxRect(heroEl);
    const leftWingRect = boxRect(dossierEl);
    const chatChassisRect = boxRect(chatDockEl);
    let panelsClear = true;
    if (state.active >= 0 && !narrowQuery.matches && heroRect && leftWingRect && chatChassisRect) {
      panelsClear =
        !rectsOverlap(heroRect, leftWingRect, -4) &&
        !rectsOverlap(heroRect, chatChassisRect, -4) &&
        !rectsOverlap(leftWingRect, chatChassisRect, -4);
    }

    return {
      mode: state.active < 0 ? 'OVERVIEW' : 'JOURNEY',
      arkshiftMode: state.active < 0 ? 'map' : 'node',
      introOpen: document.body.dataset.intro === 'open',
      mapFilter: state.mapFilter,
      compactViewport: narrowQuery.matches,
      activeNodeId: state.active >= 0 ? NODES[state.active].id : NODES[0].id,
      activeNodeIndex: state.active >= 0 ? state.active : 0,
      arrivedNodeId: state.arrivedNodeId,
      playingNodeId: state.playingNodeId,
      stageMoving: state.stageMoving,
      tetherPhase: state.tetherPhase,
      reducedMotion: scene.reduced,
      zoom: Number(scene.zoom.toFixed(3)),
      hudScaleRatio: Number(state.hudR.toFixed(4)),
      activeCardRect: heroRect,
      leftWingRect,
      chatChassisRect,
      cardClearsHud: panelsClear
    };
  }

  function onStateChange(fn) {
    if (typeof fn === 'function') {
      stateListeners.push(fn);
    }
  }

  // Boot Sequence
  buildMapAndTethers();
  applyLayout();
  bindInteractions();
  document.body.dataset.sceneState = '3d';

  new MutationObserver(() => {
    const nextReduced = document.body.dataset.motion === 'reduced';
    if (scene.reduced === nextReduced) return;
    scene.reduced = nextReduced;
    if (state.active >= 0 && !state.transition) {
      drawTethers(1, false);
    }
    ensureFrameLoop();
  }).observe(document.body, {
    attributes: true,
    attributeFilter: ['data-motion']
  });

  const initialDest = resolveUrlDestination();
  const bootParams = new URLSearchParams(global.location.search || '');
  const forcePlay = bootParams.get('play') === '1';
  const forcePoster = bootParams.get('poster') === '1';

  if (initialDest.index >= 0) {
    document.body.dataset.intro = 'closed';
    state.introVeiled = false;
    state.pitch = scene.pitch;
    state.roll = scene.roll;
    state.zoom = scene.zoom;

    const initialNode = NODES[initialDest.index];
    const isDirectSSR = document.body.getAttribute('data-initial-node-id') === initialNode.id;
    goToStation(initialNode.id, {
      immediate: scene.reduced,
      preserveSSR: isDirectSSR,
      historyMode: initialDest.canonicalizeHash ? 'replace' : 'none',
      force: true
    });

    if (forcePlay) {
      openNodeMedia(initialNode.id, { autoplay: false, immediate: scene.reduced });
    } else if (!forcePoster && initialNode.video && initialNode.video.embedUrl) {
      // Google Video Watch-Page Indexing: mount single visible iframe on direct video watch URLs
      openNodeMedia(initialNode.id, { autoplay: false, immediate: true });
    }
  } else {
    enterOverviewMode({
      immediate: true,
      historyMode: initialDest.canonicalizeHash ? 'replace' : 'none'
    });
  }

  ensureFrameLoop();

  global.SceneEngine = {
    enterOverviewMode,
    goToStation,
    stepJourney,
    openNodeMedia,
    closeNodeMedia,
    toggleNodeMedia,
    fitMap,
    focusHub,
    zoomAt,
    setMapFilter,
    setIntroVeil,
    fireIntroLaunchFx,
    clearRailPreview: () => showRailPreview(''),
    onStateChange,
    getDiagnostics
  };

  Object.defineProperty(global, '__PORTFOLIO_3D_DIAGNOSTICS__', {
    configurable: true,
    get: getDiagnostics
  });
})(window);
