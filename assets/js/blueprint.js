// No API or form submission. Visitors can copy the instructions or a single image prompt,
// and compare vertical 3:4 outputs side-by-side between Gemini and GPT.
(() => {
  'use strict';
  const $ = id => document.getElementById('bp-' + id);
  const data = window.PortfolioData.getNodeById('blueprint-node').dossier;
  const root = document.getElementById('blueprint');
  const viewer = $('viewer');
  const largeGemini = $('large');
  const largeGpt = $('large-gpt');
  const gptSlot = $('gpt-slot');
  const gptMeta = $('gpt-meta');
  const choices = root.querySelectorAll('[data-variant]');
  const notes = $('note').children;
  const languages = root.querySelectorAll('[data-lang]');
  let index = 0, lang = 'vi';

  function setupCopy(button, code) {
    const status = button.querySelector('span');
    let timeout, revision = 0;
    function clear() {
      revision++;
      clearTimeout(timeout);
      status.textContent = 'Sao chép';
    }
    button.addEventListener('click', async () => {
      clear();
      const current = revision;
      try {
        await navigator.clipboard.writeText(code.textContent);
        if (revision !== current) return;
        status.textContent = 'Đã chép ✓';
      } catch {
        if (revision !== current) return;
        window.getSelection().selectAllChildren(code);
        status.textContent = 'Chép thủ công';
      }
      timeout = setTimeout(clear, 2400);
    });
    return (text, language) => {
      clear();
      code.lang = language;
      code.textContent = text;
      code.parentElement.scrollTop = 0;
    };
  }
  const writeGuide = setupCopy($('copy'), $('code'));
  const writePrompt = setupCopy($('copy-example'), $('example'));

  function selectPhoto(i) {
    index = (i + data.examples.length) % data.examples.length;
    const ex = data.examples[index];
    const geminiSrc = (ex.images && ex.images.gemini) || ex.image;
    const gptSrc = ex.images && ex.images.gpt ? ex.images.gpt : '';

    largeGemini.src = geminiSrc;
    largeGemini.alt = ex.alt;

    if (gptSrc) {
      largeGpt.src = gptSrc;
      largeGpt.alt = `${ex.alt} (GPT)`;
      largeGpt.hidden = false;
      gptSlot.hidden = true;
      if (gptMeta) gptMeta.textContent = 'Đã render · Khung dọc 3:4';
    } else {
      largeGpt.removeAttribute('src');
      largeGpt.alt = '';
      largeGpt.hidden = true;
      gptSlot.hidden = false;
      if (gptMeta) gptMeta.textContent = 'Chờ ảnh đối chiếu · 3:4';
    }

    choices.forEach((button, idx) => {
      button.setAttribute('aria-pressed', String(idx === index));
      notes[idx].setAttribute('aria-hidden', String(idx !== index));
    });
    writePrompt(ex[lang], lang);
  }

  function setLanguage(value) {
    lang = value;
    languages.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
    writeGuide(data.instruction[lang], lang);
    if (viewer.open) writePrompt(data.examples[index][lang], lang);
  }

  root.querySelectorAll('[data-photo]').forEach(b => b.addEventListener('click', () => {
    selectPhoto(+b.dataset.photo);
    viewer.showModal();
    viewer.scrollTop = 0;
  }));
  choices.forEach(b => b.addEventListener('click', () => selectPhoto(+b.dataset.variant)));
  languages.forEach(b => b.addEventListener('click', () => setLanguage(b.dataset.lang)));
  $('close').addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', e => {
    if (e.target !== viewer) return;
    const r = viewer.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) viewer.close();
  });
  viewer.addEventListener('keydown', e => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    selectPhoto(index + (e.key === 'ArrowLeft' ? -1 : 1));
    if (e.target.matches('[data-variant]')) choices[index].focus({ preventScroll: true });
  });
  window.Blueprint = {
    reset() {
      viewer.close();
      setLanguage('vi');
    }
  };
})();
