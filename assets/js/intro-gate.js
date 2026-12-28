// Start screen and transition to the map.
(function (global) {
  'use strict';

  const Engine = global.SceneEngine;

  if (!Engine || document.body.dataset.sceneState !== '3d') return;

  const $ = (id) => document.getElementById(id);

  const introGateEl = $('intro-gate');
  const introViewfinderEl = $('intro-viewfinder');
  const enterMapBtn = $('btn-enter-map');
  const openIntroBtn = $('btn-open-intro');
  const toggleMotionBtn = $('btn-toggle-motion');

  const isReduced = () => document.body.dataset.motion === 'reduced';
  let introClosingTimer = 0;

  function syncMotionBtn() {
    if (!toggleMotionBtn) return;
    const activeFx = !isReduced();
    toggleMotionBtn.setAttribute('aria-pressed', String(activeFx));
    toggleMotionBtn.classList.toggle('is-fx-on', activeFx);
    toggleMotionBtn.title = activeFx
      ? 'Đang bật hiệu ứng chuyển động (Bấm để giảm chuyển động)'
      : 'Đang ở chế độ giảm chuyển động (Bấm để bật hiệu ứng 3D & mưa glyph)';
  }

  if (toggleMotionBtn) {
    syncMotionBtn();
    toggleMotionBtn.addEventListener('click', () => {
      if (isReduced()) {
        delete document.body.dataset.motion;
      } else {
        document.body.dataset.motion = 'reduced';
      }
      syncMotionBtn();
    });
  }

  function dismissImmediate() {
    if (!introGateEl) return;
    if (introClosingTimer) {
      clearTimeout(introClosingTimer);
      introClosingTimer = 0;
    }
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
      introGateEl.hidden = true;
      introGateEl.classList.remove('is-opening');
      if (!targetNodeId && document.body.dataset.mode === 'map') {
        const hubCard = document.querySelector('#cards .card.hub');
        if (hubCard) hubCard.focus({ preventScroll: true });
      }
    }, 560);
  }

  function openIntro() {
    if (!introGateEl) return;
    if (typeof Engine.clearRailPreview === 'function') Engine.clearRailPreview();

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

    if (enterMapBtn) {
      enterMapBtn.focus({ preventScroll: true });
    }
  }

  if (enterMapBtn) {
    enterMapBtn.addEventListener('click', () => enterPortfolio(null));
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

  global.addEventListener('keydown', (ev) => {
    if (document.body.dataset.intro !== 'open') return;
    if (ev.key === 'Tab') {
      ev.preventDefault();
      enterMapBtn.focus({ preventScroll: true });
    } else if (ev.key === 'Escape' ||
      ((ev.key === 'Enter' || ev.key === ' ') && ev.target !== enterMapBtn)) {
      ev.preventDefault();
      enterPortfolio();
    }
  });

  // Sync initial boot state
  if (introGateEl) {
    if (document.body.dataset.intro === 'open') {
      introGateEl.hidden = false;
      introGateEl.inert = false;
    } else {
      introGateEl.hidden = true;
      introGateEl.inert = true;
      Engine.setIntroVeil(false, { immediate: true });
    }
  }

  global.IntroGate = {
    openIntro,
    enterPortfolio,
    dismissImmediate
  };
})(window);
