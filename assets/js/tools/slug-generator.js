(function () {
  const input = document.getElementById('slug-input');
  const sepSel = document.getElementById('slug-sep');
  const maxEl = document.getElementById('slug-max');
  const lowerChk = document.getElementById('slug-lower');
  const stopChk = document.getElementById('slug-stopwords');
  const batchChk = document.getElementById('slug-batch');
  const output = document.getElementById('slug-output');
  const previewEl = document.getElementById('slug-url-preview');
  const statusEl = document.getElementById('tool-status');

  const STOP_WORDS = new Set(['a','an','the','and','or','but','for','nor','of','on','in','to','at','by','from','with','is','are','was','be']);
  const TRANSLIT = {
    'ß': 'ss', 'æ': 'ae', 'Æ': 'AE', 'œ': 'oe', 'Œ': 'OE',
    'ø': 'o', 'Ø': 'O', 'ł': 'l', 'Ł': 'L', 'đ': 'd', 'Đ': 'D',
    'þ': 'th', 'Þ': 'TH', 'ð': 'd', 'Ð': 'D', '&': ' and '
  };

  function makeSlug(text, sep, lower, maxLen, stripStop) {
    let s = text.replace(/[ßæÆœŒøØłŁđĐþÞðÐ&]/g, function (c) { return TRANSLIT[c] || c; });
    s = s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    let words = s.replace(/[^a-zA-Z0-9\s\-_]+/g, ' ').trim().split(/[\s\-_]+/).filter(Boolean);
    if (stripStop && words.length > 2) {
      words = words.filter(function (w) { return !STOP_WORDS.has(w.toLowerCase()); });
    }
    const escSep = sep === '-' ? '-' : '_';
    let slug = words.join(escSep);
    if (lower) slug = slug.toLowerCase();
    if (maxLen > 0 && slug.length > maxLen) {
      slug = slug.slice(0, maxLen).replace(new RegExp(escSep + '+$'), '');
    }
    return slug;
  }

  function run() {
    const raw = input.value;
    if (!raw.trim()) {
      output.textContent = '';
      if (previewEl) previewEl.textContent = 'https://example.com/your-slug-here';
      TOOLJIVA_UI.setStatus(statusEl, '', '');
      return;
    }
    if (raw.length > 50000) {
      output.textContent = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Title input is too long (max 50,000 characters).');
      return;
    }
    const maxLen = maxEl ? Math.max(0, Math.min(200, parseInt(maxEl.value, 10) || 0)) : 0;
    const stripStop = Boolean(stopChk && stopChk.checked);
    const isBatch = Boolean(batchChk && batchChk.checked);

    if (isBatch) {
      const slugs = raw.split(/\r?\n/).map(function (line) {
        return line.trim() ? makeSlug(line, sepSel.value, lowerChk.checked, maxLen, stripStop) : '';
      }).filter(Boolean);
      output.textContent = slugs.join('\n');
      if (previewEl) previewEl.textContent = slugs.length ? 'https://example.com/' + slugs[0] : 'https://example.com/your-slug-here';
      TOOLJIVA_UI.setStatus(statusEl, 'success', 'Generated ' + slugs.length + ' slug(s) in batch mode.');
    } else {
      const slug = makeSlug(raw, sepSel.value, lowerChk.checked, maxLen, stripStop);
      output.textContent = slug;
      if (previewEl) previewEl.textContent = 'https://example.com/' + slug;
      TOOLJIVA_UI.setStatus(statusEl, 'success', 'Generated slug (' + slug.length + ' chars).');
    }
  }

  input.addEventListener('input', run);
  sepSel.addEventListener('change', run);
  if (maxEl) maxEl.addEventListener('input', run);
  lowerChk.addEventListener('change', run);
  if (stopChk) stopChk.addEventListener('change', run);
  if (batchChk) batchChk.addEventListener('change', run);
  document.getElementById('btn-sample').addEventListener('click', function () {
    input.value = 'How to Format JSON & Straße Guides (2026)!';
    run();
  });
  document.getElementById('btn-copy').addEventListener('click', function () { TOOLJIVA_UI.copyText(output.textContent, 'Slug copied'); });
  document.getElementById('btn-clear').addEventListener('click', function () { input.value = ''; output.textContent = ''; if (previewEl) previewEl.textContent = 'https://example.com/your-slug-here'; TOOLJIVA_UI.setStatus(statusEl, '', ''); });
})();
