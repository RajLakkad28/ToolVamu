(function () {
  const input = document.getElementById('up-input');
  const partsEl = document.getElementById('up-parts');
  const paramsEl = document.getElementById('up-params');
  const rebuiltWrap = document.getElementById('up-rebuilt-wrap');
  const rebuiltEl = document.getElementById('up-rebuilt');
  const btnStripUtm = document.getElementById('btn-strip-utm');
  const btnCopyClean = document.getElementById('btn-copy-clean');
  const btnAddParam = document.getElementById('btn-add-param');
  const statusEl = document.getElementById('tool-status');
  let lastParsedJson = '';
  let lastRebuiltUrl = '';
  let currentUrlObj = null;
  let paramPairs = [];

  const TRACKING_RE = /^(?:utm_[a-z0-9_]+|fbclid|gclid|dclid|msclkid|mc_cid|mc_eid|igshid|yclid|_hsenc|_hsmi|ref_src)$/i;

  function esc(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function renderParamsTable() {
    if (!paramPairs.length) {
      paramsEl.innerHTML = '<div style="padding:14px;color:var(--color-text-secondary);font-size:0.9rem;">No query parameters found. Click <strong>+ Add Query Param</strong> to append one.</div>';
      return;
    }
    paramsEl.innerHTML = '<table class="data-table"><thead><tr><th>#</th><th>Parameter Key</th><th>Decoded Value</th><th>Action</th></tr></thead><tbody>' +
      paramPairs.map(function (pair, idx) {
        return '<tr><td class="font-mono" style="color:var(--color-text-muted);">' + (idx + 1) + '</td>' +
          '<td><input class="tool-input mono" data-q-role="key" data-q-idx="' + idx + '" value="' + esc(pair[0]) + '" aria-label="Query key ' + (idx + 1) + '" style="padding:4px 8px;font-size:0.84rem;"></td>' +
          '<td><input class="tool-input mono" data-q-role="val" data-q-idx="' + idx + '" value="' + esc(pair[1]) + '" aria-label="Query value ' + (idx + 1) + '" style="padding:4px 8px;font-size:0.84rem;"></td>' +
          '<td><button class="btn btn-danger-ghost btn-sm" type="button" data-q-del="' + idx + '" aria-label="Remove parameter ' + (idx + 1) + '">Remove</button></td></tr>';
      }).join('') + '</tbody></table>';
  }

  function syncUrlFromPairs() {
    if (!currentUrlObj) return;
    const sp = new URLSearchParams();
    paramPairs.forEach(function (pair) {
      if (pair[0]) sp.append(pair[0], pair[1]);
    });
    const rebuilt = new URL(currentUrlObj.href);
    rebuilt.search = sp.toString();
    lastRebuiltUrl = rebuilt.href;
    input.value = lastRebuiltUrl;
    if (rebuiltWrap && rebuiltEl) {
      rebuiltWrap.style.display = 'block';
      rebuiltEl.textContent = lastRebuiltUrl;
    }
    const paramsObj = Object.create(null);
    paramPairs.forEach(function (e) {
      if (!e[0]) return;
      if (Object.prototype.hasOwnProperty.call(paramsObj, e[0])) {
        if (Array.isArray(paramsObj[e[0]])) paramsObj[e[0]].push(e[1]);
        else paramsObj[e[0]] = [paramsObj[e[0]], e[1]];
      } else {
        paramsObj[e[0]] = e[1];
      }
    });
    lastParsedJson = JSON.stringify({ protocol: rebuilt.protocol, origin: rebuilt.origin, hostname: rebuilt.hostname, port: rebuilt.port, pathname: rebuilt.pathname, search: rebuilt.search, hash: rebuilt.hash, params: paramsObj }, null, 2);
  }

  function parse() {
    const raw = input.value.trim();
    if (!raw) {
      partsEl.innerHTML = '';
      paramsEl.innerHTML = '';
      if (rebuiltWrap) rebuiltWrap.style.display = 'none';
      currentUrlObj = null;
      paramPairs = [];
      lastRebuiltUrl = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Enter a full URL (including https://).');
      return;
    }
    try {
      const u = new URL(raw);
      currentUrlObj = u;
      lastRebuiltUrl = u.href;
      if (rebuiltWrap && rebuiltEl) {
        rebuiltWrap.style.display = 'block';
        rebuiltEl.textContent = u.href;
      }
      const fields = [
        ['Protocol', u.protocol],
        ['Origin', u.origin === 'null' ? '(opaque origin)' : u.origin],
        ['Hostname', u.hostname || '(none)'],
        ['Port', u.port || '(default)'],
        ['Pathname', u.pathname],
        ['Hash Fragment', u.hash || '(none)']
      ];
      partsEl.innerHTML = fields.map(function (f) {
        return '<div class="stat-card"><div class="stat-label">' + esc(f[0]) + '</div><div class="font-mono" style="font-size:0.86rem;font-weight:600;margin-top:4px;word-break:break-all;">' + esc(f[1]) + '</div></div>';
      }).join('');

      paramPairs = Array.from(u.searchParams.entries());
      renderParamsTable();

      // Preserve repeated query keys (e.g., ?tag=a&tag=b -> ["a", "b"])
      const paramsObj = Object.create(null);
      paramPairs.forEach(function (e) {
        const k = e[0], v = e[1];
        if (Object.prototype.hasOwnProperty.call(paramsObj, k)) {
          if (Array.isArray(paramsObj[k])) paramsObj[k].push(v);
          else paramsObj[k] = [paramsObj[k], v];
        } else {
          paramsObj[k] = v;
        }
      });
      lastParsedJson = JSON.stringify({ protocol: u.protocol, origin: u.origin, hostname: u.hostname, port: u.port, pathname: u.pathname, search: u.search, hash: u.hash, params: paramsObj }, null, 2);

      TOOLJIVA_UI.setStatus(statusEl, 'success', 'URL parsed via WHATWG URL parser (' + paramPairs.length + ' query parameter' + (paramPairs.length === 1 ? '' : 's') + ').');
    } catch (_) {
      partsEl.innerHTML = '';
      paramsEl.innerHTML = '';
      if (rebuiltWrap) rebuiltWrap.style.display = 'none';
      currentUrlObj = null;
      paramPairs = [];
      lastParsedJson = '';
      lastRebuiltUrl = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Invalid URL. Include a valid protocol such as https://.');
    }
  }

  paramsEl.addEventListener('input', function (e) {
    const t = e.target;
    if (!t || !t.getAttribute) return;
    const idx = parseInt(t.getAttribute('data-q-idx'), 10);
    const role = t.getAttribute('data-q-role');
    if (!Number.isFinite(idx) || !paramPairs[idx] || !role) return;
    paramPairs[idx][role === 'key' ? 0 : 1] = t.value;
    syncUrlFromPairs();
  });

  paramsEl.addEventListener('click', function (e) {
    const t = e.target;
    if (!t || !t.getAttribute) return;
    const del = t.getAttribute('data-q-del');
    if (del !== null) {
      const idx = parseInt(del, 10);
      if (Number.isFinite(idx) && paramPairs[idx]) {
        paramPairs.splice(idx, 1);
        syncUrlFromPairs();
        renderParamsTable();
      }
    }
  });

  if (btnAddParam) {
    btnAddParam.addEventListener('click', function () {
      if (!currentUrlObj) { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Parse a valid URL before adding query parameters.'); return; }
      paramPairs.push(['param', 'value']);
      syncUrlFromPairs();
      renderParamsTable();
    });
  }

  if (btnStripUtm) {
    btnStripUtm.addEventListener('click', function () {
      if (!currentUrlObj) parse();
      if (!currentUrlObj) return;
      const before = paramPairs.length;
      paramPairs = paramPairs.filter(function (pair) { return !TRACKING_RE.test(pair[0]); });
      const removed = before - paramPairs.length;
      syncUrlFromPairs();
      renderParamsTable();
      TOOLJIVA_UI.setStatus(statusEl, 'success', removed ? 'Stripped ' + removed + ' tracking parameter' + (removed === 1 ? '' : 's') + '.' : 'No UTM/tracking parameters present.');
    });
  }

  if (btnCopyClean) {
    btnCopyClean.addEventListener('click', function () { TOOLJIVA_UI.copyText(lastRebuiltUrl || input.value.trim(), 'Clean URL copied'); });
  }

  document.getElementById('btn-parse').addEventListener('click', parse);
  const copyJsonBtn = document.getElementById('btn-copy-json');
  if (copyJsonBtn) copyJsonBtn.addEventListener('click', function () { TOOLJIVA_UI.copyText(lastParsedJson, 'Parsed URL JSON copied'); });
  document.getElementById('btn-sample').addEventListener('click', function () {
    input.value = 'https://tooljiva.com:443/tools/json-formatter?utm_source=google&utm_medium=cpc&tag=dev&tag=json&mode=pretty#examples';
    parse();
  });
  document.getElementById('btn-clear').addEventListener('click', function () {
    input.value = ''; partsEl.innerHTML = ''; paramsEl.innerHTML = '';
    if (rebuiltWrap) rebuiltWrap.style.display = 'none';
    currentUrlObj = null; paramPairs = []; lastParsedJson = ''; lastRebuiltUrl = '';
    TOOLJIVA_UI.setStatus(statusEl, '', '');
  });
  input.addEventListener('input', function () { if (input.value.includes('://')) parse(); });
})();
