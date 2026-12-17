(function () {
  const input = document.getElementById('sort-input');
  const output = document.getElementById('sort-output');
  const modeSel = document.getElementById('sort-mode');
  const trimChk = document.getElementById('sort-trim');
  const uniqueChk = document.getElementById('sort-unique');
  const caseChk = document.getElementById('sort-case');
  const numberedChk = document.getElementById('sort-numbered');
  const statsEl = document.getElementById('sort-stats');
  const statusEl = document.getElementById('tool-status');

  function cryptoRandomIndex(max) {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(1);
      const limit = 0x100000000 - (0x100000000 % max);
      let v;
      do { crypto.getRandomValues(buf); v = buf[0]; } while (v >= limit);
      return v % max;
    }
    return Math.floor(Math.random() * max);
  }

  function cmpNum(a, b, desc, sensitivity) {
    const ma = a.match(/[-+]?\d*\.?\d+(?:[eE][-+]?\d+)?/);
    const mb = b.match(/[-+]?\d*\.?\d+(?:[eE][-+]?\d+)?/);
    const na = ma ? Number(ma[0]) : NaN;
    const nb = mb ? Number(mb[0]) : NaN;
    if (Number.isNaN(na) && Number.isNaN(nb)) return a.localeCompare(b, undefined, { numeric: true, sensitivity: sensitivity });
    if (Number.isNaN(na)) return 1;
    if (Number.isNaN(nb)) return -1;
    const diff = desc ? (nb - na) : (na - nb);
    return diff || a.localeCompare(b, undefined, { numeric: true, sensitivity: sensitivity });
  }

  function run() {
    if (!input.value) {
      output.textContent = '';
      if (statsEl) statsEl.innerHTML = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Paste lines to sort.');
      return;
    }
    if (TOOLJIVA_UI.checkTextSize && !TOOLJIVA_UI.checkTextSize(input.value, 5000000, statusEl)) return;
    const rawLines = input.value.split(/\r?\n/);
    let lines = rawLines.slice();
    if (trimChk.checked) lines = lines.map(function (l) { return l.trim(); }).filter(Boolean);
    if (uniqueChk && uniqueChk.checked) lines = Array.from(new Set(lines));
    const sensitivity = (caseChk && caseChk.checked) ? 'variant' : 'base';
    const mode = modeSel.value;
    if (mode === 'az') lines.sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true, sensitivity: sensitivity }); });
    else if (mode === 'za') lines.sort(function (a, b) { return b.localeCompare(a, undefined, { numeric: true, sensitivity: sensitivity }); });
    else if (mode === 'len-asc') lines.sort(function (a, b) { return a.length - b.length || a.localeCompare(b, undefined, { sensitivity: sensitivity }); });
    else if (mode === 'len-desc') lines.sort(function (a, b) { return b.length - a.length || a.localeCompare(b, undefined, { sensitivity: sensitivity }); });
    else if (mode === 'num-asc') lines.sort(function (a, b) { return cmpNum(a, b, false, sensitivity); });
    else if (mode === 'num-desc') lines.sort(function (a, b) { return cmpNum(a, b, true, sensitivity); });
    else if (mode === 'reverse') lines.reverse();
    else if (mode === 'shuffle') {
      // Unbiased CSPRNG Fisher-Yates shuffle
      for (let i = lines.length - 1; i > 0; i--) {
        const j = cryptoRandomIndex(i + 1);
        const tmp = lines[i]; lines[i] = lines[j]; lines[j] = tmp;
      }
    }
    if (numberedChk && numberedChk.checked) {
      lines = lines.map(function (l, idx) { return (idx + 1) + '. ' + l; });
    }
    output.textContent = lines.join('\n');
    if (statsEl) {
      statsEl.innerHTML =
        '<div class="stat-card"><div class="stat-value">' + rawLines.length.toLocaleString() + '</div><div class="stat-label">Input Lines</div></div>' +
        '<div class="stat-card"><div class="stat-value">' + lines.length.toLocaleString() + '</div><div class="stat-label">Sorted Lines</div></div>' +
        '<div class="stat-card"><div class="stat-value">' + mode.toUpperCase() + '</div><div class="stat-label">Active Order</div></div>';
    }
    TOOLJIVA_UI.setStatus(statusEl, 'success', 'Sorted ' + lines.length + ' lines (' + mode + ').');
  }

  document.getElementById('btn-sort').addEventListener('click', run);
  modeSel.addEventListener('change', function () { if (input.value) run(); });
  [trimChk, uniqueChk, caseChk, numberedChk].forEach(function (chk) {
    if (chk) chk.addEventListener('change', function () { if (input.value) run(); });
  });
  document.getElementById('btn-sample').addEventListener('click', function () { input.value = 'item10\nitem2\nZebra\nApple\nMango\nBanana\nCherry\nApple'; input.dispatchEvent(new Event('input')); run(); });
  document.getElementById('btn-copy').addEventListener('click', function () { TOOLJIVA_UI.copyText(output.textContent, 'Sorted lines copied'); });
  document.getElementById('btn-download').addEventListener('click', function () { TOOLJIVA_UI.downloadFile('sorted.txt', output.textContent); });
  document.getElementById('btn-clear').addEventListener('click', function () { input.value = ''; output.textContent = ''; if (statsEl) statsEl.innerHTML = ''; TOOLJIVA_UI.setStatus(statusEl, '', ''); input.dispatchEvent(new Event('input')); });
  input.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') run(); });
})();
