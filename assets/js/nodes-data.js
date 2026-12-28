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
    'Blueprint',
    'Phim thương hiệu',
    'Sự kiện',
    'Music video',
    'Recap',
    'TVC',
    'Music video',
    'Phim thương hiệu',
    'Quảng cáo',
    'Hậu trường',
    'TVC',
    'Talkshow'
  ];

  // Curated discipline & exploration groups for Tactical Map Filter
  const NODE_GROUPS = {
    'genesis-node': 'dossier',
    'blueprint-node': 'dossier',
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
    { id: 'dossier', label: 'Hồ sơ & AI', count: 2 },
    { id: 'producer', label: 'Producer · Trọn gói', count: 3 },
    { id: 'postvfx', label: 'MV & Post / VFX', count: 4 },
    { id: 'brand', label: 'Thương hiệu & Talkshow', count: 4 }
  ];

  // Saved 2552x1320 Layout Studio Master Calibration (committed in 144d66f)
  const DEFAULT_POINTS = [
    [800, 450, 272],
    [1220, 450, 200],
    [1107, 211, 192],
    [380, 450, 200],
    [493, 211, 192],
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
    [4, 5], [2, 5], [11, 6], [12, 6],
    [4, 7], [2, 8], [11, 9], [12, 10],
    [3, 7], [3, 9], [1, 8], [1, 10]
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
    mediaBadge: node.id === 'blueprint-node' ? '◆ So sánh' : node.mediaType === 'sheet' ? '◆ Hồ sơ' : '▶ Phim'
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
  // - Node 00 (genesis-node): 5 Isekai/P3R Skewed Operator Status Bars
  // - Node 01: Living Prompt author note
  // - Nodes 02..12: Film Production Specs
  function renderLeftWingData(node, isMediaOpen) {
    const d = node && node.dossier;

    if (d && d.kind === 'profile') {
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
        heading: 'Kỹ năng',
        descriptionHTML: `<div class="status-bars-stack">${barsHTML}</div>`,
        actionsHTML: ''
      };
    }

    if (d?.kind === 'blueprint') {
      return {
        heading: 'Góc tác giả',
        descriptionHTML: `<h3>Vì sao tôi viết Living Prompt?</h3>` +
          d.authorNote.map(p => `<p>${escapeHtml(p)}</p>`).join('') +
          '<div class="bp-signature">Lương Bảo Huy</div>',
        actionsHTML: ''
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
        .map(({ label, url }) => `
          <a class="alt" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer"
             aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}">
            <svg aria-hidden="true" width="18" height="18" fill="currentColor">
              <use href="/assets/images/arkshift/socials.svg#${escapeHtml(label.toLowerCase())}"></use>
            </svg>
            <span>${escapeHtml(label)}</span>
          </a>`)
        .join('');

      return `
        <div class="sheet" data-sheet-kind="profile">
          <div class="sheet-banner sheet-banner-profile">
            <img class="sheet-node00-crest" src="/assets/images/arkshift/node-00-icon.svg" alt="" width="42" height="42">
            <div class="sheet-banner-copy">
              <div class="sheet-banner-top">
                <h3>${escapeHtml(AUTHOR.name)}</h3>
                <span class="sheet-dob-tag">${escapeHtml(AUTHOR.birthDate)}</span>
              </div>
              <div class="sheet-roles">${AUTHOR.titles.map(escapeHtml).join(' · ')}</div>
              <p>${escapeHtml(d.quote)}</p>
            </div>
          </div>
          <div class="sheet-sec-label">Kinh nghiệm</div>
          <div class="timeline-grid">${timelineHTML}</div>
          <div class="sheet-sec-label">Liên hệ</div>
          <div class="sheet-links">
            <div class="sheet-direct">
              <a href="mailto:${escapeHtml(AUTHOR.email)}"><span aria-hidden="true">✉</span> ${escapeHtml(AUTHOR.email)}</a>
              <a href="tel:${escapeHtml(AUTHOR.phoneE164)}" aria-label="Zalo / Điện thoại ${escapeHtml(AUTHOR.phoneDisplay)}">
                <span aria-hidden="true">☎ Zalo / ĐT ·</span> ${escapeHtml(AUTHOR.phoneDisplay)}
              </a>
            </div>
            <div class="sheet-socials">${socialsHTML}</div>
          </div>
        </div>`;
    }

    return '';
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
