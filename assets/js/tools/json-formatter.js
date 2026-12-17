(function () {
  const input = document.getElementById('json-input');
  const fileInput = document.getElementById('json-file');
  const pathInput = document.getElementById('json-path');
  const codeOut = document.getElementById('json-output');
  const codeWrap = document.getElementById('json-code-wrap');
  const lineGutter = document.getElementById('json-line-gutter');
  const lineNumsChk = document.getElementById('json-line-nums');
  const treeOut = document.getElementById('json-tree-output');
  const tsOut = document.getElementById('json-ts-output');
  const yamlOut = document.getElementById('json-yaml-output');
  const csvOut = document.getElementById('json-csv-output');
  const indentSel = document.getElementById('json-indent');
  const sortKeysChk = document.getElementById('json-sort-keys');
  const statusEl = document.getElementById('tool-status');
  const statsEl = document.getElementById('json-stats');
  const tabCode = document.getElementById('tab-code');
  const tabTree = document.getElementById('tab-tree');
  const tabTs = document.getElementById('tab-ts');
  const tabYaml = document.getElementById('tab-yaml');
  const tabCsv = document.getElementById('tab-csv');
  const treeActions = document.getElementById('tree-actions');

  let lastFormattedText = '';
  let lastParsedObj = undefined;
  let lastTsText = '';
  let lastYamlText = '';
  let lastCsvText = '';
  let activeView = 'code';

  const SAMPLE = JSON.stringify({
    service: 'ToolJiva API',
    version: '2.1.0',
    live: true,
    features: ['syntax-highlighting', 'tree-explorer', 'auto-repair'],
    privacy: { clientSideOnly: true, dataUploaded: false, notes: null },
    limits: { maxRequestsPerMin: 120, timeoutMs: 5000 }
  });

  function esc(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function sortObject(value, seen) {
    if (!seen) seen = new WeakSet();
    if (Array.isArray(value)) return value.map(function (v) { return sortObject(v, seen); });
    if (value && typeof value === 'object') {
      if (seen.has(value)) return value;
      seen.add(value);
      const out = {};
      Object.keys(value).sort().forEach(function (key) {
        out[key] = sortObject(value[key], seen);
      });
      return out;
    }
    return value;
  }

  function countStats(val, depth) {
    if (Array.isArray(val)) {
      let keys = 0, maxD = depth;
      for (let i = 0; i < val.length; i++) {
        const s = countStats(val[i], depth + 1);
        keys += s.keys;
        if (s.maxD > maxD) maxD = s.maxD;
      }
      return { keys: keys, maxD: maxD };
    }
    if (val && typeof val === 'object') {
      const ks = Object.keys(val);
      let keys = ks.length, maxD = depth;
      for (let i = 0; i < ks.length; i++) {
        const s = countStats(val[ks[i]], depth + 1);
        keys += s.keys;
        if (s.maxD > maxD) maxD = s.maxD;
      }
      return { keys: keys, maxD: maxD };
    }
    return { keys: 0, maxD: depth };
  }

  // Safe JSON dot/bracket path evaluator (supports $.a.b[0], a.b.c, [*].name)
  function queryJsonPath(obj, query) {
    if (!query || !query.trim()) return { matched: false, value: obj };
    let q = query.trim().replace(/^\$\.?/, '');
    if (!q) return { matched: true, value: obj };
    const segments = [];
    const re = /([^.[\]]+)|\[(\*|\d+|"[^"]*"|'[^']*')\]/g;
    let m;
    while ((m = re.exec(q)) !== null) {
      let seg = m[1] !== undefined ? m[1] : m[2];
      if ((seg.startsWith('"') && seg.endsWith('"')) || (seg.startsWith("'") && seg.endsWith("'"))) seg = seg.slice(1, -1);
      segments.push(seg);
    }
    if (!segments.length) return { matched: true, value: obj };
    function step(cur, idx) {
      if (idx >= segments.length) return cur;
      if (cur === null || cur === undefined) return undefined;
      const seg = segments[idx];
      if (seg === '*' && Array.isArray(cur)) {
        return cur.map(function (item) { return step(item, idx + 1); }).filter(function (v) { return v !== undefined; });
      }
      return step(cur[seg], idx + 1);
    }
    return { matched: true, value: step(obj, 0) };
  }

  // Recursive JSON -> TypeScript Interfaces generator
  function jsonToTypeScript(rootVal) {
    const interfaces = [];
    const namesSeen = new Set();

    function pascal(name) {
      const cleaned = String(name || 'Item').replace(/[^a-zA-Z0-9_$]+/g, ' ').trim();
      const parts = cleaned.split(/\s+/).map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1); });
      let out = parts.join('') || 'Item';
      if (!/^[a-zA-Z_$]/.test(out)) out = 'T' + out;
      let candidate = out, n = 2;
      while (namesSeen.has(candidate)) candidate = out + (n++);
      namesSeen.add(candidate);
      return candidate;
    }

    function inferType(val, nameHint) {
      if (val === null) return 'null';
      if (Array.isArray(val)) {
        if (!val.length) return 'unknown[]';
        const elemTypes = Array.from(new Set(val.slice(0, 12).map(function (v) {
          return inferType(v, nameHint.replace(/s$/, '') || 'Item');
        })));
        return elemTypes.length === 1 ? elemTypes[0] + '[]' : '(' + elemTypes.join(' | ') + ')[]';
      }
      if (typeof val === 'object') {
        const ifaceName = pascal(nameHint);
        const lines = ['export interface ' + ifaceName + ' {'];
        Object.keys(val).forEach(function (k) {
          const safeKey = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(k) ? k : JSON.stringify(k);
          lines.push('  ' + safeKey + ': ' + inferType(val[k], k) + ';');
        });
        lines.push('}');
        interfaces.push(lines.join('\n'));
        return ifaceName;
      }
      return typeof val;
    }

    const rootType = inferType(rootVal, 'RootObject');
    if (Array.isArray(rootVal) || typeof rootVal !== 'object' || rootVal === null) {
      interfaces.push('export type RootPayload = ' + rootType + ';');
    }
    return interfaces.join('\n\n');
  }

  // Strict O(n) single-pass JSON syntax highlighter (zero substring .match() allocations)
  function highlightJson(jsonText) {
    const parts = [];
    let i = 0;
    const len = jsonText.length;
    while (i < len) {
      const ch = jsonText[i];
      if (ch === '"') {
        let j = i + 1;
        while (j < len) {
          if (jsonText[j] === '\\') { j += 2; continue; }
          if (jsonText[j] === '"') { j++; break; }
          j++;
        }
        const token = jsonText.slice(i, j);
        let k = j;
        while (k < len && (jsonText[k] === ' ' || jsonText[k] === '\t')) k++;
        const isKey = jsonText[k] === ':';
        parts.push('<span class="', isKey ? 'json-key' : 'json-str', '">', esc(token), '</span>');
        i = j;
      } else if (ch === 't' && jsonText.startsWith('true', i)) {
        parts.push('<span class="json-bool">true</span>');
        i += 4;
      } else if (ch === 'f' && jsonText.startsWith('false', i)) {
        parts.push('<span class="json-bool">false</span>');
        i += 5;
      } else if (ch === 'n' && jsonText.startsWith('null', i)) {
        parts.push('<span class="json-null">null</span>');
        i += 4;
      } else if (ch === '-' || (ch >= '0' && ch <= '9')) {
        let j = i;
        if (jsonText[j] === '-') j++;
        let digits = 0;
        while (j < len && jsonText[j] >= '0' && jsonText[j] <= '9') { j++; digits++; }
        if (digits > 0 && jsonText[j] === '.' && j + 1 < len && jsonText[j + 1] >= '0' && jsonText[j + 1] <= '9') {
          j++;
          while (j < len && jsonText[j] >= '0' && jsonText[j] <= '9') j++;
        }
        if (digits > 0 && (jsonText[j] === 'e' || jsonText[j] === 'E')) {
          let e = j + 1;
          if (jsonText[e] === '+' || jsonText[e] === '-') e++;
          let expDigits = 0;
          while (e < len && jsonText[e] >= '0' && jsonText[e] <= '9') { e++; expDigits++; }
          if (expDigits > 0) j = e;
        }
        if (digits > 0) {
          parts.push('<span class="json-num">', jsonText.slice(i, j), '</span>');
          i = j;
        } else {
          parts.push(esc(ch));
          i++;
        }
      } else {
        parts.push(esc(ch));
        i++;
      }
    }
    return parts.join('');
  }

  const MAX_HIGHLIGHT = 150000;
  const MAX_CHARS = 5000000;

  function buildTree(val, keyName, depth, state) {
    state = state || { count: 0, limit: 1500, truncated: false };
    if (state.count >= state.limit) {
      if (!state.truncated) {
        state.truncated = true;
        return '<div class="json-tree-leaf" style="color:var(--color-warning);">… Tree preview capped at 1,500 nodes for smooth UI (Code view contains full JSON).</div>';
      }
      return '';
    }
    state.count++;
    const keyHtml = keyName !== null ? '<span class="json-key">&quot;' + esc(keyName) + '&quot;</span>: ' : '';
    if (val && typeof val === 'object') {
      const isArr = Array.isArray(val);
      const entries = isArr ? val.map(function (v, i) { return [String(i), v]; }) : Object.keys(val).map(function (k) { return [k, val[k]]; });
      const openAttr = depth < 2 ? ' open' : '';
      const label = isArr ? '[' + entries.length + ']' : '{' + entries.length + '}';
      const children = entries.map(function (pair) { return buildTree(pair[1], isArr ? null : pair[0], depth + 1, state); }).join('');
      return '<details' + openAttr + '><summary>' + keyHtml + '<span class="json-tree-count">' + label + '</span></summary>' + children + '</details>';
    }
    let valHtml;
    if (typeof val === 'string') valHtml = '<span class="json-str">&quot;' + esc(val.length > 1000 ? val.slice(0, 1000) + '…' : val) + '&quot;</span>';
    else if (typeof val === 'number') valHtml = '<span class="json-num">' + val + '</span>';
    else if (typeof val === 'boolean') valHtml = '<span class="json-bool">' + val + '</span>';
    else valHtml = '<span class="json-null">null</span>';
    return '<div class="json-tree-leaf">' + keyHtml + valHtml + '</div>';
  }

  function formatErrorWithLocation(raw, err) {
    const msg = err.message || 'Invalid JSON';
    let line = null, col = null;
    const lcMatch = msg.match(/line\s+(\d+)\s+column\s+(\d+)/i);
    const posMatch = msg.match(/position\s+(\d+)/i);
    if (lcMatch) {
      line = parseInt(lcMatch[1], 10);
      col = parseInt(lcMatch[2], 10);
    } else if (posMatch) {
      const pos = Math.min(raw.length, parseInt(posMatch[1], 10));
      const before = raw.slice(0, pos);
      line = before.split('\n').length;
      col = pos - before.lastIndexOf('\n');
    }
    if (line && col) {
      const lines = raw.split('\n');
      const errLine = (lines[line - 1] || '').trim().slice(0, 80);
      return 'Line ' + line + ', Column ' + col + ' — ' + msg + (errLine ? ' | Near: "' + errLine + '"' : '');
    }
    return 'Syntax Error: ' + msg;
  }

  function repairJson(raw) {
    let s = raw.replace(/^\uFEFF/, '');
    const out = [];
    let i = 0;
    const len = s.length;
    function isIdentStart(c) { return /[a-zA-Z_$]/.test(c); }
    function isIdentPart(c) { return /[a-zA-Z0-9_$]/.test(c); }
    while (i < len) {
      const ch = s[i];
      if (ch === '/' && s[i + 1] === '/') { while (i < len && s[i] !== '\n') i++; continue; }
      if (ch === '/' && s[i + 1] === '*') { const end = s.indexOf('*/', i + 2); i = end === -1 ? len : end + 2; continue; }
      if (ch === '"' || ch === '“' || ch === '”') {
        const qEnd = ch === '“' ? '”' : ch;
        out.push('"'); i++;
        while (i < len) {
          const c = s[i];
          if (c === '\\' && i + 1 < len) { out.push(c, s[i + 1]); i += 2; continue; }
          if (c === '"' || c === qEnd) { i++; break; }
          if (c === '\n') { out.push('\\n'); i++; continue; }
          if (c === '\r') { i++; continue; }
          out.push(c === '"' ? '\\"' : c); i++;
        }
        out.push('"'); continue;
      }
      if (ch === "'" || ch === '‘' || ch === '’') {
        const qEnd = ch === '‘' ? '’' : ch;
        out.push('"'); i++;
        while (i < len) {
          const c = s[i];
          if (c === '\\' && i + 1 < len) { const nxt = s[i + 1]; if (nxt === "'") out.push("'"); else out.push('\\', nxt); i += 2; continue; }
          if (c === "'" || c === qEnd) { i++; break; }
          if (c === '"') { out.push('\\"'); i++; continue; }
          if (c === '\n') { out.push('\\n'); i++; continue; }
          if (c === '\r') { i++; continue; }
          out.push(c); i++;
        }
        out.push('"'); continue;
      }
      if (ch === ',') {
        let j = i + 1;
        while (j < len) {
          if (/\s/.test(s[j])) { j++; continue; }
          if (s[j] === '/' && s[j + 1] === '/') { while (j < len && s[j] !== '\n') j++; continue; }
          if (s[j] === '/' && s[j + 1] === '*') { const e = s.indexOf('*/', j + 2); j = e === -1 ? len : e + 2; continue; }
          break;
        }
        if (s[j] === '}' || s[j] === ']') { i++; continue; }
        out.push(','); i++; continue;
      }
      if (isIdentStart(ch)) {
        let j = i + 1;
        while (j < len && isIdentPart(s[j])) j++;
        const word = s.slice(i, j);
        let k = j;
        while (k < len && /\s/.test(s[k])) k++;
        if (s[k] === ':') out.push('"', word, '"');
        else if (word === 'True') out.push('true');
        else if (word === 'False') out.push('false');
        else if (word === 'None' || word === 'undefined') out.push('null');
        else out.push(word);
        i = j; continue;
      }
      out.push(ch); i++;
    }
    return out.join('');
  }

  function jsonToYaml(val, indent) {
    indent = indent || 0;
    const pad = '  '.repeat(indent);
    if (val === null) return 'null';
    if (typeof val === 'boolean' || typeof val === 'number') return String(val);
    if (typeof val === 'string') {
      if (val === '' || /[:#\n\r"{}[\],&*?|<>=!%@`]|^\s|\s$/.test(val) || /^(true|false|null|yes|no|on|off|\d+(?:\.\d+)?)$/i.test(val)) {
        return JSON.stringify(val);
      }
      return val;
    }
    if (Array.isArray(val)) {
      if (!val.length) return '[]';
      return val.map(function (item) {
        if (item && typeof item === 'object' && (!Array.isArray(item) || item.length)) {
          const inner = jsonToYaml(item, indent + 1);
          const lines = inner.split('\n');
          return pad + '- ' + lines[0].trimStart() + (lines.length > 1 ? '\n' + lines.slice(1).join('\n') : '');
        }
        return pad + '- ' + jsonToYaml(item, indent + 1);
      }).join('\n');
    }
    const keys = Object.keys(val);
    if (!keys.length) return '{}';
    return keys.map(function (k) {
      const v = val[k];
      const safeKey = /^[A-Za-z0-9_.-]+$/.test(k) ? k : JSON.stringify(k);
      if (v && typeof v === 'object' && ((Array.isArray(v) && v.length) || (!Array.isArray(v) && Object.keys(v).length))) {
        return pad + safeKey + ':\n' + jsonToYaml(v, indent + 1);
      }
      return pad + safeKey + ': ' + jsonToYaml(v, indent + 1);
    }).join('\n');
  }

  function jsonToCsv(val) {
    const arr = Array.isArray(val) ? val : (val && typeof val === 'object' ? [val] : null);
    if (!arr || !arr.length) return '// Provide a JSON array of objects (or a JSON object) to export CSV.';
    const headers = [];
    const seen = new Set();
    arr.slice(0, 5000).forEach(function (row) {
      if (row && typeof row === 'object' && !Array.isArray(row)) {
        Object.keys(row).forEach(function (k) { if (!seen.has(k)) { seen.add(k); headers.push(k); } });
      }
    });
    if (!headers.length) {
      return 'value\n' + arr.slice(0, 5000).map(function (v) { return JSON.stringify(v === undefined ? '' : String(v)); }).join('\n');
    }
    const escCsv = function (v) {
      const s = v === null || v === undefined ? '' : (typeof v === 'object' ? JSON.stringify(v) : String(v));
      return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    };
    const lines = [headers.map(escCsv).join(',')];
    arr.slice(0, 5000).forEach(function (row) {
      lines.push(headers.map(function (h) { return row && typeof row === 'object' ? escCsv(row[h]) : ''; }).join(','));
    });
    return lines.join('\n');
  }

  function updateLineGutter() {
    if (!lineGutter) return;
    if (!lineNumsChk || !lineNumsChk.checked || !lastFormattedText) {
      lineGutter.style.display = 'none';
      lineGutter.textContent = '';
      return;
    }
    const count = lastFormattedText.split('\n').length;
    const maxShow = Math.min(count, 20000);
    const nums = new Array(maxShow);
    for (let i = 0; i < maxShow; i++) nums[i] = String(i + 1);
    if (count > maxShow) nums.push('...');
    lineGutter.textContent = nums.join('\n');
    lineGutter.style.display = 'block';
  }

  function renderActiveOutput(parsed, minifyMode) {
    const q = pathInput ? pathInput.value.trim() : '';
    let targetVal = parsed;
    if (q) {
      const res = queryJsonPath(parsed, q);
      targetVal = res.value;
    }
    if (targetVal === undefined) {
      lastFormattedText = '';
      lastTsText = '';
      lastYamlText = '';
      lastCsvText = '';
      codeOut.innerHTML = '<span class="json-null">// Path "' + esc(q) + '" returned undefined (no match)</span>';
      if (treeOut) treeOut.innerHTML = '';
      if (tsOut) tsOut.textContent = '';
      if (yamlOut) yamlOut.textContent = '';
      if (csvOut) csvOut.textContent = '';
      return;
    }
    const indentVal = minifyMode ? 0 : (indentSel.value === 'tab' ? '\t' : parseInt(indentSel.value, 10));
    const formatted = JSON.stringify(targetVal, null, indentVal);
    lastFormattedText = formatted;
    codeOut.innerHTML = formatted.length <= MAX_HIGHLIGHT ? highlightJson(formatted) : esc(formatted);
    updateLineGutter();
    if (activeView === 'tree' && treeOut) treeOut.innerHTML = buildTree(targetVal, null, 0);
    if (tsOut) {
      lastTsText = jsonToTypeScript(targetVal);
      if (activeView === 'ts') tsOut.textContent = lastTsText;
    }
    if (yamlOut) {
      lastYamlText = jsonToYaml(targetVal, 0);
      if (activeView === 'yaml') yamlOut.textContent = lastYamlText;
    }
    if (csvOut) {
      lastCsvText = jsonToCsv(targetVal);
      if (activeView === 'csv') csvOut.textContent = lastCsvText;
    }
  }

  function setView(view) {
    activeView = view;
    tabCode.classList.toggle('active', view === 'code');
    tabTree.classList.toggle('active', view === 'tree');
    if (tabTs) tabTs.classList.toggle('active', view === 'ts');
    if (tabYaml) tabYaml.classList.toggle('active', view === 'yaml');
    if (tabCsv) tabCsv.classList.toggle('active', view === 'csv');
    if (codeWrap) codeWrap.style.display = view === 'code' ? 'flex' : 'none';
    codeOut.style.display = view === 'code' ? 'block' : 'none';
    treeOut.style.display = view === 'tree' ? 'block' : 'none';
    if (tsOut) tsOut.style.display = view === 'ts' ? 'block' : 'none';
    if (yamlOut) yamlOut.style.display = view === 'yaml' ? 'block' : 'none';
    if (csvOut) csvOut.style.display = view === 'csv' ? 'block' : 'none';
    if (treeActions) treeActions.style.display = view === 'tree' ? 'inline-flex' : 'none';
    if (lastParsedObj !== undefined) {
      const qVal = pathInput && pathInput.value.trim() ? queryJsonPath(lastParsedObj, pathInput.value).value : lastParsedObj;
      if (view === 'tree' && qVal !== undefined) treeOut.innerHTML = buildTree(qVal, null, 0);
      if (view === 'ts' && tsOut && qVal !== undefined) { lastTsText = jsonToTypeScript(qVal); tsOut.textContent = lastTsText; }
      if (view === 'yaml' && yamlOut && qVal !== undefined) { lastYamlText = jsonToYaml(qVal, 0); yamlOut.textContent = lastYamlText; }
      if (view === 'csv' && csvOut && qVal !== undefined) { lastCsvText = jsonToCsv(qVal); csvOut.textContent = lastCsvText; }
    }
  }

  function updateStats(raw, formatted, parsed) {
    if (!statsEl) return;
    const outBytes = new Blob([formatted]).size;
    const lines = formatted ? formatted.split('\n').length : 0;
    const st = countStats(parsed, 1);
    statsEl.innerHTML =
      '<div class="stat-card"><div class="stat-value">' + lines.toLocaleString() + '</div><div class="stat-label">Lines</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + st.keys.toLocaleString() + '</div><div class="stat-label">Object Keys</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + st.maxD + '</div><div class="stat-label">Max Depth</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + outBytes.toLocaleString() + ' B</div><div class="stat-label">Formatted Size</div></div>';
  }

  function runFormat(minifyMode) {
    const raw = input.value.replace(/^\uFEFF/, '').trim();
    if (!raw) {
      codeOut.innerHTML = ''; treeOut.innerHTML = ''; if (tsOut) tsOut.textContent = '';
      lastFormattedText = ''; lastParsedObj = undefined; lastTsText = '';
      if (statsEl) statsEl.innerHTML = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Paste JSON input or drop a .json file to format and validate.');
      return;
    }
    if (TOOLJIVA_UI.checkTextSize && !TOOLJIVA_UI.checkTextSize(raw, MAX_CHARS, statusEl)) return;
    try {
      let parsed = JSON.parse(raw);
      if (sortKeysChk && sortKeysChk.checked) parsed = sortObject(parsed);
      lastParsedObj = parsed;
      renderActiveOutput(parsed, minifyMode);
      updateStats(raw, lastFormattedText || JSON.stringify(parsed, null, 2), parsed);
      TOOLJIVA_UI.setStatus(statusEl, 'success', (minifyMode ? 'Valid JSON minified successfully.' : 'Valid JSON formatted.') + ((lastFormattedText || '').length > MAX_HIGHLIGHT ? ' (Highlighting disabled above 150 KB for speed.)' : ''));
    } catch (err) {
      codeOut.innerHTML = ''; treeOut.innerHTML = ''; if (tsOut) tsOut.textContent = '';
      lastFormattedText = ''; lastParsedObj = undefined; lastTsText = '';
      if (statsEl) statsEl.innerHTML = '<div class="stat-card"><div class="stat-value" style="color:var(--color-error)">Invalid</div><div class="stat-label">JSON Status</div></div>';
      TOOLJIVA_UI.setStatus(statusEl, 'error', formatErrorWithLocation(raw, err));
    }
  }

  document.getElementById('btn-format').addEventListener('click', function () { runFormat(false); });
  document.getElementById('btn-minify-quick').addEventListener('click', function () { runFormat(true); });
  document.getElementById('btn-repair').addEventListener('click', function () {
    const raw = input.value.trim();
    if (!raw) { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Paste JSON to auto-repair trailing commas, comments, single quotes, or unquoted keys.'); return; }
    if (TOOLJIVA_UI.checkTextSize && !TOOLJIVA_UI.checkTextSize(raw, MAX_CHARS, statusEl)) return;
    input.value = repairJson(raw);
    input.dispatchEvent(new Event('input'));
    runFormat(false);
  });
  document.getElementById('btn-sample').addEventListener('click', function () { input.value = SAMPLE; input.dispatchEvent(new Event('input')); runFormat(false); });
  document.getElementById('btn-copy').addEventListener('click', function () {
    const txt = activeView === 'ts' ? lastTsText : activeView === 'yaml' ? lastYamlText : activeView === 'csv' ? lastCsvText : lastFormattedText;
    const label = activeView === 'ts' ? 'TypeScript copied' : activeView === 'yaml' ? 'YAML copied' : activeView === 'csv' ? 'CSV copied' : 'Formatted JSON copied';
    TOOLJIVA_UI.copyText(txt, label);
  });
  document.getElementById('btn-download').addEventListener('click', function () {
    const txt = activeView === 'ts' ? lastTsText : activeView === 'yaml' ? lastYamlText : activeView === 'csv' ? lastCsvText : lastFormattedText;
    const fname = activeView === 'ts' ? 'types.ts' : activeView === 'yaml' ? 'data.yaml' : activeView === 'csv' ? 'data.csv' : 'formatted.json';
    TOOLJIVA_UI.downloadFile(fname, txt, 'text/plain');
  });
  document.getElementById('btn-clear').addEventListener('click', function () {
    input.value = ''; if (pathInput) pathInput.value = '';
    codeOut.innerHTML = ''; treeOut.innerHTML = '';
    if (tsOut) tsOut.textContent = ''; if (yamlOut) yamlOut.textContent = ''; if (csvOut) csvOut.textContent = '';
    lastFormattedText = ''; lastParsedObj = undefined; lastTsText = ''; lastYamlText = ''; lastCsvText = '';
    if (statsEl) statsEl.innerHTML = '';
    TOOLJIVA_UI.setStatus(statusEl, '', '');
    input.dispatchEvent(new Event('input'));
  });
  if (fileInput) {
    fileInput.addEventListener('change', function () {
      const f = fileInput.files && fileInput.files[0];
      if (!f) return;
      if (TOOLJIVA_UI.checkFileSize && !TOOLJIVA_UI.checkFileSize(f, 10, statusEl)) return;
      const reader = new FileReader();
      reader.onerror = function () { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Could not read the selected file.'); };
      reader.onload = function (e) { input.value = e.target.result; input.dispatchEvent(new Event('input')); runFormat(false); };
      reader.readAsText(f);
    });
  }
  if (pathInput) {
    pathInput.addEventListener('input', function () {
      if (lastParsedObj !== undefined) renderActiveOutput(lastParsedObj, false);
    });
  }
  tabCode.addEventListener('click', function () { setView('code'); });
  tabTree.addEventListener('click', function () { setView('tree'); });
  if (tabTs) tabTs.addEventListener('click', function () { setView('ts'); });
  if (tabYaml) tabYaml.addEventListener('click', function () { setView('yaml'); });
  if (tabCsv) tabCsv.addEventListener('click', function () { setView('csv'); });
  document.getElementById('btn-expand-all').addEventListener('click', function () { treeOut.querySelectorAll('details').forEach(function (d) { d.open = true; }); });
  document.getElementById('btn-collapse-all').addEventListener('click', function () { treeOut.querySelectorAll('details').forEach(function (d, i) { if (i > 0) d.open = false; }); });
    indentSel.addEventListener('change', function () { if (input.value.trim()) runFormat(false); });
  if (sortKeysChk) sortKeysChk.addEventListener('change', function () { if (input.value.trim()) runFormat(false); });
  if (lineNumsChk) lineNumsChk.addEventListener('change', updateLineGutter);
  input.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') runFormat(false); });
})();
