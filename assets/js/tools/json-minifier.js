(function () {
  const input = document.getElementById('min-input');
  const fileInput = document.getElementById('min-file');
  const output = document.getElementById('min-output');
  const stripChk = document.getElementById('min-strip-comments');
  const escapeBtn = document.getElementById('btn-escape-json');
  const unescapeBtn = document.getElementById('btn-unescape-json');
  const statusEl = document.getElementById('tool-status');
  const statsEl = document.getElementById('min-stats');
  const barEl = document.getElementById('min-savings-bar');

  const SAMPLE = '{\n  // Optional comment stripped safely\n  "name": "ToolJiva",\n  "homepage": "https://tooljiva.com/",\n  "category": "Developer Tools",\n  "tags": [\n    "json",\n    "minify",\n    "performance"\n  ],\n  "clientSide": true,\n}';

  function stripCommentsAndTrailing(raw) {
    const s = raw.replace(/^\uFEFF/, '');
    const out = [];
    let i = 0;
    const len = s.length;
    while (i < len) {
      const ch = s[i];
      if (ch === '"') {
        let j = i + 1;
        while (j < len) {
          if (s[j] === '\\') { j += 2; continue; }
          if (s[j] === '"') { j++; break; }
          j++;
        }
        out.push(s.slice(i, j));
        i = j;
      } else if (ch === '/' && s[i + 1] === '/') {
        while (i < len && s[i] !== '\n') i++;
      } else if (ch === '/' && s[i + 1] === '*') {
        const end = s.indexOf('*/', i + 2);
        i = end === -1 ? len : end + 2;
      } else if (ch === ',') {
        let j = i + 1;
        while (j < len) {
          if (/\s/.test(s[j])) { j++; continue; }
          if (s[j] === '/' && s[j + 1] === '/') { while (j < len && s[j] !== '\n') j++; continue; }
          if (s[j] === '/' && s[j + 1] === '*') { const e = s.indexOf('*/', j + 2); j = e === -1 ? len : e + 2; continue; }
          break;
        }
        if (s[j] === '}' || s[j] === ']') { i++; continue; }
        out.push(',');
        i++;
      } else {
        out.push(ch);
        i++;
      }
    }
    return out.join('');
  }

  function formatError(raw, err) {
    const msg = err.message || 'Invalid JSON';
    let line = null, col = null;
    const lc = msg.match(/line\s+(\d+)\s+column\s+(\d+)/i);
    const m = msg.match(/position\s+(\d+)/i);
    if (lc) {
      line = parseInt(lc[1], 10);
      col = parseInt(lc[2], 10);
    } else if (m) {
      const pos = Math.min(raw.length, parseInt(m[1], 10));
      const before = raw.slice(0, pos);
      line = before.split('\n').length;
      col = pos - before.lastIndexOf('\n');
    }
    if (line && col) {
      const snippet = (raw.split('\n')[line - 1] || '').trim().slice(0, 70);
      return 'Line ' + line + ', Column ' + col + ' — ' + msg + (snippet ? ' | Near: "' + snippet + '"' : '');
    }
    return 'Syntax Error: ' + msg;
  }

  async function estimateGzip(str) {
    if (typeof CompressionStream !== 'function') return null;
    try {
      const stream = new Blob([str]).stream().pipeThrough(new CompressionStream('gzip'));
      const buf = await new Response(stream).arrayBuffer();
      return buf.byteLength;
    } catch (_) {
      return null;
    }
  }

  async function updateMetrics(raw, outText, label) {
    const rawBytes = new Blob([raw]).size;
    const outBytes = new Blob([outText]).size;
    const saved = Math.max(0, rawBytes - outBytes);
    const pct = rawBytes > 0 ? ((saved / rawBytes) * 100) : 0;
    const gzipBytes = await estimateGzip(outText);
    if (barEl) barEl.style.width = Math.min(100, Math.round(pct)) + '%';
    if (statsEl) {
      statsEl.innerHTML =
        '<div class="stat-card"><div class="stat-value">' + rawBytes.toLocaleString() + ' B</div><div class="stat-label">Original Size</div></div>' +
        '<div class="stat-card"><div class="stat-value">' + outBytes.toLocaleString() + ' B</div><div class="stat-label">' + label + '</div></div>' +
        '<div class="stat-card"><div class="stat-value" style="color:var(--color-success)">-' + pct.toFixed(1) + '%</div><div class="stat-label">Saved (' + saved.toLocaleString() + ' B)</div></div>' +
        '<div class="stat-card"><div class="stat-value">' + (gzipBytes !== null ? gzipBytes.toLocaleString() + ' B' : 'N/A') + '</div><div class="stat-label">Est. Gzip Transfer</div></div>';
    }
    return { saved: saved, pct: pct };
  }

  async function runMinify() {
    let raw = input.value.replace(/^\uFEFF/, '').trim();
    if (!raw) {
      output.textContent = '';
      if (statsEl) statsEl.innerHTML = '';
      if (barEl) barEl.style.width = '0%';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Paste JSON input or drop a .json file to minify.');
      return;
    }
    if (TOOLJIVA_UI.checkTextSize && !TOOLJIVA_UI.checkTextSize(raw, 5000000, statusEl)) return;
    const candidate = stripChk && stripChk.checked ? stripCommentsAndTrailing(raw) : raw;
    try {
      const parsed = JSON.parse(candidate);
      const minified = JSON.stringify(parsed);
      output.textContent = minified;
      const stats = await updateMetrics(raw, minified, 'Minified Size');
      TOOLJIVA_UI.setStatus(statusEl, 'success', 'JSON minified successfully. Saved ' + stats.saved.toLocaleString() + ' bytes (' + stats.pct.toFixed(1) + '%).');
    } catch (err) {
      output.textContent = '';
      if (statsEl) statsEl.innerHTML = '';
      if (barEl) barEl.style.width = '0%';
      TOOLJIVA_UI.setStatus(statusEl, 'error', formatError(candidate, err));
    }
  }

  if (escapeBtn) {
    escapeBtn.addEventListener('click', async function () {
      const raw = input.value.replace(/^\uFEFF/, '').trim();
      if (!raw) { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Paste JSON before escaping.'); return; }
      try {
        const parsed = JSON.parse(stripChk && stripChk.checked ? stripCommentsAndTrailing(raw) : raw);
        const escaped = JSON.stringify(JSON.stringify(parsed));
        output.textContent = escaped;
        await updateMetrics(raw, escaped, 'Escaped String');
        TOOLJIVA_UI.setStatus(statusEl, 'success', 'Minified and escaped JSON as a safe string literal.');
      } catch (err) {
        TOOLJIVA_UI.setStatus(statusEl, 'error', formatError(raw, err));
      }
    });
  }

  if (unescapeBtn) {
    unescapeBtn.addEventListener('click', async function () {
      const raw = input.value.trim();
      if (!raw) { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Paste a quoted/escaped JSON string to unescape.'); return; }
      try {
        let val = raw.startsWith('"') ? JSON.parse(raw) : JSON.parse('"' + raw.replace(/"/g, '\\"') + '"');
        if (typeof val === 'string') {
          try { val = JSON.stringify(JSON.parse(val), null, 2); } catch (_) {}
        } else {
          val = JSON.stringify(val, null, 2);
        }
        output.textContent = val;
        await updateMetrics(raw, val, 'Unescaped Size');
        TOOLJIVA_UI.setStatus(statusEl, 'success', 'Unescaped stringified JSON payload.');
      } catch (err) {
        TOOLJIVA_UI.setStatus(statusEl, 'error', 'Could not unescape JSON string: ' + err.message);
      }
    });
  }

  document.getElementById('btn-minify').addEventListener('click', runMinify);
  document.getElementById('btn-sample').addEventListener('click', function () { input.value = SAMPLE; input.dispatchEvent(new Event('input')); runMinify(); });
  document.getElementById('btn-copy').addEventListener('click', function () { TOOLJIVA_UI.copyText(output.textContent, 'Minified JSON copied'); });
  document.getElementById('btn-download').addEventListener('click', function () { TOOLJIVA_UI.downloadFile('minified.json', output.textContent, 'application/json'); });
  document.getElementById('btn-clear').addEventListener('click', function () { input.value = ''; output.textContent = ''; if (statsEl) statsEl.innerHTML = ''; if (barEl) barEl.style.width = '0%'; TOOLJIVA_UI.setStatus(statusEl, '', ''); input.dispatchEvent(new Event('input')); });
  if (fileInput) {
    fileInput.addEventListener('change', function () {
      const f = fileInput.files && fileInput.files[0];
      if (!f) return;
      if (TOOLJIVA_UI.checkFileSize && !TOOLJIVA_UI.checkFileSize(f, 10, statusEl)) return;
      const reader = new FileReader();
      reader.onerror = function () { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Could not read the selected file.'); };
      reader.onload = function (e) { input.value = e.target.result; input.dispatchEvent(new Event('input')); runMinify(); };
      reader.readAsText(f);
    });
  }
  input.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') runMinify(); });
})();
