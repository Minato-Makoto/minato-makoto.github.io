/* =========================================================================
   MINATO MAKOTO — WITNESS π.3.14 RIGHT 2.5D SUB-HUD CONTROLLER
   Features:
   - Compact 2x2 Tactical Choice Matrix (#chat-prompts.choices-grid-2x2)
   - Grapheme-safe Vietnamese Typewriter Stream (#chat-stream)
   - Atomic aria-hidden Kaomoji & Direct Contact Pills
   Exports: window.SubHudController
   ========================================================================= */
(function (global) {
  'use strict';

  const { AUTHOR, WITNESS, splitGraphemes, escapeHtml } = global.PortfolioData;

  const streamEl = document.getElementById('chat-stream');
  const promptsEl = document.getElementById('chat-prompts');

  let currentNode = null;
  let mediaIsOpen = false;
  let streamTimer = 0;
  let finishActiveStream = null;
  let onToggleMediaCb = null;
  let onPromptGlintCb = null;

  function isReducedMotion() {
    return document.body.dataset.motion === 'reduced';
  }

  function bindCallbacks(cbs = {}) {
    if (typeof cbs.onToggleMedia === 'function') onToggleMediaCb = cbs.onToggleMedia;
    if (typeof cbs.onPromptGlint === 'function') onPromptGlintCb = cbs.onPromptGlint;
  }

  function getMediaPromptLabel(node, isOpen) {
    if (!node) return 'Mở trạm';
    if (node.dossier) {
      return isOpen ? 'Đóng hồ sơ' : 'Mở hồ sơ';
    }
    return isOpen ? 'Đóng video' : 'Xem phim';
  }

  function cancelActiveStream(complete = false) {
    if (streamTimer) {
      clearTimeout(streamTimer);
      streamTimer = 0;
    }
    if (complete && typeof finishActiveStream === 'function') {
      const fn = finishActiveStream;
      finishActiveStream = null;
      fn();
    } else {
      finishActiveStream = null;
    }
  }

  function renderPrompts2x2(node, isOpen) {
    if (!promptsEl || !node) return;
    const mediaLabel = getMediaPromptLabel(node, isOpen);
    const items = node.dossier?.kind === 'blueprint' ? [
      { idx: '01', slot: 'roleDetail', label: 'Witness là ai?' },
      { idx: '02', slot: 'techDetail', label: 'Living Plugin' },
      { idx: '03', slot: 'makingOf', label: 'Ai làm site này?' },
      { idx: '04', slot: 'why', label: 'Entity là gì?' }
    ] : [
      { idx: '01', slot: 'roleDetail', label: 'Vai trò của Huy' },
      { idx: '02', slot: 'techDetail', label: 'Quy trình & hậu kỳ' },
      node.dossier?.kind === 'profile'
        ? { idx: '03', slot: 'explore', label: 'Xem tác phẩm' }
        : { idx: '03', slot: 'media', label: mediaLabel, activeMedia: isOpen },
      { idx: '04', slot: 'contact', label: 'Liên hệ hợp tác' }
    ];

    promptsEl.innerHTML = items
      .map(
        (it) => `
          <button type="button"
                  class="prompt-chip${it.activeMedia ? ' is-active-media' : ''}"
                  data-slot="${it.slot}">
            <span class="prompt-chip-idx">${it.idx}</span>
            <span class="prompt-chip-label">${escapeHtml(it.label)}</span>
          </button>`
      )
      .join('');
  }

  function syncMediaState(isOpen, node) {
    mediaIsOpen = Boolean(isOpen);
    if (node) currentNode = node;
    if (!promptsEl || !currentNode) return;
    const mediaBtn = promptsEl.querySelector('[data-slot="media"]');
    if (!mediaBtn) return;
    const labelEl = mediaBtn.querySelector('.prompt-chip-label');
    if (labelEl) {
      labelEl.textContent = getMediaPromptLabel(currentNode, mediaIsOpen);
    }
    mediaBtn.classList.toggle('is-active-media', mediaIsOpen);
  }

  function appendUserBubble(questionText) {
    if (!streamEl || !questionText) return;
    const msg = document.createElement('div');
    msg.className = 'chat-msg is-user';
    const bubble = document.createElement('div');
    bubble.className = 'chat-bubble';
    bubble.textContent = questionText;
    msg.appendChild(bubble);
    streamEl.appendChild(msg);
    streamEl.scrollTop = streamEl.scrollHeight;
  }

  function resolveSlotReply(node, slot) {
    const exprs = WITNESS.dialogueExpressions || {};
    if (slot === 'contact') {
      return {
        text: WITNESS.contactPromptReply,
        kaomoji: exprs.contact || '',
        isContact: true
      };
    }
    if (slot === 'explore') {
      const compact = global.matchMedia('(max-width: 960px), (pointer: coarse)').matches;
      const text = compact ? WITNESS.exploreTouch : WITNESS.exploreDesktop;
      return { text, kaomoji: exprs.explore || '', isContact: false };
    }
    const byNode = (exprs.byNodeId && node && exprs.byNodeId[node.id]) || {};
    return {
      text: (node && node[slot]) || '',
      kaomoji: byNode[slot] || '',
      isContact: false
    };
  }

  function streamWitnessReply(slot, opts = {}) {
    if (!streamEl || !currentNode) return;
    cancelActiveStream(true);

    if (opts.question) {
      appendUserBubble(opts.question);
    }

    const { text, kaomoji, isContact } = resolveSlotReply(currentNode, slot);
    const msg = document.createElement('div');
    msg.className = 'chat-msg is-witness';
    const bubble = document.createElement('div');
    bubble.className = 'chat-bubble';
    const bodySpan = document.createElement('span');
    bubble.appendChild(bodySpan);
    msg.appendChild(bubble);
    streamEl.appendChild(msg);

    const chars = splitGraphemes(text);
    const immediate = Boolean(opts.immediate) || isReducedMotion();
    const startedAt = performance.now();

    const caret = document.createElement('span');
    caret.className = 'vn-stream-caret';
    caret.setAttribute('aria-hidden', 'true');
    caret.textContent = '▍';

    function finalize() {
      if (streamTimer) {
        clearTimeout(streamTimer);
        streamTimer = 0;
      }
      finishActiveStream = null;
      bubble.onclick = null;
      caret.remove();
      if (currentNode.dossier?.kind === 'blueprint' && slot !== 'greeting') {
        const pieces = text.split(/(Living Prompt|Living Plugin|Witness|Entity|AI agent|Codex|Gemini)/g);
        bodySpan.replaceChildren(...pieces.map((piece, i) => {
          if (i % 2 === 0) return piece;
          const term = document.createElement('strong');
          term.textContent = piece;
          return term;
        }));
      } else {
        bodySpan.textContent = text;
      }

      if (kaomoji) {
        const kSpan = document.createElement('span');
        kSpan.className = 'witness-kaomoji';
        kSpan.setAttribute('aria-hidden', 'true');
        kSpan.textContent = kaomoji;
        bubble.appendChild(kSpan);
      }

      if (isContact) {
        const linksDiv = document.createElement('div');
        linksDiv.className = 'chat-contact-links';
        linksDiv.innerHTML =
          `<a class="chat-inline-link" href="mailto:${escapeHtml(AUTHOR.email)}">✉ ${escapeHtml(AUTHOR.email)}</a>` +
          `<a class="chat-inline-link" href="tel:${escapeHtml(AUTHOR.phoneE164)}">☎ ${escapeHtml(AUTHOR.phoneDisplay)}</a>`;
        bubble.appendChild(linksDiv);
      }

      streamEl.scrollTop = streamEl.scrollHeight;
    }

    if (immediate || chars.length === 0) {
      finalize();
      return;
    }

    bubble.appendChild(caret);
    finishActiveStream = finalize;
    bubble.onclick = finalize;

    function tickStream() {
      const elapsed = performance.now() - startedAt;
      const count = Math.min(chars.length, 4 + Math.floor(elapsed / 8));
      bodySpan.textContent = chars.slice(0, count).join('');
      streamEl.scrollTop = streamEl.scrollHeight;
      if (count < chars.length) {
        streamTimer = setTimeout(tickStream, 22);
      } else {
        finalize();
      }
    }

    tickStream();
  }

  function announceStation(node, opts = {}) {
    if (!node) return;
    cancelActiveStream(false);
    currentNode = node;
    mediaIsOpen = Boolean(opts.mediaIsOpen);
    renderPrompts2x2(node, mediaIsOpen);

    if (!streamEl) return;
    if (opts.preserveSSR && streamEl.children.length > 0) {
      return;
    }

    streamEl.replaceChildren();
    streamWitnessReply('greeting', { immediate: opts.immediate });
  }

  if (promptsEl) {
    promptsEl.addEventListener('click', (ev) => {
      const btn = ev.target instanceof Element ? ev.target.closest('.prompt-chip') : null;
      if (!btn || !currentNode) return;

      const slot = btn.getAttribute('data-slot');
      if (onPromptGlintCb && !isReducedMotion()) {
        const r = btn.getBoundingClientRect();
        onPromptGlintCb(r.left + r.width * 0.5, r.top + r.height * 0.5);
      }

      if (slot === 'media') {
        if (onToggleMediaCb) onToggleMediaCb(btn);
        return;
      }

      promptsEl.querySelectorAll('.prompt-chip').forEach((chip) => {
        if (chip.getAttribute('data-slot') !== 'media') {
          chip.classList.toggle('is-picked', chip === btn);
        }
      });

      const labelEl = btn.querySelector('.prompt-chip-label');
      const question = labelEl ? labelEl.textContent : btn.textContent.trim();
      streamWitnessReply(slot, { question });
    });
  }

  global.SubHudController = {
    bindCallbacks,
    announceStation,
    syncMediaState,
    cancelActiveStream
  };
})(window);
