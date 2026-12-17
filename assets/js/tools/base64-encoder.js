(function () {
  const input = document.getElementById('b64-input');
  const fileInput = document.getElementById('b64-file');
  const output = document.getElementById('b64-output');
  const imgPrev = document.getElementById('b64-img-preview');
  const urlSafeChk = document.getElementById('b64-urlsafe');
  const wrapChk = document.getElementById('b64-wrap');
  const lineModeChk = document.getElementById('b64-line-mode');
  const statusEl = document.getElementById('tool-status');
  const statsEl = document.getElementById('b64-stats');

  const MAX_CHARS = 5000000;
  let lastImgUrl = null;

  function toUrlSafe(b64) { return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
  function wrapLines76(b64) { return b64.replace(/(.{76})/g, '$1\n'); }

  function encodeUtf8ToBase64(str, urlSafe, wrap) {
    const bytes = new TextEncoder().encode(str);
    const chunks = [];
    for (let i = 0; i < bytes.length; i += 0x8000) {
      chunks.push(String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)));
    }
    let b64 = btoa(chunks.join(''));
    if (urlSafe) b64 = toUrlSafe(b64);
    else if (wrap) b64 = wrapLines76(b64);
    return b64;
  }

  function decodeBase64ToBytes(str) {
    const clean = str.trim().replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
    if (!clean) throw new Error('Empty Base64 input.');
    if (clean.length % 4 === 1) throw new Error('Invalid Base64 length (mod 4 cannot equal 1).');
    if (!/^[A-Za-z0-9+/]*={0,2}$/.test(clean)) throw new Error('Contains non-Base64 characters.');
    const padded = clean.length % 4 ? clean + '='.repeat(4 - (clean.length % 4)) : clean;
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function hideImgPreview() {
    if (imgPrev) imgPrev.style.display = 'none';
    if (lastImgUrl) { URL.revokeObjectURL(lastImgUrl); lastImgUrl = null; }
  }

  function maybeShowImagePreview(bytes, rawInput) {
    if (!imgPrev) return false;
    if (/^data:image\/[a-z0-9+.-]+;base64,/i.test(rawInput.trim())) {
      imgPrev.src = rawInput.trim();
      imgPrev.style.display = 'block';
      return true;
    }
    let mime = '';
    if (bytes.length > 4 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4E && bytes[3] === 0x47) mime = 'image/png';
    else if (bytes.length > 3 && bytes[0] === 0xFF && bytes[1] === 0xD8 && bytes[2] === 0xFF) mime = 'image/jpeg';
    else if (bytes.length > 6 && bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46) mime = 'image/gif';
    else if (bytes.length > 12 && bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[8] === 0x57 && bytes[9] === 0x45) mime = 'image/webp';
    if (mime) {
      hideImgPreview();
      lastImgUrl = URL.createObjectURL(new Blob([bytes], { type: mime }));
      imgPrev.src = lastImgUrl;
      imgPrev.style.display = 'block';
      return mime;
    }
    hideImgPreview();
    return false;
  }

  function showStats(inSize, outText) {
    if (!statsEl) return;
    const outB = new Blob([outText]).size;
    const ratio = inSize > 0 ? Math.round((outB / inSize) * 100) : 0;
    statsEl.innerHTML =
      '<div class="stat-card"><div class="stat-value">' + inSize.toLocaleString() + ' B</div><div class="stat-label">Input Size</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + outB.toLocaleString() + ' B</div><div class="stat-label">Output Size</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + ratio + '%</div><div class="stat-label">Size Ratio</div></div>';
  }

  function runEncode() {
    hideImgPreview();
    if (!input.value) {
      output.textContent = '';
      if (statsEl) statsEl.innerHTML = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Enter text or drop a file to encode.');
      return;
    }
    if (TOOLJIVA_UI.checkTextSize && !TOOLJIVA_UI.checkTextSize(input.value, MAX_CHARS, statusEl)) return;
    try {
      const perLine = lineModeChk && lineModeChk.checked;
      const res = perLine
        ? input.value.split(/\r?\n/).map(function (l) { return l ? encodeUtf8ToBase64(l, urlSafeChk.checked, false) : ''; }).join('\n')
        : encodeUtf8ToBase64(input.value, urlSafeChk.checked, wrapChk && wrapChk.checked);
      output.textContent = res;
      showStats(new Blob([input.value]).size, res);
      TOOLJIVA_UI.setStatus(statusEl, 'success', 'Encoded UTF-8 text to Base64' + (perLine ? ' (line-by-line)' : '') + (urlSafeChk.checked ? ' (URL-safe RFC 4648).' : '.'));
    } catch (err) {
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Encoding error: ' + err.message);
    }
  }

  function runDecode() {
    hideImgPreview();
    if (!input.value.trim()) {
      output.textContent = '';
      if (statsEl) statsEl.innerHTML = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Enter a Base64 string to decode.');
      return;
    }
    if (TOOLJIVA_UI.checkTextSize && !TOOLJIVA_UI.checkTextSize(input.value, MAX_CHARS, statusEl)) return;
    try {
      const perLine = lineModeChk && lineModeChk.checked;
      if (perLine) {
        const lines = input.value.split(/\r?\n/);
        const decodedLines = lines.map(function (l) {
          const t = l.trim();
          if (!t) return '';
          const b = decodeBase64ToBytes(t.replace(/^data:[^;]+;base64,/i, ''));
          return new TextDecoder('utf-8', { fatal: false }).decode(b);
        });
        const joined = decodedLines.join('\n');
        output.textContent = joined;
        showStats(new Blob([input.value]).size, joined);
        TOOLJIVA_UI.setStatus(statusEl, 'success', 'Decoded ' + lines.length + ' line(s) from Base64.');
        return;
      }

      const rawTrim = input.value.trim();
      const b64Part = rawTrim.replace(/^data:[^;]+;base64,/i, '');
      const bytes = decodeBase64ToBytes(b64Part);
      const detectedImg = maybeShowImagePreview(bytes, rawTrim);
      let isBinary = false;
      let text;
      try {
        text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
      } catch (_) {
        isBinary = true;
        text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
      }
      output.textContent = text;
      showStats(new Blob([input.value]).size, text);
      TOOLJIVA_UI.setStatus(
        statusEl,
        'success',
        detectedImg
          ? 'Decoded ' + bytes.length.toLocaleString() + ' bytes — binary image preview rendered below.'
          : isBinary
            ? 'Decoded ' + bytes.length.toLocaleString() + ' bytes (contains non-UTF-8 binary data).'
            : 'Decoded valid UTF-8 text (' + bytes.length.toLocaleString() + ' bytes).'
      );
    } catch (err) {
      output.textContent = '';
      if (statsEl) statsEl.innerHTML = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Invalid Base64: ' + err.message);
    }
  }

  document.getElementById('btn-encode').addEventListener('click', runEncode);
  document.getElementById('btn-decode').addEventListener('click', runDecode);
  document.getElementById('btn-swap').addEventListener('click', function () {
    const tmp = input.value; input.value = output.textContent; output.textContent = tmp;
    input.dispatchEvent(new Event('input'));
  });
  document.getElementById('btn-sample').addEventListener('click', function () {
    input.value = 'Hello, ToolJiva! UTF-8 ready: café 🚀 日本語';
    input.dispatchEvent(new Event('input'));
    runEncode();
  });
  document.getElementById('btn-copy').addEventListener('click', function () { TOOLJIVA_UI.copyText(output.textContent, 'Result copied'); });
  document.getElementById('btn-download').addEventListener('click', function () { TOOLJIVA_UI.downloadFile('base64-output.txt', output.textContent); });
  document.getElementById('btn-clear').addEventListener('click', function () {
    hideImgPreview();
    input.value = ''; output.textContent = '';
    if (statsEl) statsEl.innerHTML = '';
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
      reader.onload = function (e) {
        const res = String(e.target.result || '');
        let b64 = res.includes(',') ? res.split(',')[1] : res;
        if (urlSafeChk.checked) b64 = toUrlSafe(b64);
        else if (wrapChk && wrapChk.checked) b64 = wrapLines76(b64);
        output.textContent = b64;
        showStats(f.size, output.textContent);
        TOOLJIVA_UI.setStatus(statusEl, 'success', 'Encoded file "' + f.name + '" (' + f.size.toLocaleString() + ' B)' + (urlSafeChk.checked ? ' as URL-safe Base64.' : ' locally.'));
      };
      reader.readAsDataURL(f);
    });
  }
  input.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') runEncode(); });
})();
