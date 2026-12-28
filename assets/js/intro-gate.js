/* =========================================================================
   MINATO MAKOTO — OPTICAL INTRO GATE & 13-STATION DIRECTORY CONTROLLER
   Architecture:
   - Living 3D Stratified Peripheral Formula Field (seeded PRNG + dead-zone)
   - 39mm Anamorphic Gate Split + C1 Aerial Camera Dolly-In into Map / Station
   - Quick-Jump Visual Directory Drawer (accent-insensitive VN search + filter)
   Exports: window.IntroGate
   ========================================================================= */
(function (global) {
  'use strict';

  const Data = global.PortfolioData;
  const Engine = global.SceneEngine;
  const TextFX = global.TextFX;

  if (!Data || !Engine || document.body.dataset.sceneState !== '3d') return;

  const $ = (id) => document.getElementById(id);
  const { NODES, createSeededRandom } = Data;

  const introGateEl = $('intro-gate');
  const introFormulasEl = $('intro-formulas');
  const introViewfinderEl = $('intro-viewfinder');
  const enterMapBtn = $('btn-enter-map');
  const enterNode00Btn = $('btn-enter-node00');
  const enterFeaturedBtn = $('btn-enter-featured');
  const openIntroBtn = $('btn-open-intro');

  const toggleDirBtn = $('btn-toggle-directory');
  const closeDirBtn = $('btn-close-directory');
  const dirDrawerEl = $('directory-drawer');
  const dirBackdropEl = $('directory-backdrop');
  const dirSearchEl = $('directory-search');
  const dirListEl = $('directory-list');

  const isReduced = () => document.body.dataset.motion === 'reduced';
  const clampPct = (v) => Math.max(1, Math.min(97, v));

  // -------------------------------------------------------------------------
  // 1. SEEDED STRATIFIED PERIPHERAL FORMULA FIELD (Homage to main + Living 3D)
  // -------------------------------------------------------------------------
  const FORMULAS = [
    { text: 'f_px = H / (2 · tan(φ / 2))', accent: true },
    { text: 'det(R) = +1 · RH (+Y, −Z)', accent: false },
    { text: 'α(Δt) = 1 − exp(−λ · Δt)', accent: true },
    { text: 'h₀₀(τ) = 2τ³ − 3τ² + 1', accent: false },
    { text: 'E = mc²', accent: false },
    { text: 'e^(iπ) + 1 = 0', accent: true },
    { text: '∇ × E = −∂B / ∂t', accent: false },
    { text: '24.000 FPS · 180° SHUTTER', accent: true },
    { text: 'sagitta = r(1 − cos(π / N)) ≤ 0.5px', accent: false },
    { text: 'DaVinci WG → Rec.709 · γ 2.4', accent: true },
    { text: 'x(t) = A · cos(ωt + φ)', accent: false },
    { text: 'Δx · Δp ≥ ħ / 2', accent: false },
    { text: '39mm Normal · f/1.8 · 16:9', accent: true },
    { text: 'n_w = normalize((M⁻¹)ᵀ · n_l)', accent: false },
    { text: '∮ E · dl = −dΦ_B / dt', accent: false },
    { text: 'V = (1/6) ∑ p₀ · (p₁ × p₂) > 0', accent: true }
  ];

  // 16 outer-margin peripheral slots strictly outside central [22%..78% x 18%..82%] viewing cone
  // Right-side slots use `right` % so formulas never clip off narrow viewports or cross viewfinder brackets
  const PERIPHERAL_SLOTS = [
    { x: 2.4, y: 2.2, align: 'left', mobileY: 8.2 },
    { x: 28.0, y: 2.0, align: 'left', mobileY: null },
    { x: 28.0, y: 2.0, align: 'right', mobileY: null },
    { x: 2.4, y: 2.2, align: 'right', mobileY: 13.0 },
    { x: 1.8, y: 24.0, align: 'left', mobileY: null },
    { x: 1.8, y: 24.0, align: 'right', mobileY: null },
    { x: 1.6, y: 44.0, align: 'left', mobileY: null },
    { x: 1.6, y: 44.0, align: 'right', mobileY: null },
    { x: 1.8, y: 64.0, align: 'left', mobileY: null },
    { x: 1.8, y: 64.0, align: 'right', mobileY: null },
    { x: 2.2, y: 80.0, align: 'left', mobileY: null },
    { x: 2.2, y: 80.0, align: 'right', mobileY: null },
    { x: 2.4, y: 94.5, align: 'left', mobileY: 84.8 },
    { x: 28.0, y: 94.8, align: 'left', mobileY: null },
    { x: 28.0, y: 94.8, align: 'right', mobileY: null },
    { x: 2.4, y: 94.5, align: 'right', mobileY: 89.2 }
  ];

  let formulaIntervalId = 0;
  const formulaTimers = new Set();
  const occupiedSlots = new Set();
  let formulaCursor = 0;
  const rng = createSeededRandom(29031997);

  function addFormulaTimeout(fn, delayMs) {
    const id = setTimeout(() => {
      formulaTimers.delete(id);
      fn();
    }, delayMs);
    formulaTimers.add(id);
    return id;
  }

  function stopFormulaField() {
    if (formulaIntervalId) {
      clearInterval(formulaIntervalId);
      formulaIntervalId = 0;
    }
    formulaTimers.forEach((id) => clearTimeout(id));
    formulaTimers.clear();
    occupiedSlots.clear();
    if (introFormulasEl) {
      introFormulasEl.replaceChildren();
    }
  }

  function spawnPeripheralFormula(staticImmediate = false) {
    if (!introFormulasEl) return;
    const isNarrow = (global.innerWidth || 1440) <= 768;
    const freeIndices = [];
    for (let i = 0; i < PERIPHERAL_SLOTS.length; i++) {
      if (isNarrow && PERIPHERAL_SLOTS[i].mobileY === null) continue;
      if (!occupiedSlots.has(i)) freeIndices.push(i);
    }
    if (!freeIndices.length) return;

    const slotIdx = freeIndices[Math.floor(rng() * freeIndices.length)];
    occupiedSlots.add(slotIdx);

    const slot = PERIPHERAL_SLOTS[slotIdx];
    const baseY = isNarrow && slot.mobileY !== null ? slot.mobileY : slot.y;
    const jitterX = (rng() - 0.5) * 1.4;
    const jitterY = (rng() - 0.5) * 0.7;
    const entry = FORMULAS[formulaCursor % FORMULAS.length];
    formulaCursor += 1;

    const span = document.createElement('span');
    span.className = `intro-formula${entry.accent ? ' is-accent' : ''}`;
    if (slot.align === 'right') {
      span.style.right = `${Math.max(3, slot.x + jitterX).toFixed(2)}%`;
    } else {
      span.style.left = `${Math.max(3, slot.x + jitterX).toFixed(2)}%`;
    }
    span.style.top = `${clampPct(baseY + jitterY).toFixed(2)}%`;
    introFormulasEl.appendChild(span);

    if (staticImmediate) {
      span.textContent = entry.text;
      span.classList.add('is-visible');
      return;
    }

    requestAnimationFrame(() => span.classList.add('is-visible'));

    const chars = Array.from(entry.text);
    let idx = 0;
    const stepMs = 34 + Math.floor(rng() * 24);

    function typeNext() {
      if (!span.isConnected) return;
      idx += 1;
      span.textContent = chars.slice(0, idx).join('');
      if (idx < chars.length) {
        addFormulaTimeout(typeNext, stepMs);
      } else {
        addFormulaTimeout(() => {
          span.classList.add('is-fading');
          addFormulaTimeout(() => {
            span.remove();
            occupiedSlots.delete(slotIdx);
          }, 920);
        }, 1900 + Math.floor(rng() * 900));
      }
    }

    typeNext();
  }

  function startFormulaField() {
    stopFormulaField();
    if (!introFormulasEl) return;
    if (isReduced()) {
      for (let i = 0; i < 8; i++) {
        spawnPeripheralFormula(true);
      }
      return;
    }
    for (let i = 0; i < 5; i++) {
      spawnPeripheralFormula(false);
    }
    formulaIntervalId = setInterval(() => {
      if (document.hidden) return;
      if (occupiedSlots.size < 9) {
        spawnPeripheralFormula(false);
      }
    }, 620);
  }

  // -------------------------------------------------------------------------
  // 2. INTRO GATE LIFECYCLE & OPTICAL DOLLY-IN CHOREOGRAPHY
  // -------------------------------------------------------------------------
  let introClosingTimer = 0;

  function dismissImmediate() {
    if (!introGateEl) return;
    if (introClosingTimer) {
      clearTimeout(introClosingTimer);
      introClosingTimer = 0;
    }
    stopFormulaField();
    document.body.dataset.intro = 'closed';
    introGateEl.classList.remove('is-opening');
    introGateEl.hidden = true;
    introGateEl.inert = true;
    Engine.setIntroVeil(false, { immediate: true });
  }

  function enterPortfolio(targetNodeId = null) {
    if (!introGateEl || document.body.dataset.intro !== 'open') {
      if (targetNodeId) Engine.goToStation(targetNodeId, { historyMode: 'push' });
      return;
    }

    if (isReduced()) {
      dismissImmediate();
      if (targetNodeId) {
        Engine.goToStation(targetNodeId, { historyMode: 'push', immediate: true });
      } else {
        const hubCard = document.querySelector('#cards .card.hub');
        if (hubCard) hubCard.focus({ preventScroll: true });
      }
      return;
    }

    document.body.dataset.intro = 'closed';
    introGateEl.inert = true;
    introGateEl.classList.add('is-opening');

    const emblemEl = introGateEl.querySelector('.intro-brand-emblem');
    if (emblemEl) {
      const r = emblemEl.getBoundingClientRect();
      Engine.fireIntroLaunchFx(r.left + r.width * 0.5, r.top + r.height * 0.5);
    } else {
      Engine.fireIntroLaunchFx();
    }

    Engine.setIntroVeil(false, { immediate: false });

    if (targetNodeId) {
      Engine.goToStation(targetNodeId, { historyMode: 'push' });
    }

    if (introClosingTimer) clearTimeout(introClosingTimer);
    introClosingTimer = setTimeout(() => {
      introClosingTimer = 0;
      stopFormulaField();
      introGateEl.hidden = true;
      introGateEl.classList.remove('is-opening');
      if (!targetNodeId) {
        const hubCard = document.querySelector('#cards .card.hub');
        if (hubCard) hubCard.focus({ preventScroll: true });
      }
    }, 560);
  }

  function openIntro() {
    if (!introGateEl) return;
    if (typeof Engine.clearRailPreview === 'function') Engine.clearRailPreview();
    closeDirectory({ restoreFocus: false });

    if (introClosingTimer) {
      clearTimeout(introClosingTimer);
      introClosingTimer = 0;
    }

    if (Engine.getDiagnostics().arkshiftMode === 'node') {
      Engine.enterOverviewMode({ historyMode: 'push', immediate: isReduced() });
    }

    introGateEl.hidden = false;
    introGateEl.inert = false;
    introGateEl.classList.remove('is-opening');
    document.body.dataset.intro = 'open';
    Engine.setIntroVeil(true, { immediate: isReduced() });
    startFormulaField();

    if (!isReduced() && TextFX) {
      const kickerSpan = introGateEl.querySelector('.intro-kicker span:last-child');
      if (kickerSpan) TextFX.run(kickerSpan, 'cipher', { duration: 520 });
    }

    if (enterMapBtn) {
      enterMapBtn.focus({ preventScroll: true });
    }
  }

  // -------------------------------------------------------------------------
  // 3. QUICK-JUMP 13-STATION VISUAL DIRECTORY DRAWER
  // -------------------------------------------------------------------------
  let dirFilter = 'all';
  let dirCloseTimer = 0;

  function foldAccents(str) {
    return String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/Đ/g, 'D')
      .toLowerCase();
  }

  const dirItems = dirListEl ? Array.from(dirListEl.querySelectorAll('.directory-item')) : [];
  const dirSearchIndex = dirItems.map((item, idx) => {
    const n = NODES[idx] || {};
    return foldAccents(`${n.code} ${n.title} ${n.shortCategory} ${n.category} ${n.role} ${n.client} ${n.year}`);
  });

  let emptyMsgEl = null;

  function applyDirectoryFilter() {
    if (!dirListEl) return;
    const q = foldAccents(dirSearchEl ? dirSearchEl.value.trim() : '');
    let visibleCount = 0;

    dirItems.forEach((item, idx) => {
      const group = item.getAttribute('data-group') || 'brand';
      const groupOk = dirFilter === 'all' || group === dirFilter;
      const queryOk = !q || dirSearchIndex[idx].includes(q);
      const show = groupOk && queryOk;
      item.hidden = !show;
      if (show) visibleCount += 1;
    });

    if (visibleCount === 0) {
      if (!emptyMsgEl) {
        emptyMsgEl = document.createElement('p');
        emptyMsgEl.className = 'directory-empty';
        emptyMsgEl.textContent = 'Không tìm thấy trạm phù hợp. Thử từ khóa khác hoặc chọn Tất cả.';
        dirListEl.appendChild(emptyMsgEl);
      }
      emptyMsgEl.hidden = false;
    } else if (emptyMsgEl) {
      emptyMsgEl.hidden = true;
    }
  }

  function syncDirectoryCurrent(activeIdx) {
    dirItems.forEach((item, idx) => {
      item.classList.toggle('is-current', idx === activeIdx);
      if (idx === activeIdx) {
        item.setAttribute('aria-current', 'page');
      } else {
        item.removeAttribute('aria-current');
      }
    });
  }

  function openDirectory() {
    if (!dirDrawerEl || document.body.dataset.intro === 'open') return;
    if (typeof Engine.clearRailPreview === 'function') Engine.clearRailPreview();
    if (dirCloseTimer) {
      clearTimeout(dirCloseTimer);
      dirCloseTimer = 0;
    }

    document.body.dataset.directory = 'open';
    dirDrawerEl.hidden = false;
    dirDrawerEl.inert = false;
    if (dirBackdropEl) dirBackdropEl.hidden = false;
    if (toggleDirBtn) toggleDirBtn.setAttribute('aria-expanded', 'true');

    syncDirectoryCurrent(Engine.getDiagnostics().arkshiftMode === 'node' ? Engine.getDiagnostics().activeNodeIndex : -1);
    applyDirectoryFilter();

    requestAnimationFrame(() => {
      dirDrawerEl.classList.add('is-open');
      if (dirBackdropEl) dirBackdropEl.classList.add('is-open');
      const coarse = global.matchMedia && global.matchMedia('(pointer: coarse)').matches;
      if (!coarse && dirSearchEl) {
        dirSearchEl.focus({ preventScroll: true });
      } else if (closeDirBtn) {
        closeDirBtn.focus({ preventScroll: true });
      }
    });
  }

  function closeDirectory(opts = {}) {
    if (!dirDrawerEl || document.body.dataset.directory !== 'open') return;
    const restoreFocus = opts.restoreFocus !== undefined ? Boolean(opts.restoreFocus) : true;

    delete document.body.dataset.directory;
    dirDrawerEl.inert = true;
    dirDrawerEl.classList.remove('is-open');
    if (dirBackdropEl) dirBackdropEl.classList.remove('is-open');
    if (toggleDirBtn) toggleDirBtn.setAttribute('aria-expanded', 'false');

    const finishClose = () => {
      dirCloseTimer = 0;
      dirDrawerEl.hidden = true;
      if (dirBackdropEl) dirBackdropEl.hidden = true;
    };

    if (isReduced()) {
      finishClose();
    } else {
      dirCloseTimer = setTimeout(finishClose, 280);
    }

    if (restoreFocus && toggleDirBtn) {
      toggleDirBtn.focus({ preventScroll: true });
    }
  }

  function toggleDirectory() {
    if (document.body.dataset.directory === 'open') {
      closeDirectory({ restoreFocus: true });
    } else {
      openDirectory();
    }
  }

  // -------------------------------------------------------------------------
  // 4. EVENT BINDINGS & BOOTSTRAP
  // -------------------------------------------------------------------------
  if (enterMapBtn) {
    enterMapBtn.addEventListener('click', () => enterPortfolio(null));
  }
  if (enterNode00Btn) {
    enterNode00Btn.addEventListener('click', () => enterPortfolio('genesis-node'));
  }
  if (enterFeaturedBtn) {
    enterFeaturedBtn.addEventListener('click', () => enterPortfolio('harmony-card'));
  }
  if (openIntroBtn) {
    openIntroBtn.addEventListener('click', () => openIntro());
  }

  if (introGateEl) {
    introGateEl.addEventListener(
      'wheel',
      (ev) => {
        if (document.body.dataset.intro !== 'open') return;
        if (ev.deltaY > 18) {
          ev.preventDefault();
          enterPortfolio(null);
        }
      },
      { passive: false }
    );

    global.addEventListener('pointermove', (ev) => {
      if (document.body.dataset.intro !== 'open' || isReduced() || !introViewfinderEl) return;
      const nx = (ev.clientX / Math.max(1, global.innerWidth)) * 2 - 1;
      const ny = (ev.clientY / Math.max(1, global.innerHeight)) * 2 - 1;
      introViewfinderEl.style.setProperty('--intro-px', `${(nx * -5.5).toFixed(2)}px`);
      introViewfinderEl.style.setProperty('--intro-py', `${(ny * -3.5).toFixed(2)}px`);
    });
  }

  if (toggleDirBtn) {
    toggleDirBtn.addEventListener('click', () => toggleDirectory());
  }
  if (closeDirBtn) {
    closeDirBtn.addEventListener('click', () => closeDirectory({ restoreFocus: true }));
  }
  if (dirBackdropEl) {
    dirBackdropEl.addEventListener('click', () => closeDirectory({ restoreFocus: true }));
  }
  if (dirSearchEl) {
    dirSearchEl.addEventListener('input', () => applyDirectoryFilter());
  }

  if (dirDrawerEl) {
    dirDrawerEl.addEventListener('click', (ev) => {
      const chip = ev.target instanceof Element ? ev.target.closest('.dir-filter-chip') : null;
      if (chip) {
        dirFilter = chip.getAttribute('data-dir-filter') || 'all';
        dirDrawerEl.querySelectorAll('.dir-filter-chip').forEach((c) => {
          c.classList.toggle('is-active', c === chip);
        });
        applyDirectoryFilter();
        return;
      }

      const item = ev.target instanceof Element ? ev.target.closest('.directory-item') : null;
      if (item && ev.button === 0 && !ev.metaKey && !ev.ctrlKey && !ev.shiftKey && !ev.altKey) {
        ev.preventDefault();
        const nodeId = item.getAttribute('data-node-id');
        closeDirectory({ restoreFocus: false });
        if (nodeId) {
          Engine.goToStation(nodeId, { historyMode: 'push' });
        }
      }
    });
  }

  global.addEventListener('keydown', (ev) => {
    if (document.body.dataset.intro === 'open') {
      if (ev.key === 'Escape' || ((ev.key === 'Enter' || ev.key === ' ') && !(ev.target instanceof Element && ev.target.closest('button, a')))) {
        ev.preventDefault();
        enterPortfolio(null);
      }
      return;
    }

    if (document.body.dataset.directory === 'open') {
      if (ev.key === 'Escape') {
        ev.preventDefault();
        closeDirectory({ restoreFocus: true });
      }
      return;
    }

    if (
      (ev.key === 'g' || ev.key === 'G') &&
      !ev.ctrlKey &&
      !ev.metaKey &&
      !ev.altKey &&
      !(ev.target instanceof Element && ev.target.closest('input, select, textarea'))
    ) {
      ev.preventDefault();
      openDirectory();
    }
  });

  Engine.onStateChange((activeIdx) => {
    syncDirectoryCurrent(activeIdx);
  });

  // Sync initial boot state
  if (introGateEl) {
    if (document.body.dataset.intro === 'open') {
      introGateEl.hidden = false;
      introGateEl.inert = false;
      startFormulaField();
    } else {
      introGateEl.hidden = true;
      introGateEl.inert = true;
      Engine.setIntroVeil(false, { immediate: true });
    }
  }

  global.IntroGate = {
    openIntro,
    enterPortfolio,
    dismissImmediate,
    openDirectory,
    closeDirectory,
    toggleDirectory
  };
})(window);
