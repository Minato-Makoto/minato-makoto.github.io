/* =========================================================================
   MINATO MAKOTO — CANONICAL 13-NODE SPATIAL ADAPTER & PRESENTATION HELPERS
   ========================================================================= */
(function (global) {
  'use strict';

  const CAM_STATION_DIST = 535;

  // Deterministic Mulberry32 PRNG (living-3d Causal & Reproducible Field Contract)
  function createSeededRandom(seed) {
    let a = (Number(seed) >>> 0) || 1;
    return function nextRandom() {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const NODE_STAGE_LAYOUT = {
    'genesis-node': {
      overviewPos: { x: -410, y: 420, z: 0, ry: 0.12 },
      journeyPos: { x: -120, y: -4, z: 0, ry: 0.08 },
      accent: '#ff4425',
      motif: 'lattice'
    },
    'harmony-card': {
      overviewPos: { x: -125, y: 315, z: -10, ry: 0.09 },
      journeyPos: { x: -125, y: 4, z: -900, ry: 0.08 },
      accent: '#ff4425',
      motif: 'anamorphic'
    },
    'daydream-card': {
      overviewPos: { x: 160, y: 315, z: -15, ry: 0.06 },
      journeyPos: { x: -115, y: -8, z: -1800, ry: 0.07 },
      accent: '#cfece6',
      motif: 'velocity'
    },
    'hithegioi-card': {
      overviewPos: { x: -410, y: 210, z: -20, ry: 0.12 },
      journeyPos: { x: -125, y: -6, z: -2700, ry: 0.08 },
      accent: '#e2ab4b',
      motif: 'waveform'
    },
    'vib-itsher-node': {
      overviewPos: { x: -125, y: 105, z: -30, ry: 0.09 },
      journeyPos: { x: -115, y: 6, z: -3600, ry: 0.08 },
      accent: '#ff4425',
      motif: 'lattice'
    },
    'motor-fest-card': {
      overviewPos: { x: 160, y: 105, z: -35, ry: 0.06 },
      journeyPos: { x: -125, y: -8, z: -4500, ry: 0.08 },
      accent: '#cfece6',
      motif: 'velocity'
    },
    'doraemon-tvc-card': {
      overviewPos: { x: -410, y: 0, z: -40, ry: 0.12 },
      journeyPos: { x: -115, y: 6, z: -5400, ry: 0.07 },
      accent: '#e2ab4b',
      motif: 'anamorphic'
    },
    'mv-le-card': {
      overviewPos: { x: -125, y: -105, z: -50, ry: 0.09 },
      journeyPos: { x: -125, y: -8, z: -6300, ry: 0.08 },
      accent: '#ff4425',
      motif: 'waveform'
    },
    'dong-co-lau-card': {
      overviewPos: { x: 160, y: -105, z: -55, ry: 0.06 },
      journeyPos: { x: -115, y: 4, z: -7200, ry: 0.08 },
      accent: '#cfece6',
      motif: 'anamorphic'
    },
    'ThaiLong-card': {
      overviewPos: { x: -410, y: -210, z: -60, ry: 0.12 },
      journeyPos: { x: -125, y: -8, z: -8100, ry: 0.08 },
      accent: '#e2ab4b',
      motif: 'anamorphic'
    },
    'microlife-bts-card': {
      overviewPos: { x: -125, y: -315, z: -70, ry: 0.09 },
      journeyPos: { x: -115, y: 6, z: -9000, ry: 0.07 },
      accent: '#cfece6',
      motif: 'telemetry'
    },
    '2ndchance-card': {
      overviewPos: { x: 160, y: -315, z: -75, ry: 0.06 },
      journeyPos: { x: -125, y: -8, z: -9900, ry: 0.08 },
      accent: '#ff4425',
      motif: 'telemetry'
    },
    'PhongNguaDotQuy-card': {
      overviewPos: { x: -410, y: -420, z: -80, ry: 0.12 },
      journeyPos: { x: -120, y: 0, z: -10800, ry: 0.07 },
      accent: '#ff4425',
      motif: 'telemetry'
    }
  };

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

  function renderDossierSheetHTML(node) {
    const dossier = node && node.dossier;
    if (!dossier) return '';

    if (dossier.kind === 'profile') {
      const cells = (dossier.timeline || []).map((item, idx) => `
        <div class="sheet-cell" style="--cell-i:${idx}"><b>${escapeHtml(item.period)}</b><span>${escapeHtml(item.role)}</span></div>
      `).join('');

      const skills = (dossier.skills || []).map((skill) => `
        <div class="skill-meter">
          <div class="skill-meter-top"><span>${escapeHtml(skill.label)}</span><i data-text-fx="telemetry">${Number(skill.pct)}%</i></div>
          <div class="skill-track"><div class="skill-fill" style="--pct:${Number(skill.pct)}%"></div></div>
        </div>
      `).join('');

      const author = global.PortfolioCatalog && global.PortfolioCatalog.author;
      const contactBar = author ? `
        <div class="sheet-contact-row">
          <span class="sheet-contact-label">Liên hệ trực tiếp</span>
          <div class="sheet-contact-links">
            <a class="sheet-contact-link" href="mailto:${escapeHtml(author.email)}">Gửi email · ${escapeHtml(author.email)}</a>
            <a class="sheet-contact-link" href="tel:${escapeHtml(author.phoneE164)}">Gọi / Zalo · ${escapeHtml(author.phoneDisplay)}</a>
          </div>
        </div>
      ` : '';

      return `
        <div class="node-data-sheet">
          <div>
            <div class="sheet-head-anim">
              <h3 data-text-fx="cipher">${escapeHtml(dossier.heading)}</h3>
              <p>${escapeHtml(dossier.quote)}</p>
            </div>
            <div class="sheet-grid">${cells}</div>
          </div>
          <div>
            <div class="sheet-skills-bars">${skills}</div>
            ${contactBar}
          </div>
        </div>
      `;
    }

    if (dossier.kind === 'roster') {
      const cells = (dossier.roster || []).map((item, idx) => `
        <div class="sheet-cell" style="--cell-i:${idx}"><b>${escapeHtml(item.brand)}</b><span>${escapeHtml(item.detail)}</span></div>
      `).join('');

      return `
        <div class="node-data-sheet">
          <div>
            <div class="sheet-head-anim">
              <h3 data-text-fx="cipher">${escapeHtml(dossier.heading)}</h3>
              <p><strong>${escapeHtml(dossier.leadLabel)}</strong> ${escapeHtml(dossier.leadText)}</p>
            </div>
            <div class="sheet-grid">${cells}</div>
          </div>
          <div class="sheet-head-anim"><strong>${escapeHtml(dossier.scopeLabel)}</strong> ${escapeHtml(dossier.scopeText)}</div>
        </div>
      `;
    }

    return '';
  }

  // Domain-Specific Optical & Post-Production Schematic Poster Generator (690x444 matches --node-w / --node-h)
  function buildPosterSVG(node, index) {
    const W = 690;
    const H = 444;
    const CX = W * 0.5;
    const CY = H * 0.5;
    const rng = createSeededRandom((index + 1) * 7919 + 314);
    const motif = node.motif || 'anamorphic';
    const accent = node.accent || '#cfece6';
    const lineDim = 'rgba(236,232,223,0.11)';
    const lineMid = 'rgba(236,232,223,0.22)';
    const phosDim = 'rgba(207,236,230,0.20)';

    let signatureLayer = '';

    if (motif === 'lattice') {
      // Archetype 1: Producer / Systems Constellation & Isometric Operator Graph
      const pts = [
        [152, 138], [264, 108], [254, 222], [168, 304],
        [CX, 152], [CX, 292],
        [436, 114], [442, 222], [538, 148], [526, 298]
      ];
      const edges = [
        [0, 1], [0, 2], [2, 3], [1, 4], [2, 4], [2, 5], [3, 5],
        [4, 6], [4, 7], [5, 7], [6, 8], [7, 8], [7, 9], [5, 9]
      ];
      let curves = '';
      for (let e = 0; e < edges.length; e++) {
        const a = pts[edges[e][0]];
        const b = pts[edges[e][1]];
        const mx = (a[0] + b[0]) * 0.5;
        const hot = (e + index) % 4 === 0;
        curves += `<path d="M${a[0]},${a[1]} C${mx},${a[1]} ${mx},${b[1]} ${b[0]},${b[1]}" fill="none" stroke="${hot ? accent : phosDim}" stroke-width="${hot ? 1.35 : 0.95}" stroke-opacity="${hot ? 0.68 : 0.45}"/>`;
      }
      let sockets = '';
      for (let p = 0; p < pts.length; p++) {
        const hot = p === 4 || p === 7 || p === (index % pts.length);
        sockets += `<circle cx="${pts[p][0]}" cy="${pts[p][1]}" r="${hot ? 5.2 : 3.4}" fill="#070706" stroke="${hot ? accent : lineMid}" stroke-width="1.3"/>`;
        if (hot) {
          sockets += `<circle class="poster-pulse" cx="${pts[p][0]}" cy="${pts[p][1]}" r="2.2" fill="${accent}"/>`;
        }
      }
      signatureLayer = `
        <rect x="88" y="66" width="514" height="312" fill="none" stroke="${lineDim}" stroke-dasharray="4 6"/>
        <circle class="orbit-ring-cw" cx="${CX}" cy="${CY}" r="136" fill="none" stroke="${lineMid}" stroke-width="1" stroke-dasharray="18 8 3 8"/>
        <circle class="orbit-ring-ccw" cx="${CX}" cy="${CY}" r="92" fill="none" stroke="${accent}" stroke-opacity="0.45" stroke-width="1.15" stroke-dasharray="6 8"/>
        ${curves}
        ${sockets}
      `;
    } else if (motif === 'anamorphic') {
      // Archetype 2: Cinema Anamorphic 2.39:1 Ground Glass & Multi-Element Prime Lens Cutaway
      const cropH = Math.round(W / 2.39);
      const cropY = Math.round((H - cropH) * 0.5);
      let vernier = '';
      for (let t = -12; t <= 12; t++) {
        const tx = CX + t * 21;
        const tickH = t === 0 ? 14 : (t % 4 === 0 ? 9 : 4.5);
        vernier += `<line x1="${tx}" y1="${cropY + cropH - tickH}" x2="${tx}" y2="${cropY + cropH}" stroke="${t === 0 ? accent : lineMid}" stroke-width="1"/>`;
      }
      let iris = '';
      const blades = 8;
      for (let b = 0; b < blades; b++) {
        const a0 = (b / blades) * Math.PI * 2 + index * 0.2;
        const a1 = a0 + 0.92;
        const x1 = (CX + Math.cos(a0) * 62).toFixed(1);
        const y1 = (CY + Math.sin(a0) * 62).toFixed(1);
        const x2 = (CX + Math.cos(a1) * 108).toFixed(1);
        const y2 = (CY + Math.sin(a1) * 108).toFixed(1);
        iris += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${b % 2 === 0 ? phosDim : lineDim}" stroke-width="1"/>`;
      }
      signatureLayer = `
        <rect x="48" y="${cropY}" width="${W - 96}" height="${cropH}" fill="none" stroke="${lineMid}" stroke-width="1"/>
        <path d="M 228,${cropY + 18} Q 186,${CY} 228,${cropY + cropH - 18}" fill="none" stroke="${phosDim}" stroke-width="1.25"/>
        <path class="poster-pulse" d="M 254,${cropY + 30} Q 222,${CY} 254,${cropY + cropH - 30}" fill="none" stroke="${accent}" stroke-opacity="0.72" stroke-width="1.35"/>
        <path d="M 462,${cropY + 18} Q 504,${CY} 462,${cropY + cropH - 18}" fill="none" stroke="${phosDim}" stroke-width="1.25"/>
        <path class="poster-pulse" d="M 436,${cropY + 30} Q 468,${CY} 436,${cropY + cropH - 30}" fill="none" stroke="${accent}" stroke-opacity="0.72" stroke-width="1.35"/>
        <circle class="orbit-ring-cw" cx="${CX}" cy="${CY}" r="112" fill="none" stroke="${accent}" stroke-opacity="0.48" stroke-width="1.3" stroke-dasharray="28 8 4 8"/>
        <circle class="orbit-ring-ccw" cx="${CX}" cy="${CY}" r="66" fill="none" stroke="${lineMid}" stroke-width="1" stroke-dasharray="5 7"/>
        ${iris}
        ${vernier}
      `;
    } else if (motif === 'velocity') {
      // Archetype 3: High-Speed Event / Motorsport Shutter Tachometer & Perspective Vectors
      let rays = '';
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2 + 0.19;
        const rIn = 84 + (i % 3) * 14;
        const rOut = 178 + Math.round(rng() * 68);
        const x1 = (CX + Math.cos(ang) * rIn).toFixed(1);
        const y1 = (CY + Math.sin(ang) * rIn * 0.68).toFixed(1);
        const x2 = (CX + Math.cos(ang) * rOut).toFixed(1);
        const y2 = (CY + Math.sin(ang) * rOut * 0.68).toFixed(1);
        const hot = i % 4 === index % 4;
        rays += `<line ${hot ? 'class="poster-pulse"' : ''} x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${hot ? accent : lineMid}" stroke-opacity="${hot ? 0.78 : 0.35}" stroke-width="${hot ? 1.55 : 0.95}"/>`;
      }
      let trackTicks = '';
      for (let k = 0; k < 28; k++) {
        const x = 74 + k * 19.6;
        const h = 8 + Math.round(rng() * 34);
        const hot = k % 5 === index % 5;
        trackTicks += `<rect x="${x.toFixed(1)}" y="${(326 - h * 0.5).toFixed(1)}" width="2.4" height="${h}" fill="${hot ? accent : lineDim}" opacity="${hot ? 0.72 : 0.85}"/>`;
      }
      signatureLayer = `
        <ellipse cx="${CX}" cy="${CY}" rx="236" ry="142" fill="none" stroke="${lineDim}" stroke-width="1" stroke-dasharray="10 6"/>
        <circle class="orbit-ring-cw" cx="${CX}" cy="${CY}" r="126" fill="none" stroke="${accent}" stroke-opacity="0.56" stroke-width="1.5" stroke-dasharray="42 12 6 12"/>
        <circle class="orbit-ring-ccw" cx="${CX}" cy="${CY}" r="82" fill="none" stroke="${phosDim}" stroke-width="1.1" stroke-dasharray="8 6"/>
        ${rays}
        ${trackTicks}
      `;
    } else if (motif === 'waveform') {
      // Archetype 4: Colorist Luma Waveform, Tone-Mapping S-Curve & 35mm Keykode Perforations
      let wavePtsA = '';
      let wavePtsB = '';
      for (let s = 0; s <= 48; s++) {
        const t = s / 48;
        const x = 66 + t * (W - 132);
        const env = Math.sin(t * Math.PI);
        const yA = CY - Math.sin(t * Math.PI * 5 + index * 0.8) * 68 * env - Math.cos(t * 13 + index) * 16 * env;
        const yB = CY + Math.cos(t * Math.PI * 4 + index * 1.1) * 52 * env;
        wavePtsA += `${s === 0 ? 'M' : 'L'}${x.toFixed(1)},${yA.toFixed(1)} `;
        wavePtsB += `${s === 0 ? 'M' : 'L'}${x.toFixed(1)},${yB.toFixed(1)} `;
      }
      let perfs = '';
      for (let p = 0; p < 18; p++) {
        const px = 68 + p * 32;
        perfs += `<rect x="${px}" y="58" width="12" height="6" rx="1.5" fill="none" stroke="${lineDim}" stroke-width="1"/>`;
        perfs += `<rect x="${px}" y="${H - 64}" width="12" height="6" rx="1.5" fill="none" stroke="${lineDim}" stroke-width="1"/>`;
      }
      signatureLayer = `
        ${perfs}
        <path d="M 108,334 C 248,330 442,114 582,110" fill="none" stroke="${lineMid}" stroke-width="1.15" stroke-dasharray="5 5"/>
        <path d="${wavePtsB.trim()}" fill="none" stroke="${phosDim}" stroke-width="1.2"/>
        <path class="poster-pulse" d="${wavePtsA.trim()}" fill="none" stroke="${accent}" stroke-opacity="0.86" stroke-width="1.75"/>
        <circle class="orbit-ring-cw" cx="${CX}" cy="${CY}" r="96" fill="none" stroke="${lineMid}" stroke-width="1" stroke-dasharray="16 8"/>
        <circle class="orbit-ring-ccw" cx="${CX}" cy="${CY}" r="62" fill="none" stroke="${accent}" stroke-opacity="0.42" stroke-width="1" stroke-dasharray="4 6"/>
      `;
    } else {
      // Archetype 5: Broadcast Multi-Cam Safe Frame & Precision Biometric / Studio Oscilloscope
      let pulsePath = '';
      for (let s = 0; s <= 60; s++) {
        const t = s / 60;
        const x = 68 + t * (W - 136);
        const beatA = Math.exp(-Math.pow((t - 0.34) / 0.028, 2)) * -84;
        const beatB = Math.exp(-Math.pow((t - 0.375) / 0.018, 2)) * 46;
        const beatC = Math.exp(-Math.pow((t - 0.68) / 0.032, 2)) * -64;
        const ripple = Math.sin(t * Math.PI * 8 + index) * 6;
        const y = CY + beatA + beatB + beatC + ripple;
        pulsePath += `${s === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)} `;
      }
      signatureLayer = `
        <rect x="64" y="56" width="${W - 128}" height="${H - 112}" fill="none" stroke="${lineDim}" stroke-width="1"/>
        <rect x="102" y="84" width="${W - 204}" height="${H - 168}" fill="none" stroke="${lineMid}" stroke-width="0.9" stroke-dasharray="6 6"/>
        <path class="poster-pulse" d="${pulsePath.trim()}" fill="none" stroke="${accent}" stroke-opacity="0.88" stroke-width="1.75"/>
        <circle class="orbit-ring-cw" cx="${CX}" cy="${CY}" r="108" fill="none" stroke="${phosDim}" stroke-width="1.15" stroke-dasharray="20 7 4 7"/>
        <circle class="orbit-ring-ccw" cx="${CX}" cy="${CY}" r="70" fill="none" stroke="${lineMid}" stroke-width="1" stroke-dasharray="5 7"/>
      `;
    }

    return `
      <svg class="poster-art" viewBox="0 0 690 444" preserveAspectRatio="xMidYMid slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
        <defs>
          <radialGradient id="glow-${index}" cx="50%" cy="50%" r="58%">
            <stop offset="0%" stop-color="${accent}" stop-opacity="0.19"/>
            <stop offset="62%" stop-color="#0a0a09" stop-opacity="0.94"/>
            <stop offset="100%" stop-color="#070706" stop-opacity="1"/>
          </radialGradient>
        </defs>
        <rect width="690" height="444" fill="url(#glow-${index})"/>
        <line x1="0" y1="${CY}" x2="${W}" y2="${CY}" stroke="rgba(236,232,223,0.08)" stroke-width="1"/>
        <line x1="${CX}" y1="0" x2="${CX}" y2="${H}" stroke="rgba(236,232,223,0.08)" stroke-width="1"/>
        <line x1="0" y1="0" x2="${W}" y2="${H}" stroke="rgba(236,232,223,0.032)" stroke-width="1"/>
        <line x1="${W}" y1="0" x2="0" y2="${H}" stroke="rgba(236,232,223,0.032)" stroke-width="1"/>
        ${signatureLayer}
      </svg>
    `;
  }

  const catalog = global.PortfolioCatalog;
  if (!catalog || !Array.isArray(catalog.nodes)) {
    throw new Error('PortfolioCatalog is missing. Ensure /assets/js/catalog-data.js is loaded before nodes-data.js.');
  }

  const OVERVIEW_SHORT_TITLES = {
    'genesis-node': 'Lương Bảo Huy',
    'harmony-card': 'Harmony 2025',
    'daydream-card': 'Day Dreams Final 2024',
    'hithegioi-card': 'BLACKA – Hi Thế Giới',
    'vib-itsher-node': 'VIB “It’s Her” & 2024',
    'motor-fest-card': 'Motor Fest 2023',
    'doraemon-tvc-card': 'Doraemon × LipIce',
    'mv-le-card': 'MV Lé — Dr Roc',
    'dong-co-lau-card': 'Đồng Cỏ Lau',
    'ThaiLong-card': 'Thái Long Yến Tiệc',
    'microlife-bts-card': 'Microlife Talkshow',
    '2ndchance-card': 'The 2nd Chance',
    'PhongNguaDotQuy-card': 'Phòng Ngừa Đột Quỵ'
  };

  function getOverviewShortTitle(node) {
    if (!node) return '';
    if (Object.prototype.hasOwnProperty.call(OVERVIEW_SHORT_TITLES, node.id)) {
      return OVERVIEW_SHORT_TITLES[node.id];
    }
    const full = String(node.title || '').trim();
    if (full.length <= 22) return full;
    const splitMatch = full.match(/^(.+?)(?:\s+[–—|&]\s+|\s+\(|\s+ft\.)/i);
    if (splitMatch && splitMatch[1].length >= 6) return splitMatch[1].trim();
    return `${full.slice(0, 20).trim()}…`;
  }

  const NODES = catalog.nodes.map((item, idx) => {
    const layout = NODE_STAGE_LAYOUT[item.id];
    if (!layout) {
      throw new Error(`Missing spatial stage layout for node ID "${item.id}".`);
    }
    return Object.assign({}, item, {
      index: idx,
      overviewShortTitle: getOverviewShortTitle(item),
      overviewPos: layout.overviewPos,
      journeyPos: layout.journeyPos,
      accent: layout.accent,
      motif: layout.motif
    });
  });

  const NODE_BY_ID = Object.create(null);
  const NODE_BY_SLUG = Object.create(null);
  NODES.forEach((node) => {
    NODE_BY_ID[node.id] = node;
    NODE_BY_SLUG[node.slug] = node;
  });

  function getNodeById(nodeId) {
    return Object.prototype.hasOwnProperty.call(NODE_BY_ID, nodeId) ? NODE_BY_ID[nodeId] : null;
  }

  function getNodeIndexById(nodeId) {
    const node = getNodeById(nodeId);
    return node ? node.index : -1;
  }

  function getNodeIndexBySlug(slug) {
    const clean = String(slug || '').replace(/^\/+|\/+$/g, '');
    const node = Object.prototype.hasOwnProperty.call(NODE_BY_SLUG, clean) ? NODE_BY_SLUG[clean] : null;
    return node ? node.index : -1;
  }

  global.PortfolioData = {
    CAM_STATION_DIST,
    CATALOG: catalog,
    SITE: catalog.site,
    AUTHOR: catalog.author,
    WITNESS: catalog.witness,
    NODES,
    NODE_BY_ID,
    NODE_BY_SLUG,
    getNodeById,
    getNodeIndexById,
    getNodeIndexBySlug,
    getOverviewShortTitle,
    buildPosterSVG,
    renderDossierSheetHTML,
    createSeededRandom,
    splitGraphemes,
    escapeHtml
  };
})(window);
