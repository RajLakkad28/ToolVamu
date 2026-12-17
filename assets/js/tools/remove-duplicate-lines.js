(function () {
  const input = document.getElementById('dedup-input');
  const fileInput = document.getElementById('dedup-file');
  const output = document.getElementById('dedup-output');
  const caseChk = document.getElementById('dedup-case');
  const trimChk = document.getElementById('dedup-trim');
  const emptyChk = document.getElementById('dedup-empty');
  const sortChk = document.getElementById('dedup-sort');
  const statusEl = document.getElementById('tool-status');
  const statsEl = document.getElementById('dedup-stats');
  const dupesPanel = document.getElementById('dedup-dupes-panel');
  const dupesList = document.getElementById('dedup-dupes-list');

  function escHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function run() {
    const raw = input.value;
    if (!raw) {
      output.textContent = '';
      if (statsEl) statsEl.innerHTML = '';
      if (dupesPanel) dupesPanel.style.display = 'none';
      if (dupesList) dupesList.innerHTML = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Paste newline-separated lines to deduplicate.');
      return;
    }
    if (TOOLJIVA_UI.checkTextSize && !TOOLJIVA_UI.checkTextSize(raw, 5000000, statusEl)) return;
    const lines = raw.split(/\r?\n/);
    const seen = new Set();
    const kept = [];
    const freq = new Map();
    for (let i = 0; i < lines.length; i++) {
      const processed = trimChk.checked ? lines[i].trim() : lines[i];
      if (emptyChk.checked && processed === '') continue;
      // Unicode NFC canonical comparison so decomposed vs precomposed accents match identically
      const normalized = processed.normalize('NFC');
      const key = caseChk.checked ? normalized : normalized.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        kept.push(processed);
        freq.set(key, { label: processed, count: 1 });
      } else {
        freq.get(key).count++;
      }
    }
    if (sortChk && sortChk.checked) {
      kept.sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }); });
    }
    const removed = lines.length - kept.length;
    output.textContent = kept.join('\n');
    if (statsEl) {
      statsEl.innerHTML =
        '<div class="stat-card"><div class="stat-value">' + lines.length.toLocaleString() + '</div><div class="stat-label">Original Lines</div></div>' +
        '<div class="stat-card"><div class="stat-value">' + kept.length.toLocaleString() + '</div><div class="stat-label">Unique Lines</div></div>' +
        '<div class="stat-card"><div class="stat-value">' + removed.toLocaleString() + '</div><div class="stat-label">Removed</div></div>';
    }
    if (dupesPanel && dupesList) {
      const dupes = Array.from(freq.values()).filter(function (d) { return d.count > 1; }).sort(function (a, b) { return b.count - a.count; }).slice(0, 15);
      if (dupes.length) {
        dupesPanel.style.display = 'block';
        dupesList.innerHTML = dupes.map(function (d) {
          const short = d.label.length > 36 ? d.label.slice(0, 36) + '…' : d.label;
          return '<span class="chip font-mono">' + escHtml(short || '(empty)') + ' <strong>(×' + d.count + ')</strong></span>';
        }).join('');
      } else {
        dupesPanel.style.display = 'none';
        dupesList.innerHTML = '';
      }
    }
    TOOLJIVA_UI.setStatus(statusEl, 'success', 'Removed ' + removed + ' duplicate or blank line' + (removed === 1 ? '.' : 's.'));
  }

  document.getElementById('btn-dedup').addEventListener('click', run);
  document.getElementById('btn-sample').addEventListener('click', function () {
    input.value = 'apple\nbanana\nApple\norange\nbanana\n  mango  \nmango\ncafé\ncafe\u0301\n\nkiwi';
    input.dispatchEvent(new Event('input'));
    run();
  });
  document.getElementById('btn-copy').addEventListener('click', function () { TOOLJIVA_UI.copyText(output.textContent, 'Unique lines copied'); });
  document.getElementById('btn-download').addEventListener('click', function () { TOOLJIVA_UI.downloadFile('unique-lines.txt', output.textContent); });
  document.getElementById('btn-clear').addEventListener('click', function () {
    input.value = ''; output.textContent = '';
    if (statsEl) statsEl.innerHTML = '';
    if (dupesPanel) dupesPanel.style.display = 'none';
    if (dupesList) dupesList.innerHTML = '';
    TOOLJIVA_UI.setStatus(statusEl, '', '');
    input.dispatchEvent(new Event('input'));
  });
  if (fileInput) {
    fileInput.addEventListener('change', function () {
      const f = fileInput.files && fileInput.files[0];
      if (!f) return;
      if (TOOLJIVA_UI.checkFileSize && !TOOLJIVA_UI.checkFileSize(f, 5, statusEl)) return;
      const reader = new FileReader();
      reader.onerror = function () { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Could not read the selected file.'); };
      reader.onload = function (e) { input.value = e.target.result; input.dispatchEvent(new Event('input')); run(); };
      reader.readAsText(f);
    });
  }
  [caseChk, trimChk, emptyChk, sortChk].forEach(function (c) { if (c) c.addEventListener('change', function () { if (input.value) run(); }); });
  input.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') run(); });
})();
