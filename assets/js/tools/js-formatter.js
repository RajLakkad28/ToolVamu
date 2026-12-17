(function () {
  const input = document.getElementById('js-input');
  const fileInput = document.getElementById('js-file');
  const output = document.getElementById('js-output');
  const indentSel = document.getElementById('js-indent');
  const stripCommentsChk = document.getElementById('js-strip-comments');
  const iifeChk = document.getElementById('js-iife');
  const statusEl = document.getElementById('tool-status');
  const statsEl = document.getElementById('js-stats');
  const barEl = document.getElementById('js-savings-bar');

  const SAMPLE = 'function greet(name){const url="https://tooljiva.com"; // URL preserved!\nconst re=/[a-z]+/gi;\nfor(let i=0;i<3;i++){if(re.test(name)){return `Hello, ${name} (${url})`;}}return name;}';
  const REGEX_PREV_KEYWORDS = new Set(['return', 'throw', 'case', 'delete', 'typeof', 'void', 'in', 'of', 'instanceof', 'new', 'else', 'do', 'yield', 'await']);

  function scanTemplate(code, start) {
    let i = start + 1;
    const len = code.length;
    while (i < len) {
      const ch = code[i];
      if (ch === '\\') { i += 2; continue; }
      if (ch === '`') { i++; break; }
      if (ch === '$' && code[i + 1] === '{') {
        i += 2;
        let depth = 1;
        while (i < len && depth > 0) {
          const c = code[i];
          if (c === '"' || c === "'") {
            const q = c; i++;
            while (i < len) {
              if (code[i] === '\\') { i += 2; continue; }
              if (code[i] === q) { i++; break; }
              i++;
            }
          } else if (c === '`') {
            i = scanTemplate(code, i);
          } else if (c === '{') { depth++; i++; }
          else if (c === '}') { depth--; i++; }
          else i++;
        }
        continue;
      }
      i++;
    }
    return i;
  }

  // Context-aware JavaScript lexer (handles strings, template literals, regexes, line/block comments)
  function tokenizeJs(code) {
    const tokens = [];
    let i = 0;
    const len = code.length;
    let prevSigType = 'start';
    let prevSigVal = '';

    function canStartRegex() {
      if (prevSigType === 'start') return true;
      if (prevSigType === 'punct') return !/^[)\]]$/.test(prevSigVal) && prevSigVal !== '++' && prevSigVal !== '--';
      if (prevSigType === 'word') return REGEX_PREV_KEYWORDS.has(prevSigVal);
      return false;
    }

    while (i < len) {
      const ch = code[i];
      const next = code[i + 1];

      if (/\s/.test(ch)) {
        let j = i + 1;
        let hasNewline = ch === '\n' || ch === '\r';
        while (j < len && /\s/.test(code[j])) {
          if (code[j] === '\n' || code[j] === '\r') hasNewline = true;
          j++;
        }
        tokens.push({ type: 'ws', text: code.slice(i, j), hasNewline: hasNewline });
        i = j;
      } else if (ch === '/' && next === '/') {
        let j = i + 2;
        while (j < len && code[j] !== '\n') j++;
        tokens.push({ type: 'comment', kind: 'line', text: code.slice(i, j) });
        i = j;
      } else if (ch === '/' && next === '*') {
        const end = code.indexOf('*/', i + 2);
        const stop = end === -1 ? len : end + 2;
        tokens.push({ type: 'comment', kind: 'block', text: code.slice(i, stop) });
        i = stop;
      } else if (ch === '"' || ch === "'") {
        let j = i + 1;
        while (j < len) {
          if (code[j] === '\\') { j += 2; continue; }
          if (code[j] === ch || code[j] === '\n') { j++; break; }
          j++;
        }
        const text = code.slice(i, j);
        tokens.push({ type: 'string', text: text });
        prevSigType = 'string'; prevSigVal = text;
        i = j;
      } else if (ch === '`') {
        const j = scanTemplate(code, i);
        const text = code.slice(i, j);
        tokens.push({ type: 'template', text: text });
        prevSigType = 'string'; prevSigVal = text;
        i = j;
      } else if (ch === '/' && canStartRegex()) {
        let j = i + 1;
        let inClass = false;
        while (j < len) {
          const c = code[j];
          if (c === '\\') { j += 2; continue; }
          if (c === '[') inClass = true;
          else if (c === ']' && inClass) inClass = false;
          else if (c === '/' && !inClass) { j++; break; }
          else if (c === '\n') break;
          j++;
        }
        while (j < len && /[dgimsuvy]/.test(code[j])) j++;
        const text = code.slice(i, j);
        tokens.push({ type: 'regex', text: text });
        prevSigType = 'regex'; prevSigVal = text;
        i = j;
      } else if (/[a-zA-Z0-9_$]/.test(ch)) {
        let j = i + 1;
        while (j < len && /[a-zA-Z0-9_$]/.test(code[j])) j++;
        const text = code.slice(i, j);
        tokens.push({ type: 'word', text: text });
        prevSigType = 'word'; prevSigVal = text;
        i = j;
      } else {
        let text = ch;
        if (code.startsWith('===', i) || code.startsWith('!==', i) || code.startsWith('>>>', i) || code.startsWith('...', i)) text = code.slice(i, i + 3);
        else if (/^(==|!=|<=|>=|&&|\|\||\?\?|\+\+|--|=>|\+=|-=|\*=|\/=|<<|>>)/.test(code.slice(i, i + 2))) text = code.slice(i, i + 2);
        tokens.push({ type: 'punct', text: text });
        prevSigType = 'punct'; prevSigVal = text;
        i += text.length;
      }
    }
    return tokens;
  }

  function checkBalance(tokens) {
    let curly = 0, paren = 0, bracket = 0;
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i].type === 'punct') {
        const t = tokens[i].text;
        if (t === '{') curly++; else if (t === '}') curly--;
        else if (t === '(') paren++; else if (t === ')') paren--;
        else if (t === '[') bracket++; else if (t === ']') bracket--;
      }
    }
    const issues = [];
    if (curly !== 0) issues.push('unbalanced { }');
    if (paren !== 0) issues.push('unbalanced ( )');
    if (bracket !== 0) issues.push('unbalanced [ ]');
    return issues;
  }

  function minifyJs(tokens) {
    const out = [];
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (tok.type === 'comment') {
        if (tok.kind === 'line' && out.length && !out[out.length - 1].endsWith('\n')) out.push('\n');
        continue;
      }
      if (tok.type === 'ws') {
        const prev = out[out.length - 1] || '';
        let k = i + 1;
        while (k < tokens.length && tokens[k].type === 'comment') k++;
        const next = tokens[k];
        if (!prev || !next) continue;
        const lastChar = prev[prev.length - 1];
        const nextChar = next.text[0];
        const prevIdent = /[a-zA-Z0-9_$]/.test(lastChar);
        const nextIdent = /[a-zA-Z0-9_$]/.test(nextChar);
        if (prevIdent && nextIdent) {
          out.push(' ');
        } else if (tok.hasNewline && /[)\]"'`\w$]/.test(lastChar) && !/^[.;,)}\]]/.test(next.text) && lastChar !== ';' && lastChar !== '{' && lastChar !== '\n') {
          // Preserve ASI-safe newline boundaries when statement lacked semicolon
          out.push('\n');
        }
        continue;
      }
      out.push(tok.text);
    }
    return out.join('').trim();
  }

  function formatJs(tokens, indentUnit, doStripComments) {
    const out = [];
    let indent = 0;
    let parenDepth = 0;

    function lastOut() { return out.length ? out[out.length - 1] : ''; }
    function trimTrailingSpaces() {
      while (out.length && (out[out.length - 1] === ' ' || out[out.length - 1] === '\t')) out.pop();
    }

    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (tok.type === 'ws') {
        const prev = lastOut();
        if (prev && !/[ \t\n{(]$/.test(prev)) out.push(' ');
        continue;
      }
      if (tok.type === 'comment') {
        if (doStripComments) continue;
        if (tok.kind === 'line') {
          if (out.length && !lastOut().endsWith('\n') && !lastOut().endsWith(' ')) out.push(' ');
          out.push(tok.text, '\n', indentUnit.repeat(indent));
        } else {
          out.push(tok.text);
        }
        continue;
      }
      if (tok.type === 'punct') {
        if (tok.text === '(') {
          parenDepth++;
          out.push('(');
        } else if (tok.text === ')') {
          parenDepth = Math.max(0, parenDepth - 1);
          trimTrailingSpaces();
          out.push(')');
        } else if (tok.text === '{') {
          trimTrailingSpaces();
          if (out.length && !lastOut().endsWith('\n')) out.push(' ');
          indent++;
          out.push('{\n', indentUnit.repeat(indent));
        } else if (tok.text === '}') {
          trimTrailingSpaces();
          indent = Math.max(0, indent - 1);
          if (out.length && !lastOut().endsWith('\n')) out.push('\n');
          out.push(indentUnit.repeat(indent), '}');
          const nxt = tokens[i + 1];
          const nextNonWs = nxt && nxt.type === 'ws' ? tokens[i + 2] : nxt;
          if (nextNonWs && nextNonWs.text !== ';' && nextNonWs.text !== ',' && nextNonWs.text !== ')' && nextNonWs.text !== 'else') {
            out.push('\n', indentUnit.repeat(indent));
          } else if (nextNonWs && nextNonWs.text === 'else') {
            out.push(' ');
          }
        } else if (tok.text === ';') {
          trimTrailingSpaces();
          if (parenDepth > 0) out.push('; ');
          else out.push(';\n', indentUnit.repeat(indent));
        } else if (tok.text === ',') {
          trimTrailingSpaces();
          out.push(', ');
        } else {
          out.push(tok.text);
        }
      } else {
        out.push(tok.text);
      }
    }
    return out.join('').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  function showStats(raw, out, isMin, tokens) {
    const r = new Blob([raw]).size;
    const o = new Blob([out]).size;
    const lines = out ? out.split('\n').length : 0;
    const fnCount = tokens ? tokens.filter(function (t) { return (t.type === 'word' && t.text === 'function') || (t.type === 'punct' && t.text === '=>'); }).length : 0;
    const saved = Math.max(0, r - o);
    const pct = r > 0 ? ((saved / r) * 100) : 0;
    if (barEl) barEl.style.width = isMin ? Math.min(100, Math.round(pct)) + '%' : '0%';
    statsEl.innerHTML =
      '<div class="stat-card"><div class="stat-value">' + lines.toLocaleString() + '</div><div class="stat-label">Lines · ' + fnCount + ' Functions</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + r.toLocaleString() + ' B</div><div class="stat-label">Input Size</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + o.toLocaleString() + ' B</div><div class="stat-label">Output Size</div></div>' +
      '<div class="stat-card"><div class="stat-value" style="' + (isMin ? 'color:var(--color-success)' : '') + '">' + (isMin ? '-' + pct.toFixed(1) + '%' : 'Formatted') + '</div><div class="stat-label">' + (isMin ? 'Saved (' + saved.toLocaleString() + ' B)' : 'Mode') + '</div></div>';
  }

  function runFormat() {
    if (!input.value.trim()) { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Paste JavaScript code or drop a .js file first.'); return; }
    if (TOOLJIVA_UI.checkTextSize && !TOOLJIVA_UI.checkTextSize(input.value, 2000000, statusEl)) return;
    const unit = indentSel.value === 'tab' ? '\t' : ' '.repeat(parseInt(indentSel.value, 10) || 2);
    const tokens = tokenizeJs(input.value);
    const issues = checkBalance(tokens);
    let out = formatJs(tokens, unit, stripCommentsChk && stripCommentsChk.checked);
    if (iifeChk && iifeChk.checked && out) {
      out = '(function () {\n' + out.split('\n').map(function (l) { return unit + l; }).join('\n') + '\n})();';
    }
    output.textContent = out;
    showStats(input.value, output.textContent, false, tokens);
    if (issues.length) {
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Formatted, but detected possible syntax issue: ' + issues.join(', ') + '.');
    } else {
      TOOLJIVA_UI.setStatus(statusEl, 'success', 'JavaScript formatted cleanly (regexes, templates, comments & loops preserved).');
    }
  }

  function runMinify() {
    if (!input.value.trim()) { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Paste JavaScript code or drop a .js file first.'); return; }
    if (TOOLJIVA_UI.checkTextSize && !TOOLJIVA_UI.checkTextSize(input.value, 2000000, statusEl)) return;
    const tokens = tokenizeJs(input.value);
    const issues = checkBalance(tokens);
    let out = minifyJs(tokens);
    if (iifeChk && iifeChk.checked && out) {
      out = '(function(){' + out + '})();';
    }
    output.textContent = out;
    showStats(input.value, output.textContent, true, tokens);
    if (issues.length) {
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Minified, but detected possible syntax issue: ' + issues.join(', ') + '.');
    } else {
      TOOLJIVA_UI.setStatus(statusEl, 'success', 'JavaScript compacted with ASI & regex-aware lexer.');
    }
  }

  document.getElementById('btn-format').addEventListener('click', runFormat);
  document.getElementById('btn-minify').addEventListener('click', runMinify);
  document.getElementById('btn-sample').addEventListener('click', function () { input.value = SAMPLE; input.dispatchEvent(new Event('input')); runFormat(); });
  document.getElementById('btn-copy').addEventListener('click', function () { TOOLJIVA_UI.copyText(output.textContent, 'JavaScript copied'); });
  document.getElementById('btn-download').addEventListener('click', function () { TOOLJIVA_UI.downloadFile('script.js', output.textContent, 'application/javascript'); });
  document.getElementById('btn-clear').addEventListener('click', function () {
    input.value = ''; output.textContent = ''; statsEl.innerHTML = '';
    if (barEl) barEl.style.width = '0%';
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
