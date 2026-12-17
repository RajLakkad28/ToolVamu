(function () {
  const input = document.getElementById('css-input');
  const fileInput = document.getElementById('css-file');
  const output = document.getElementById('css-output');
  const indentSel = document.getElementById('css-indent');
  const shortHexChk = document.getElementById('css-short-hex');
  const stripCommentsChk = document.getElementById('css-strip-comments');
  const statusEl = document.getElementById('tool-status');
  const statsEl = document.getElementById('css-stats');
  const barEl = document.getElementById('css-savings-bar');
  const paletteWrap = document.getElementById('css-palette-wrap');
  const paletteEl = document.getElementById('css-palette');

  const MAX_CHARS = 2000000;
  const SAMPLE = '/* ToolJiva Card Component */\n@media (min-width: 768px) {\n.card{display:flex;flex-direction:column;width:calc(100% - min(32px, 4vw));padding:24px;border:1px solid #e5e7eb;border-radius:10px;background:#ffffff url("https://tooljiva.com/bg.svg");}\n.card::before{content:"a;b:c";}\n.card:hover{border-color:#635bff;box-shadow:0 8px 24px rgba(15,23,42,0.08)}\n}';

  // Single-pass CSS Lexer preserving strings, url(...), and nested calc()/clamp() expressions
  function tokenizeCss(src) {
    const tokens = [];
    let i = 0;
    const len = src.length;
    while (i < len) {
      const ch = src[i];
      if (ch === '/' && src[i + 1] === '*') {
        const end = src.indexOf('*/', i + 2);
        const stop = end === -1 ? len : end + 2;
        tokens.push({ type: 'comment', text: src.slice(i, stop) });
        i = stop;
      } else if (ch === '"' || ch === "'") {
        let j = i + 1;
        while (j < len) {
          if (src[j] === '\\') { j += 2; continue; }
          if (src[j] === ch) { j++; break; }
          j++;
        }
        tokens.push({ type: 'string', text: src.slice(i, j) });
        i = j;
      } else if ((ch === 'u' || ch === 'U') && /^url\(/i.test(src.slice(i, i + 4))) {
        let j = i + 4;
        let depth = 1;
        let q = '';
        while (j < len && depth > 0) {
          const c = src[j];
          if (q) {
            if (c === '\\') { j += 2; continue; }
            if (c === q) q = '';
          } else {
            if (c === '"' || c === "'") q = c;
            else if (c === '(') depth++;
            else if (c === ')') depth--;
          }
          j++;
        }
        tokens.push({ type: 'url', text: src.slice(i, j) });
        i = j;
      } else if (/\s/.test(ch)) {
        let j = i + 1;
        while (j < len && /\s/.test(src[j])) j++;
        tokens.push({ type: 'ws', text: ' ' });
        i = j;
      } else if (ch === '{' || ch === '}' || ch === ';' || ch === ':' || ch === ',') {
        tokens.push({ type: 'punct', text: ch });
        i++;
      } else if (ch === '(') {
        // Capture full parenthesized expression (preserves nested calc/var/clamp spaces)
        let j = i + 1;
        let depth = 1;
        let q = '';
        while (j < len && depth > 0) {
          const c = src[j];
          if (q) {
            if (c === '\\') { j += 2; continue; }
            if (c === q) q = '';
          } else {
            if (c === '"' || c === "'") q = c;
            else if (c === '(') depth++;
            else if (c === ')') depth--;
          }
          j++;
        }
        tokens.push({ type: 'paren', text: src.slice(i, j).replace(/\s+/g, ' ') });
        i = j;
      } else {
        let j = i + 1;
        while (j < len && !/[\s{};:,("'/]/.test(src[j])) {
          if (src[j] === '/' && src[j + 1] === '*') break;
          j++;
        }
        tokens.push({ type: 'word', text: src.slice(i, j) });
        i = j;
      }
    }
    return tokens;
  }

  function maybeShortHex(word) {
    return word.replace(/^#([0-9a-fA-F])\1([0-9a-fA-F])\2([0-9a-fA-F])\3$/i, '#$1$2$3');
  }

  function minifyCss(css, doShortHex) {
    const tokens = tokenizeCss(css);
    const out = [];
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (tok.type === 'comment') continue;
      if (tok.type === 'ws') {
        const prev = out[out.length - 1];
        const next = tokens[i + 1];
        if (!prev || !next) continue;
        // Skip whitespace adjacent to delimiters {, }, ;, :, ,
        if (/^[{}();,:]$/.test(prev) || (next.type === 'punct' && /^[{}();,:]$/.test(next.text))) continue;
        // Allow selector descendant spacing and property value separation
        out.push(' ');
        continue;
      }
      if (tok.type === 'punct' && tok.text === ';') {
        // Drop redundant trailing semicolon right before closing brace
        let k = i + 1;
        while (k < tokens.length && (tokens[k].type === 'ws' || tokens[k].type === 'comment')) k++;
        if (tokens[k] && tokens[k].type === 'punct' && tokens[k].text === '}') continue;
        out.push(';');
        continue;
      }
      if (tok.type === 'word' && doShortHex) {
        out.push(maybeShortHex(tok.text));
      } else {
        out.push(tok.text);
      }
    }
    return out.join('').replace(/[ ]+/g, ' ').trim();
  }

  function formatCss(css, indentUnit, doStripComments) {
    const tokens = tokenizeCss(css);
    const out = [];
    let depth = 0;
    let inValue = false;

    function trimTrailingSpace() {
      while (out.length && out[out.length - 1] === ' ') out.pop();
    }

    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (tok.type === 'comment') {
        if (doStripComments) continue;
        trimTrailingSpace();
        if (out.length && !out[out.length - 1].endsWith('\n')) out.push('\n', indentUnit.repeat(depth));
        out.push(tok.text, '\n', indentUnit.repeat(depth));
      } else if (tok.type === 'ws') {
        if (out.length && !/[ \n{]$/.test(out[out.length - 1])) out.push(' ');
      } else if (tok.type === 'punct') {
        if (tok.text === '{') {
          trimTrailingSpace();
          depth++;
          inValue = false;
          out.push(' {\n', indentUnit.repeat(depth));
        } else if (tok.text === '}') {
          trimTrailingSpace();
          depth = Math.max(0, depth - 1);
          inValue = false;
          if (out.length && !out[out.length - 1].endsWith('\n')) out.push('\n');
          out.push(indentUnit.repeat(depth), '}\n', depth === 0 ? '\n' : indentUnit.repeat(depth));
        } else if (tok.text === ';') {
          trimTrailingSpace();
          inValue = false;
          out.push(';\n', indentUnit.repeat(depth));
        } else if (tok.text === ':') {
          // Pseudo-class/element outside declaration OR after comma/start when depth === 0
          const isPseudo = depth === 0 || (tokens[i + 1] && tokens[i + 1].text === ':') || !inValue;
          if (depth > 0 && !inValue) {
            // Check ahead up to { vs ; to distinguish nested rule selector (:hover {) from property (color: red;)
            let k = i + 1;
            let looksLikeDecl = false;
            while (k < tokens.length) {
              if (tokens[k].text === '{') { looksLikeDecl = false; break; }
              if (tokens[k].text === ';' || tokens[k].text === '}') { looksLikeDecl = true; break; }
              k++;
            }
            if (looksLikeDecl) {
              trimTrailingSpace();
              inValue = true;
              out.push(': ');
            } else {
              out.push(':');
            }
          } else {
            out.push(isPseudo ? ':' : ':');
          }
        } else if (tok.text === ',') {
          trimTrailingSpace();
          out.push(inValue ? ', ' : ', ');
        }
      } else {
        out.push(tok.text);
      }
    }
    return out.join('').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  function escHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function renderPalette(css) {
    if (!paletteWrap || !paletteEl) return;
    const matches = css.match(/#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b|(?:rgba?|hsla?)\([^)]+\)/gi) || [];
    const unique = [];
    const seen = new Set();
    matches.forEach(function (c) {
      const norm = c.toLowerCase();
      if (!seen.has(norm) && unique.length < 24) { seen.add(norm); unique.push(c); }
    });
    if (!unique.length) {
      paletteWrap.style.display = 'none';
      paletteEl.innerHTML = '';
      return;
    }
    paletteWrap.style.display = 'block';
    paletteEl.innerHTML = unique.map(function (c) {
      return '<button class="chip-btn" type="button" data-copy-color="' + escHtml(c) + '" style="display:inline-flex;align-items:center;gap:6px;"><span style="width:12px;height:12px;border-radius:3px;border:1px solid rgba(0,0,0,0.2);background:' + escHtml(c) + ';"></span><span class="font-mono">' + escHtml(c) + '</span></button>';
    }).join('');
    paletteEl.querySelectorAll('[data-copy-color]').forEach(function (btn) {
      btn.addEventListener('click', function () { TOOLJIVA_UI.copyText(btn.getAttribute('data-copy-color'), 'Color copied'); });
    });
  }

  function showStats(raw, out, isMin) {
    const r = new Blob([raw]).size;
    const o = new Blob([out]).size;
    const lines = out ? out.split('\n').length : 0;
    const rules = (out.match(/\{/g) || []).length;
    const saved = Math.max(0, r - o);
    const pct = r > 0 ? ((saved / r) * 100) : 0;
    if (barEl) barEl.style.width = isMin ? Math.min(100, Math.round(pct)) + '%' : '0%';
    statsEl.innerHTML =
      '<div class="stat-card"><div class="stat-value">' + lines.toLocaleString() + '</div><div class="stat-label">Lines · ' + rules + ' Blocks</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + r.toLocaleString() + ' B</div><div class="stat-label">Input Size</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + o.toLocaleString() + ' B</div><div class="stat-label">Output Size</div></div>' +
      '<div class="stat-card"><div class="stat-value" style="' + (isMin ? 'color:var(--color-success)' : '') + '">' + (isMin ? '-' + pct.toFixed(1) + '%' : 'Formatted') + '</div><div class="stat-label">' + (isMin ? 'Saved (' + saved.toLocaleString() + ' B)' : 'Mode') + '</div></div>';
    renderPalette(out);
  }

  function runFormat() {
    if (!input.value.trim()) { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Paste CSS rules or drop a .css file first.'); return; }
    if (TOOLJIVA_UI.checkTextSize && !TOOLJIVA_UI.checkTextSize(input.value, MAX_CHARS, statusEl)) return;
    const unit = indentSel.value === 'tab' ? '\t' : ' '.repeat(parseInt(indentSel.value, 10) || 2);
    output.textContent = formatCss(input.value, unit, stripCommentsChk && stripCommentsChk.checked);
    showStats(input.value, output.textContent, false);
    TOOLJIVA_UI.setStatus(statusEl, 'success', 'CSS beautified with lexer precision (strings, URLs, and nested calc() preserved).');
  }

  function runMinify() {
    if (!input.value.trim()) { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Paste CSS rules or drop a .css file first.'); return; }
    if (TOOLJIVA_UI.checkTextSize && !TOOLJIVA_UI.checkTextSize(input.value, MAX_CHARS, statusEl)) return;
    output.textContent = minifyCss(input.value, shortHexChk && shortHexChk.checked);
    showStats(input.value, output.textContent, true);
    TOOLJIVA_UI.setStatus(statusEl, 'success', 'CSS minified safely (calc() operators, URLs, and strings preserved).');
  }

  document.getElementById('btn-format').addEventListener('click', runFormat);
  document.getElementById('btn-minify').addEventListener('click', runMinify);
  document.getElementById('btn-sample').addEventListener('click', function () { input.value = SAMPLE; input.dispatchEvent(new Event('input')); runFormat(); });
  document.getElementById('btn-copy').addEventListener('click', function () { TOOLJIVA_UI.copyText(output.textContent, 'CSS copied'); });
  document.getElementById('btn-download').addEventListener('click', function () { TOOLJIVA_UI.downloadFile('styles.css', output.textContent, 'text/css'); });
  document.getElementById('btn-clear').addEventListener('click', function () {
    input.value = ''; output.textContent = ''; statsEl.innerHTML = '';
    if (barEl) barEl.style.width = '0%';
    if (paletteWrap) paletteWrap.style.display = 'none';
    if (paletteEl) paletteEl.innerHTML = '';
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
      reader.onload = function (e) { input.value = e.target.result; input.dispatchEvent(new Event('input')); runFormat(); };
      reader.readAsText(f);
    });
  }
  indentSel.addEventListener('change', function () { if (input.value.trim()) runFormat(); });
  input.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') runFormat(); });
})();
