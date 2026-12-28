/* =========================================================================
   MINATO MAKOTO — CANONICAL 13-NODE ARKSHIFT DATA & DOSSIER ADAPTER
   Exports: window.PortfolioData
   ========================================================================= */
(function (global) {
  'use strict';

  const CATALOG = global.PortfolioCatalog;
  if (!CATALOG || !Array.isArray(CATALOG.nodes)) {
    throw new Error('PortfolioCatalog missing or invalid before nodes-data.js');
  }

  const SITE = CATALOG.site;
  const AUTHOR = CATALOG.author;
  const WITNESS = CATALOG.witness;

  const SHORT_LABELS = [
    'Hồ sơ',
    'Phim thương hiệu',
    'Sự kiện',
    'Music video',
    'Chiến dịch',
    'Recap',
    'TVC',
    'Music video',
    'Phim thương hiệu',
    'Quảng cáo',
    'Hậu trường',
    'TVC',
    'Talkshow'
  ];

  // Curated discipline & exploration groups for Tactical Map Filter & Quick-Jump Directory
  const NODE_GROUPS = {
    'genesis-node': 'dossier',
    'vib-itsher-node': 'dossier',
    'harmony-card': 'producer',
    'daydream-card': 'producer',
    'microlife-bts-card': 'producer',
    'hithegioi-card': 'postvfx',
    'motor-fest-card': 'postvfx',
    'doraemon-tvc-card': 'postvfx',
    'mv-le-card': 'postvfx',
    'dong-co-lau-card': 'brand',
    'ThaiLong-card': 'brand',
    '2ndchance-card': 'brand',
    'PhongNguaDotQuy-card': 'brand'
  };

  const FILTER_GROUPS = [
    { id: 'all', label: 'Tất cả', count: CATALOG.nodes.length },
    { id: 'dossier', label: 'Hồ sơ & KV', count: 2 },
    { id: 'producer', label: 'Producer · Trọn gói', count: 3 },
    { id: 'postvfx', label: 'MV & Post / VFX', count: 4 },
    { id: 'brand', label: 'Thương hiệu & Talkshow', count: 4 }
  ];

  // Saved 2552x1320 Layout Studio Master Calibration (committed in 144d66f)
  const DEFAULT_POINTS = [
    [800, 450, 272],
    [493, 211, 192],
    [1107, 211, 192],
    [380, 450, 200],
    [1220, 450, 200],
    [800, 122, 186],
    [800, 766, 186],
    [151, 255, 180],
    [1449, 255, 180],
    [151, 645, 180],
    [1449, 645, 180],
    [493, 689, 192],
    [1107, 689, 192]
  ];

  const MAP_EDGES = [
    [0, 1], [0, 2], [0, 3], [0, 4], [0, 11], [0, 12],
    [1, 5], [2, 5], [11, 6], [12, 6],
    [1, 7], [2, 8], [11, 9], [12, 10],
    [3, 7], [3, 9], [4, 8], [4, 10]
  ];

  // Six open circuit tracks automatically extend if future entries are appended to _data/catalog.json
  const OUTBOUND_ARMS = [
    [7, -1, -1],
    [8, 1, -1],
    [9, -1, 1],
    [10, 1, 1],
    [5, 0, -1],
    [6, 0, 1]
  ];

  for (let i = DEFAULT_POINTS.length; i < CATALOG.nodes.length; i++) {
    const arm = OUTBOUND_ARMS[(i - 13) % OUTBOUND_ARMS.length];
    const [parent, dx, dy] = arm;
    const [px, py] = DEFAULT_POINTS[parent];
    DEFAULT_POINTS.push([px + dx * 330, py + dy * (dx ? 120 : 275), 186]);
    MAP_EDGES.push([parent, i]);
    arm[0] = i;
  }

  const SAVED_LAYOUT = {
    refViewport: {
      width: 2552,
      height: 1320,
      ui: 1.35
    },
    cards: Object.fromEntries(
      CATALOG.nodes.map((n, idx) => {
        const [x, y, width] = DEFAULT_POINTS[idx];
        return [n.id, { x, y, width, scale: 1 }];
      })
    ),
    scene: {
      zoom: 0.61,
      size: 1,
      pitch: 9,
      roll: -2.5,
      x: -71.25,
      y: -2.07,
      blur: 10,
      dim: 0.5,
      parallax: 1,
      auraHeight: 43,
      auraIntensity: 1.12,
      cCrimson: '#ec1237',
      cEmber: '#ff3557',
      cIvory: '#f8f1e6',
      cRift: '#9848ea'
    },
    hud: {
      mainWidth: 666,
      mainScale: 1.1,
      mainX: 0,
      mainY: -45,
      hudWidth: 378,
      hudScale: 1.2,
      leftScale: 1,
      leftX: 120,
      leftY: 185,
      leftRy: 17.5,
      leftRz: -3,
      rightScale: 1.05,
      rightX: 90,
      rightY: -90,
      rightRy: -17,
      rightRz: 3,
      socketY: 50
    }
  };

  function createSeededRandom(seed) {
    let a = (Number(seed) >>> 0) || 1;
    return function nextRandom() {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const graphemeSegmenter = typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('vi', { granularity: 'grapheme' })
    : null;

  function splitGraphemes(text) {
    const normalized = String(text == null ? '' : text).normalize('NFC');
    if (graphemeSegmenter) {
      return Array.from(graphemeSegmenter.segment(normalized), (seg) => seg.segment);
    }
    return Array.from(normalized);
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str).replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[ch]));
  }

  const NODES = CATALOG.nodes.map((node, idx) => ({
    ...node,
    index: idx,
    shortCategory: SHORT_LABELS[idx] || String(node.category || '').split(' · ')[0],
    group: NODE_GROUPS[node.id] || (node.mediaType === 'sheet' ? 'dossier' : 'brand'),
    mediaBadge: node.mediaType === 'sheet' ? '◆ Hồ sơ' : '▶ Phim'
  }));

  const idToIndex = new Map();
  const slugToIndex = new Map();
  NODES.forEach((n, idx) => {
    idToIndex.set(n.id, idx);
    slugToIndex.set(n.slug, idx);
  });

  function getNodeIndexById(id) {
    return idToIndex.has(id) ? idToIndex.get(id) : -1;
  }

  function getNodeIndexBySlug(slug) {
    return slugToIndex.has(slug) ? slugToIndex.get(slug) : -1;
  }

  function getNodeById(id) {
    const idx = getNodeIndexById(id);
    return idx !== -1 ? NODES[idx] : null;
  }

  function buildStillHTML(node) {
    if (!node) {
      return '<img src="/assets/images/arkshift/node-00-stage.svg" data-code="00" alt="" draggable="false">';
    }
    if (node.stageArt) {
      return `<img src="${escapeHtml(node.stageArt)}" data-code="${escapeHtml(node.code)}" alt="" draggable="false">`;
    }
    if (node.posterImage) {
      return `<img src="${escapeHtml(node.posterImage)}" data-code="${escapeHtml(node.code)}" alt="" draggable="false">`;
    }
    return buildPosterSVG(node);
  }

  // Vector fallback poster synced with tokens.css (--node-w: 690px; --node-h: 444px)
  function buildPosterSVG(node) {
    const code = escapeHtml(node && node.code ? node.code : '00');
    const title = escapeHtml(node && node.title ? node.title : SITE.name);
    return `<svg viewBox="0 0 690 444" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${title}">
      <rect width="690" height="444" fill="#0d0916"/>
      <path d="M0 364 L690 250 L690 444 L0 444 Z" fill="#ec1237" fill-opacity="0.18"/>
      <text x="36" y="128" fill="#f8f1e6" fill-opacity="0.16" font-family="sans-serif" font-size="96" font-style="italic" font-weight="900">${code}</text>
      <text x="36" y="388" fill="#f8f1e6" font-family="sans-serif" font-size="26" font-weight="700">${title}</text>
    </svg>`;
  }

  function renderSpecRow(label, value) {
    return `<div class="row"><b>${escapeHtml(label)}</b><span>${escapeHtml(value)}</span></div>`;
  }

  // Left 2.5D Sub-HUD Content:
  // - Node 00 (genesis-node): 5 Isekai/P3R Skewed Operator Status Bars + Role Class Chips
  // - Node 04 (vib-itsher-node): Commercial Campaign Summary
  // - Nodes 01..03, 05..12: Film Production Specs
  function renderLeftWingData(node, isMediaOpen) {
    const d = node && node.dossier;

    if (d && d.kind === 'profile') {
      const chipsHTML = (AUTHOR.titles || [])
        .map((t) => `<span class="status-chip">${escapeHtml(t)}</span>`)
        .join('');

      const barsHTML = (d.skills || [])
        .map((s, idx) => {
          const pct = Math.max(0, Math.min(100, Number(s.pct) || 0));
          return `
            <div class="status-meter">
              <div class="status-meter-head">
                <span class="status-meter-name">${escapeHtml(s.label)}</span>
                <span class="status-meter-val" data-text-fx="telemetry">${pct}%</span>
              </div>
              <div class="status-track">
                <div class="status-fill" style="--pct:${pct}%;--bar-i:${idx}"></div>
              </div>
            </div>`;
        })
        .join('');

      return {
        heading: 'STATUS',
        descriptionHTML: `<div class="status-class-row">${chipsHTML}</div><div class="status-bars-stack">${barsHTML}</div>`,
        actionsHTML: `<button type="button" data-act="toggle-media">${isMediaOpen ? '✕ Đóng hồ sơ' : '◆ Mở hồ sơ'}</button><a class="sec" href="mailto:${escapeHtml(AUTHOR.email)}">Email ↗</a>`
      };
    }

    if (d && d.kind === 'roster') {
      const rowsHTML = (d.roster || [])
        .map((item) => renderSpecRow(item.brand, item.detail))
        .join('');

      return {
        heading: 'CHIẾN DỊCH',
        descriptionHTML: `<p>${escapeHtml(node.seoDescription)}</p>${rowsHTML}`,
        actionsHTML: `<button type="button" data-act="toggle-media">${isMediaOpen ? '✕ Đóng hồ sơ' : '◆ Mở hồ sơ'}</button><a class="sec" href="mailto:${escapeHtml(AUTHOR.email)}">Liên hệ ↗</a>`
      };
    }

    const providerName = node.mediaType === 'youtube' ? 'YouTube' : 'Google Drive';
    const providerShort = node.mediaType === 'youtube' ? 'YouTube' : 'Drive';
    const specsHTML =
      renderSpecRow('Thể loại', node.shortCategory) +
      renderSpecRow('Thực hiện', node.year) +
      renderSpecRow('Nguồn phim', providerName);

    const sourceLink = node.video && node.video.sourceUrl
      ? `<a class="sec" href="${escapeHtml(node.video.sourceUrl)}" target="_blank" rel="noopener noreferrer">${providerShort} ↗</a>`
      : '';

    return {
      heading: 'SẢN XUẤT',
      descriptionHTML: `<p>${escapeHtml(node.seoDescription)}</p>${specsHTML}`,
      actionsHTML: `<button type="button" data-act="toggle-media">${isMediaOpen ? '✕ Đóng video' : '▶ Phát ngay'}</button>${sourceLink}`
    };
  }

  // Center Main Stage Cyber-Shutter Overlay Content:
  // - Node 00 (genesis-node): Minato-sama's Full Personal & Career Dossier (with dedicated Node 00 Icon Crest)
  // - Node 04 (vib-itsher-node): Full 2024 Commercial Brand Roster & Scope
  function renderMainMediaSheetHTML(node) {
    const d = node && node.dossier;
    if (!d) return '';

    if (d.kind === 'profile') {
      const timelineHTML = (d.timeline || [])
        .map((item, idx) => `
          <div class="timeline-card" style="--item-i:${idx}">
            <small>${escapeHtml(item.period)}</small>
            <b>${escapeHtml(item.role)}</b>
          </div>`)
        .join('');

      const socialsHTML = (AUTHOR.socials || [])
        .map((s) => `<a class="alt" href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(s.label)} ↗</a>`)
        .join('');

      return `
        <div class="sheet" data-sheet-kind="profile">
          <div class="sheet-banner sheet-banner-profile">
            <img class="sheet-node00-crest" src="/assets/images/arkshift/node-00-icon.svg" alt="" width="42" height="42">
            <div class="sheet-banner-copy">
              <div class="sheet-banner-top">
                <h3>${escapeHtml(AUTHOR.name)} (${escapeHtml(AUTHOR.alternateName)})</h3>
                <span class="sheet-dob-tag">DOB · ${escapeHtml(AUTHOR.birthDate)}</span>
              </div>
              <p>${escapeHtml(d.quote)}</p>
            </div>
          </div>
          <div class="sheet-sec-label">// Hành trình sự nghiệp (2015 — 2026)</div>
          <div class="timeline-grid">${timelineHTML}</div>
          <div class="sheet-sec-label">// Liên hệ trực tiếp &amp; Hồ sơ mạng xã hội</div>
          <div class="sheet-links">
            <a href="mailto:${escapeHtml(AUTHOR.email)}">✉ ${escapeHtml(AUTHOR.email)}</a>
            <a href="tel:${escapeHtml(AUTHOR.phoneE164)}">☎ Zalo / ĐT · ${escapeHtml(AUTHOR.phoneDisplay)}</a>
            ${socialsHTML}
          </div>
        </div>`;
    }

    const rosterHTML = (d.roster || [])
      .map((item, idx) => `
        <div class="roster-card" style="--item-i:${idx}">
          <b>${escapeHtml(item.brand)}</b>
          <span>${escapeHtml(item.detail)}</span>
        </div>`)
      .join('');

    return `
      <div class="sheet" data-sheet-kind="roster">
        <div class="sheet-banner">
          <div class="sheet-banner-top">
            <h3>${escapeHtml(d.heading)}</h3>
            <span class="sheet-dob-tag">${escapeHtml(node.year)}</span>
          </div>
          <p><b>${escapeHtml(d.leadLabel)}</b> ${escapeHtml(d.leadText)}</p>
        </div>
        <div class="roster-grid">${rosterHTML}</div>
        <div class="sheet-scope"><b>${escapeHtml(d.scopeLabel)}</b> ${escapeHtml(d.scopeText)}</div>
      </div>`;
  }

  global.PortfolioData = {
    CATALOG,
    SITE,
    AUTHOR,
    WITNESS,
    NODES,
    SHORT_LABELS,
    NODE_GROUPS,
    FILTER_GROUPS,
    DEFAULT_POINTS,
    MAP_EDGES,
    OUTBOUND_ARMS,
    SAVED_LAYOUT,
    createSeededRandom,
    splitGraphemes,
    escapeHtml,
    getNodeById,
    getNodeIndexById,
    getNodeIndexBySlug,
    buildStillHTML,
    buildPosterSVG,
    renderLeftWingData,
    renderMainMediaSheetHTML
  };
})(window);
