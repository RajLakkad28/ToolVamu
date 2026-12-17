(function () {
  const bytesEl = document.getElementById('st-bytes');
  const countEl = document.getElementById('st-count');
  const formatSel = document.getElementById('st-format');
  const prefixEl = document.getElementById('st-prefix');
  const btnDl = document.getElementById('btn-download');
  const output = document.getElementById('st-output');
  const statusEl = document.getElementById('tool-status');

  function toBase64(bytes) {
    const chunks = [];
    for (let i = 0; i < bytes.length; i += 0x8000) {
      chunks.push(String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)));
    }
    return btoa(chunks.join(''));
  }

  function formatBytes(bytes, fmt) {
    if (fmt === 'hex') return Array.from(bytes, function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    const b64 = toBase64(bytes);
    return fmt === 'base64' ? b64 : b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function generate() {
    const byteLen = Math.max(8, Math.min(128, parseInt(bytesEl.value, 10) || 32));
    const qty = countEl ? Math.max(1, Math.min(25, parseInt(countEl.value, 10) || 1)) : 1;
    bytesEl.value = byteLen;
    if (countEl) countEl.value = qty;
    const prefix = prefixEl.value.trim();
    const lines = [];
    for (let i = 0; i < qty; i++) {
      const bytes = new Uint8Array(byteLen);
      crypto.getRandomValues(bytes);
      const token = formatBytes(bytes, formatSel.value);
      lines.push(prefix ? prefix + token : token);
    }
    output.textContent = lines.join('\n');
    TOOLJIVA_UI.setStatus(statusEl, 'success', 'Generated ' + qty + ' × ' + (byteLen * 8) + '-bit cryptographically random token' + (qty > 1 ? 's' : '') + ' locally.');
  }

  document.querySelectorAll('[data-st-preset]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const parts = btn.getAttribute('data-st-preset').split(':');
      bytesEl.value = parts[0];
      formatSel.value = parts[1];
      prefixEl.value = parts[2] || '';
      generate();
    });
  });

  document.getElementById('btn-generate').addEventListener('click', generate);
  formatSel.addEventListener('change', generate);
  if (countEl) countEl.addEventListener('change', generate);
  document.getElementById('btn-copy').addEventListener('click', function () { TOOLJIVA_UI.copyText(output.textContent, 'Secure token copied'); });
  if (btnDl) btnDl.addEventListener('click', function () { TOOLJIVA_UI.downloadFile('tokens.txt', output.textContent); });
  generate();
})();
