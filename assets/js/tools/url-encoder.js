(function () {
  const input = document.getElementById('url-input');
  const output = document.getElementById('url-output');
  const modeSel = document.getElementById('url-mode');
  const plusChk = document.getElementById('url-plus');
  const lineModeChk = document.getElementById('url-line-mode');
  const statusEl = document.getElementById('tool-status');
  const statsEl = document.getElementById('url-stats');

  function encodeRfc3986(str) {
    return encodeURIComponent(str).replace(/[!'()*]/g, function (c) {
      return '%' + c.charCodeAt(0).toString(16).toUpperCase();
    });
  }

  function encodeOne(str) {
    let res = modeSel.value === 'full' ? encodeURI(str) : encodeRfc3986(str);
    if (plusChk && plusChk.checked && modeSel.value === 'component') res = res.replace(/%20/g, '+');
    return res;
  }

  function decodeOne(str) {
    const normalized = modeSel.value === 'component' ? str.replace(/\+/g, '%20') : str;
    return modeSel.value === 'full' ? decodeURI(normalized) : decodeURIComponent(normalized);
  }

  function showStats(inTxt, outTxt) {
    if (!statsEl) return;
    statsEl.innerHTML =
      '<div class="stat-card"><div class="stat-value">' + inTxt.length.toLocaleString() + '</div><div class="stat-label">Input Chars</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + outTxt.length.toLocaleString() + '</div><div class="stat-label">Output Chars</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + new Blob([outTxt]).size.toLocaleString() + ' B</div><div class="stat-label">Output Bytes</div></div>';
  }

  function runEncode() {
    if (!input.value) {
      output.textContent = '';
      if (statsEl) statsEl.innerHTML = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Enter a URL or query parameter to encode.');
      return;
    }
    if (TOOLJIVA_UI.checkTextSize && !TOOLJIVA_UI.checkTextSize(input.value, 1000000, statusEl)) return;
    try {
      const perLine = lineModeChk && lineModeChk.checked;
      const res = perLine ? input.value.split(/\r?\n/).map(encodeOne).join('\n') : encodeOne(input.value);
      output.textContent = res;
      showStats(input.value, res);
      TOOLJIVA_UI.setStatus(statusEl, 'success', 'Encoded using ' + (modeSel.value === 'full' ? 'RFC 3986 encodeURI' : 'RFC 3986 component encoding') + (perLine ? ' (line-by-line).' : '.'));
    } catch (err) {
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Encoding error (check for lone UTF-16 surrogates): ' + err.message);
    }
  }

  function runDecode() {
    if (!input.value) {
      output.textContent = '';
      if (statsEl) statsEl.innerHTML = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Enter an encoded URL string to decode.');
      return;
    }
    if (TOOLJIVA_UI.checkTextSize && !TOOLJIVA_UI.checkTextSize(input.value, 1000000, statusEl)) return;
    try {
      const perLine = lineModeChk && lineModeChk.checked;
      const res = perLine ? input.value.split(/\r?\n/).map(decodeOne).join('\n') : decodeOne(input.value);
      output.textContent = res;
      showStats(input.value, res);
      TOOLJIVA_UI.setStatus(statusEl, 'success', 'Decoded successfully' + (perLine ? ' (line-by-line).' : '.'));
    } catch (_) {
      output.textContent = '';
      if (statsEl) statsEl.innerHTML = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Malformed percent-encoding detected (e.g., an incomplete % escape or invalid UTF-8 sequence).');
    }
  }

  document.getElementById('btn-encode').addEventListener('click', runEncode);
  document.getElementById('btn-decode').addEventListener('click', runDecode);
  document.getElementById('btn-swap').addEventListener('click', function () {
    const tmp = input.value; input.value = output.textContent; output.textContent = tmp;
    input.dispatchEvent(new Event('input'));
  });
  document.getElementById('btn-sample').addEventListener('click', function () {
    input.value = 'https://example.com/search?q=json formatter & filter=free+tools&lang=café';
    input.dispatchEvent(new Event('input'));
    runEncode();
  });
  document.getElementById('btn-copy').addEventListener('click', function () { TOOLJIVA_UI.copyText(output.textContent, 'URL result copied'); });
  document.getElementById('btn-download').addEventListener('click', function () { TOOLJIVA_UI.downloadFile('url-output.txt', output.textContent); });
  document.getElementById('btn-clear').addEventListener('click', function () {
    input.value = ''; output.textContent = '';
    if (statsEl) statsEl.innerHTML = '';
    TOOLJIVA_UI.setStatus(statusEl, '', '');
    input.dispatchEvent(new Event('input'));
  });
  input.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') runEncode(); });
})();
