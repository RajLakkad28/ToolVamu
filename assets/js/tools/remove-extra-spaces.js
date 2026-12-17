(function () {
  const input = document.getElementById('sp-input');
  const output = document.getElementById('sp-output');
  const blankChk = document.getElementById('sp-blank');
  const joinChk = document.getElementById('sp-join');
  const allChk = document.getElementById('sp-all');
  const statsEl = document.getElementById('sp-stats');
  const statusEl = document.getElementById('tool-status');

  function clean() {
    if (!input.value) {
      output.textContent = '';
      if (statsEl) statsEl.innerHTML = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Paste text to clean up.');
      return;
    }
    if (TOOLJIVA_UI.checkTextSize && !TOOLJIVA_UI.checkTextSize(input.value, 5000000, statusEl)) return;
    const cleanedZero = input.value.replace(/[\u200B-\u200D\uFEFF]/g, '');
    let result = '';
    if (allChk && allChk.checked) {
      if (joinChk && joinChk.checked) result = cleanedZero.replace(/\s+/g, '');
      else result = cleanedZero.split(/\r?\n/).map(function (l) { return l.replace(/[ \t\u00A0]+/g, ''); }).filter(function (l) { return !(blankChk && blankChk.checked) || l !== ''; }).join('\n');
    } else {
      let lines = cleanedZero.split(/\r?\n/).map(function (l) {
        return l.replace(/[ \t\u00A0]+/g, ' ').trim();
      });
      if (blankChk && blankChk.checked) lines = lines.filter(Boolean);
      result = (joinChk && joinChk.checked) ? lines.filter(Boolean).join(' ') : lines.join('\n');
    }
    output.textContent = result;
    const saved = Math.max(0, input.value.length - result.length);
    if (statsEl) {
      statsEl.innerHTML =
        '<div class="stat-card"><div class="stat-value">' + input.value.length.toLocaleString() + '</div><div class="stat-label">Original Chars</div></div>' +
        '<div class="stat-card"><div class="stat-value">' + result.length.toLocaleString() + '</div><div class="stat-label">Cleaned Chars</div></div>' +
        '<div class="stat-card"><div class="stat-value">' + saved.toLocaleString() + '</div><div class="stat-label">Whitespace Removed</div></div>';
    }
    TOOLJIVA_UI.setStatus(statusEl, 'success', 'Removed ' + saved + ' extra whitespace character' + (saved === 1 ? '' : 's') + ' (' + input.value.length + ' → ' + result.length + ').');
  }

  document.getElementById('btn-clean').addEventListener('click', clean);
  [blankChk, joinChk, allChk].forEach(function (c) {
    if (c) c.addEventListener('change', function () { if (input.value) clean(); });
  });
  document.getElementById('btn-sample').addEventListener('click', function () { input.value = '   Hello     world!   \n\n\nThis   has    too   many    spaces.   '; input.dispatchEvent(new Event('input')); clean(); });
  document.getElementById('btn-copy').addEventListener('click', function () { TOOLJIVA_UI.copyText(output.textContent, 'Cleaned text copied'); });
  document.getElementById('btn-download').addEventListener('click', function () { TOOLJIVA_UI.downloadFile('cleaned.txt', output.textContent); });
  document.getElementById('btn-clear').addEventListener('click', function () { input.value = ''; output.textContent = ''; if (statsEl) statsEl.innerHTML = ''; TOOLJIVA_UI.setStatus(statusEl, '', ''); input.dispatchEvent(new Event('input')); });
  input.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') clean(); });
})();
