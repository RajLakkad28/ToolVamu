(function () {
  const lenInput = document.getElementById('rs-len');
  const countInput = document.getElementById('rs-count');
  const setSel = document.getElementById('rs-set');
  const customEl = document.getElementById('rs-custom');
  const noAmbigChk = document.getElementById('rs-no-ambig');
  const output = document.getElementById('rs-output');
  const statusEl = document.getElementById('tool-status');

  const SETS = {
    alnum: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
    hex: '0123456789abcdef',
    alpha: 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',
    digits: '0123456789'
  };

  // Exact unbiased rejection sampling using 2^32 upper bound
  function makeString(len, poolChars) {
    if (poolChars.length === 1) return poolChars[0].repeat(len);
    const out = [];
    const buf = new Uint32Array(1);
    const limit = 0x100000000 - (0x100000000 % poolChars.length);
    for (let i = 0; i < len; i++) {
      let v;
      do { crypto.getRandomValues(buf); v = buf[0]; } while (v >= limit);
      out.push(poolChars[v % poolChars.length]);
    }
    return out.join('');
  }

  function generate() {
    const len = Math.max(1, Math.min(256, parseInt(lenInput.value, 10) || 24));
    const count = Math.max(1, Math.min(100, parseInt(countInput.value, 10) || 5));
    lenInput.value = len;
    countInput.value = count;
    let rawPool = (setSel.value === 'custom' && customEl && customEl.value)
      ? customEl.value
      : (SETS[setSel.value] || SETS.alnum);
    if (noAmbigChk && noAmbigChk.checked) {
      rawPool = rawPool.replace(/[0Ol1I]/g, '');
    }
    const poolChars = Array.from(new Set(Array.from(rawPool)));
    if (!poolChars.length) { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Enter custom alphabet characters.'); return; }
    const lines = [];
    for (let i = 0; i < count; i++) lines.push(makeString(len, poolChars));
    output.textContent = lines.join('\n');
    const bits = (len * Math.log2(poolChars.length)).toFixed(0);
    TOOLJIVA_UI.setStatus(statusEl, 'success', 'Generated ' + count + ' unbiased CSPRNG string' + (count === 1 ? '' : 's') + ' (~' + bits + ' bits each, alphabet: ' + poolChars.length + ').');
  }

  document.querySelectorAll('[data-rs-preset]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const parts = btn.getAttribute('data-rs-preset').split(':');
      lenInput.value = parts[0];
      countInput.value = parts[1];
      setSel.value = parts[2];
      if (noAmbigChk) noAmbigChk.checked = parts[3] === '1';
      generate();
    });
  });

  [setSel, noAmbigChk].forEach(function (el) { if (el) el.addEventListener('change', generate); });
  document.getElementById('btn-generate').addEventListener('click', generate);
  document.getElementById('btn-copy').addEventListener('click', function () { TOOLJIVA_UI.copyText(output.textContent, 'Random strings copied'); });
  document.getElementById('btn-download').addEventListener('click', function () { TOOLJIVA_UI.downloadFile('random-strings.txt', output.textContent); });
  generate();
})();
