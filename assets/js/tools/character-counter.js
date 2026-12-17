(function () {
  const input = document.getElementById('cc-input');
  const fileInput = document.getElementById('cc-file');
  const customMaxEl = document.getElementById('cc-custom-max');
  const totalEl = document.getElementById('cc-total');
  const noSpaceEl = document.getElementById('cc-nospace');
  const bytesEl = document.getElementById('cc-bytes');
  const linesEl = document.getElementById('cc-lines');
  const limitsEl = document.getElementById('cc-limits');

  const graphemeSeg = (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function')
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;

  const LIMITS = [
    { name: 'SEO Title Tag', max: 60 },
    { name: 'Meta Description', max: 160 },
    { name: 'X / Twitter Post', max: 280 },
    { name: 'LinkedIn Post', max: 3000 }
  ];

  function countGraphemes(text) {
    if (!text) return 0;
    if (graphemeSeg && text.length <= 200000) {
      let c = 0;
      for (const _ of graphemeSeg.segment(text)) c++;
      return c;
    }
    return text.length;
  }

  function update() {
    const text = input.value;
    if (text.length > 5000000) {
      totalEl.textContent = 'Too large';
      return;
    }
    const codeUnits = text.length;
    const graphemes = countGraphemes(text);
    const noSpace = text.replace(/\s/g, '').length;
    const bytes = new Blob([text]).size;
    const lines = text ? text.split(/\r?\n/).length : 0;

    totalEl.textContent = graphemes !== codeUnits && text.length <= 200000
      ? graphemes.toLocaleString() + ' (' + codeUnits.toLocaleString() + ' UTF-16)'
      : codeUnits.toLocaleString();
    noSpaceEl.textContent = noSpace.toLocaleString();
    bytesEl.textContent = bytes.toLocaleString() + ' B';
    linesEl.textContent = lines.toLocaleString();

    const customMax = Math.max(1, parseInt(customMaxEl && customMaxEl.value, 10) || 500);
    const activeLimits = LIMITS.concat([
      { name: 'Instagram Caption', max: 2200 },
      { name: 'Custom Budget', max: customMax }
    ]);

    limitsEl.innerHTML = activeLimits.map(function (lim) {
      const measured = lim.name.includes('Twitter') ? graphemes : codeUnits;
      const pct = Math.min(100, Math.round((measured / lim.max) * 100));
      const remaining = lim.max - measured;
      const over = measured > lim.max;
      return '<div class="stat-card">' +
        '<div style="display:flex;justify-content:space-between;font-size:0.84rem;font-weight:600;">' +
        '<span>' + lim.name + '</span>' +
        '<span style="color:' + (over ? 'var(--color-error)' : 'var(--color-text-secondary)') + ';">' + measured + ' / ' + lim.max + ' (' + (over ? Math.abs(remaining) + ' over' : remaining + ' left') + ')</span></div>' +
        '<div style="height:6px;background:var(--color-bg-tertiary);border-radius:99px;margin-top:8px;overflow:hidden;">' +
        '<div style="height:100%;width:' + pct + '%;background:' + (over ? 'var(--color-error)' : 'var(--color-primary)') + ';"></div></div></div>';
    }).join('');
  }

  const debouncedUpdate = TOOLJIVA_UI.debounce ? TOOLJIVA_UI.debounce(update, 150) : update;
  input.addEventListener('input', function () {
    if (input.value.length > 4000) debouncedUpdate();
    else update();
  });
  if (customMaxEl) customMaxEl.addEventListener('input', update);
  if (fileInput) {
    fileInput.addEventListener('change', function () {
      const f = fileInput.files && fileInput.files[0];
      if (!f) return;
      if (TOOLJIVA_UI.checkFileSize && !TOOLJIVA_UI.checkFileSize(f, 5)) return;
      const reader = new FileReader();
      reader.onerror = function () { if (totalEl) totalEl.textContent = 'Read error'; };
      reader.onload = function (e) { input.value = e.target.result; update(); input.dispatchEvent(new Event('input')); };
      reader.readAsText(f);
    });
  }
  document.getElementById('btn-sample').addEventListener('click', function () {
    input.value = 'Free, fast, privacy-friendly online tools that run locally inside your browser. Zero uploads, zero signup, instant results 🚀.';
    input.dispatchEvent(new Event('input'));
    update();
  });
  document.getElementById('btn-copy').addEventListener('click', function () { TOOLJIVA_UI.copyText(input.value, 'Text copied'); });
  document.getElementById('btn-download').addEventListener('click', function () { TOOLJIVA_UI.downloadFile('text.txt', input.value); });
  document.getElementById('btn-clear').addEventListener('click', function () { input.value = ''; update(); input.dispatchEvent(new Event('input')); });
  update();
})();
