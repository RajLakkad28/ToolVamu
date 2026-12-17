(function () {
  const patternInput = document.getElementById('regex-pattern');
  const flagsInput = document.getElementById('regex-flags');
  const textInput = document.getElementById('regex-text');
  const previewEl = document.getElementById('regex-preview');
  const replaceInput = document.getElementById('regex-replace');
  const replacedOut = document.getElementById('regex-replaced-out');
  const subWrap = document.getElementById('regex-sub-wrap');
  const tabHl = document.getElementById('tab-hl');
  const tabSub = document.getElementById('tab-sub');
  const tabExplain = document.getElementById('tab-explain');
  const tabCode = document.getElementById('tab-code');
  const explainOut = document.getElementById('regex-explain-out');
  const codeOut = document.getElementById('regex-code-out');
  const matchesEl = document.getElementById('regex-matches');
  const statusEl = document.getElementById('tool-status');
  const copyMatchesBtn = document.getElementById('btn-copy-matches');
  const exportJsonBtn = document.getElementById('btn-export-matches');

  const MAX_HIGHLIGHT_CHARS = 50000;
  const MAX_TEST_CHARS = 250000;
  let lastMatches = [];
  let lastMatchRecords = [];
  let activeTab = 'hl';

  function esc(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function isReDoSRisk(pat) {
    if (/\((?:[^()\\]|\\.)*[+*][^()]*\)[+*{]/.test(pat)) return true;
    if (/\((?:[^()\\]|\\.)*\|(?:[^()\\]|\\.)*\)[+*{]/.test(pat)) return true;
    if (/(\.\*|\.\+){2,}/.test(pat)) return true;
    return false;
  }

  function normalizeFlags(raw) {
    const clean = (raw || '').replace(/[^dgimsuvy]/g, '');
    return Array.from(new Set(clean.split(''))).join('');
  }

  function syncFlagBoxes() {
    const f = flagsInput.value || '';
    document.querySelectorAll('[data-flag]').forEach(function (cb) {
      cb.checked = f.includes(cb.getAttribute('data-flag'));
    });
  }

  function explainPattern(pat) {
    if (!pat) return '<span style="color:var(--color-text-muted);">Enter a pattern to see a token-by-token explanation.</span>';
    const items = [];
    let i = 0;
    const escapes = {
      d: 'Any digit (0–9)', D: 'Any non-digit', w: 'Word character (a–z, A–Z, 0–9, _)',
      W: 'Non-word character', s: 'Whitespace (space, tab, newline)', S: 'Non-whitespace',
      b: 'Word boundary', B: 'Non-word boundary', n: 'Newline', t: 'Tab', r: 'Carriage return'
    };
    while (i < pat.length && items.length < 60) {
      const ch = pat[i];
      if (ch === '\\' && i + 1 < pat.length) {
        const nxt = pat[i + 1];
        items.push(['\\' + nxt, escapes[nxt] || ('Escaped literal "' + nxt + '"')]);
        i += 2;
      } else if (ch === '[') {
        let j = i + 1;
        while (j < pat.length) {
          if (pat[j] === '\\') { j += 2; continue; }
          if (pat[j] === ']') { j++; break; }
          j++;
        }
        const cls = pat.slice(i, j);
        items.push([cls, cls.startsWith('[^') ? 'Negated character class (any char NOT in set)' : 'Character class (match any char in set)']);
        i = j;
      } else if (ch === '(') {
        if (pat.startsWith('(?:', i)) { items.push(['(?:…)', 'Non-capturing group']); i += 3; }
        else if (pat.startsWith('(?=', i)) { items.push(['(?=…)', 'Positive lookahead assertion']); i += 3; }
        else if (pat.startsWith('(?!', i)) { items.push(['(?!…)', 'Negative lookahead assertion']); i += 3; }
        else if (pat.startsWith('(?<=', i)) { items.push(['(?<=…)', 'Positive lookbehind assertion']); i += 4; }
        else if (pat.startsWith('(?<!', i)) { items.push(['(?<!…)', 'Negative lookbehind assertion']); i += 4; }
        else if (pat.startsWith('(?<', i)) {
          const endName = pat.indexOf('>', i + 3);
          if (endName > 0) {
            const gName = pat.slice(i + 3, endName);
            items.push(['(?<' + gName + '>…)', 'Named capturing group "' + gName + '"']);
            i = endName + 1;
            continue;
          }
          items.push(['(', 'Capturing group start']); i++;
        } else { items.push(['(', 'Capturing group start']); i++; }
      } else if (ch === ')') { items.push([')', 'Group end']); i++; }
      else if (ch === '^') { items.push(['^', 'Start of string (or line with m flag)']); i++; }
      else if (ch === '$') { items.push(['$', 'End of string (or line with m flag)']); i++; }
      else if (ch === '.') { items.push(['.', 'Any single character (except newline without s flag)']); i++; }
      else if (ch === '+') { items.push(['+', 'Quantifier: 1 or more times']); i++; }
      else if (ch === '*') { items.push(['*', 'Quantifier: 0 or more times']); i++; }
      else if (ch === '?') { items.push(['?', 'Quantifier: 0 or 1 time (or lazy modifier)']); i++; }
      else if (ch === '|') { items.push(['|', 'Alternation (OR)']); i++; }
      else if (ch === '{') {
        const endB = pat.indexOf('}', i + 1);
        if (endB > i && /^\{\d+(?:,\d*)?\}$/.test(pat.slice(i, endB + 1))) {
          const q = pat.slice(i, endB + 1);
          items.push([q, 'Quantifier: exact or bounded repetition ' + q]);
          i = endB + 1;
        } else { items.push([ch, 'Literal character "{"']); i++; }
      } else {
        let j = i + 1;
        while (j < pat.length && !/[\\^$.*+?()[\]{}|]/.test(pat[j])) j++;
        items.push([pat.slice(i, j), 'Literal sequence "' + pat.slice(i, j) + '"']);
        i = j;
      }
    }
    return '<div style="display:flex;flex-direction:column;gap:6px;">' + items.map(function (it) {
      return '<div style="display:flex;gap:10px;align-items:baseline;font-size:0.84rem;border-bottom:1px solid var(--color-border);padding-bottom:4px;">' +
        '<code class="font-mono" style="min-width:92px;color:var(--color-primary);font-weight:600;">' + esc(it[0]) + '</code>' +
        '<span style="color:var(--color-text-secondary);">' + esc(it[1]) + '</span></div>';
    }).join('') + '</div>';
  }

  function buildCodeSnippets(pat, flags) {
    if (!pat) return '// Enter a pattern to generate JavaScript, Python, PHP, and Go snippets.';
    const jsEsc = pat.replace(/\//g, '\\/');
    const pyFlags = [];
    if (flags.includes('i')) pyFlags.push('re.IGNORECASE');
    if (flags.includes('m')) pyFlags.push('re.MULTILINE');
    if (flags.includes('s')) pyFlags.push('re.DOTALL');
    const pyFlagStr = pyFlags.length ? ', ' + pyFlags.join(' | ') : '';

    const phpFlags = (flags.includes('i') ? 'i' : '') + (flags.includes('m') ? 'm' : '') + (flags.includes('s') ? 's' : '') + (flags.includes('u') ? 'u' : '');
    const phpDelimEsc = pat.replace(/~/g, '\\~');
    const phpFn = flags.includes('g') ? 'preg_match_all' : 'preg_match';

    const goFlags = (flags.includes('i') ? 'i' : '') + (flags.includes('m') ? 'm' : '') + (flags.includes('s') ? 's' : '');
    const goPrefix = goFlags ? '(?' + goFlags + ')' : '';
    const goPattern = goPrefix + pat;
    const goLit = goPattern.indexOf('`') === -1 ? '`' + goPattern + '`' : JSON.stringify(goPattern);

    return (
      '// JavaScript\n' +
      'const regex = /' + jsEsc + '/' + flags + ';\n' +
      'const matches = text.match(regex) || [];\n\n' +
      '# Python\n' +
      'import re\n' +
      'pattern = re.compile(r' + JSON.stringify(pat) + pyFlagStr + ')\n' +
      'matches = pattern.findall(text)\n\n' +
      '// PHP\n' +
      '$pattern = ' + JSON.stringify('~' + phpDelimEsc + '~' + phpFlags) + ';\n' +
      phpFn + '($pattern, $text, $matches);\n\n' +
      '// Go\n' +
      're := regexp.MustCompile(' + goLit + ')\n' +
      'matches := re.FindAllString(text, -1)'
    );
  }

  function setTab(mode) {
    activeTab = mode;
    if (tabHl) tabHl.classList.toggle('active', mode === 'hl');
    if (tabSub) tabSub.classList.toggle('active', mode === 'sub');
    if (tabExplain) tabExplain.classList.toggle('active', mode === 'explain');
    if (tabCode) tabCode.classList.toggle('active', mode === 'code');
    if (previewEl) previewEl.style.display = mode === 'hl' ? 'block' : 'none';
    if (subWrap) subWrap.style.display = mode === 'sub' ? 'flex' : 'none';
    if (explainOut) explainOut.style.display = mode === 'explain' ? 'block' : 'none';
    if (codeOut) codeOut.style.display = mode === 'code' ? 'block' : 'none';
    runTest();
  }

  let activeWorker = null;
  let workerTimer = null;
  let workerRunId = 0;

  function renderMatchResults(found, replacedText, text, doHighlight, earlyMsg) {
    lastMatches = found.map(function (m) { return m.match; });
    lastMatchRecords = found.map(function (m) {
      return { match: m.match, index: m.index, groups: m.groups, namedGroups: m.namedGroups || null };
    });

    if (replacedOut) replacedOut.textContent = replacedText;

    if (doHighlight) {
      const hlParts = [];
      let lastIndex = 0;
      for (let i = 0; i < found.length; i++) {
        const m = found[i];
        if (m.index >= lastIndex) {
          hlParts.push(esc(text.slice(lastIndex, m.index)), '<mark style="background:rgba(99,91,255,0.22);color:inherit;border-radius:3px;padding:0 2px;">', esc(m.match), '</mark>');
          lastIndex = m.index + m.match.length;
        }
      }
      hlParts.push(esc(text.slice(lastIndex)));
      previewEl.innerHTML = hlParts.join('') || '<span style="color:var(--color-text-muted)">(empty text)</span>';
    } else {
      previewEl.textContent = '(Inline highlighting skipped above 50,000 chars for smooth UI — see extracted matches below.)';
    }

    if (found.length) {
      matchesEl.innerHTML = found.slice(0, 50).map(function (m, i) {
        const numbered = (m.groups || []).map(function (g, gi) { return 'Group ' + (gi + 1) + ': ' + esc(g === undefined ? 'undefined' : g); });
        const named = m.namedGroups ? Object.keys(m.namedGroups).map(function (k) { return '[' + esc(k) + ']: ' + esc(m.namedGroups[k] === undefined ? 'undefined' : m.namedGroups[k]); }) : [];
        const groupInfo = numbered.concat(named).join(' · ');
        return '<div style="padding:8px 12px;border-bottom:1px solid var(--color-border);font-family:var(--font-mono);font-size:0.84rem;">' +
          '<strong>#' + (i + 1) + '</strong> index ' + m.index + ': <code>' + esc(m.match.slice(0, 200)) + '</code>' +
          (groupInfo ? '<div style="color:var(--color-text-secondary);font-size:0.78rem;margin-top:2px;">' + groupInfo.slice(0, 240) + '</div>' : '') +
          '</div>';
      }).join('');
      TOOLJIVA_UI.setStatus(statusEl, earlyMsg ? 'error' : 'success', earlyMsg || ('Found ' + found.length + (found.length >= 300 ? '+ matches (capped at 300).' : ' match' + (found.length === 1 ? '.' : 'es.'))));
    } else {
      matchesEl.innerHTML = '<div style="padding:12px;color:var(--color-text-secondary);font-size:0.88rem;">No matches found.</div>';
      TOOLJIVA_UI.setStatus(statusEl, earlyMsg ? 'error' : 'success', earlyMsg || 'Pattern is valid — 0 matches found.');
    }
  }

  function runWithWorker(pat, rawFlags, text, rep, doHighlight) {
    if (activeWorker) { try { activeWorker.terminate(); } catch (_) {} activeWorker = null; }
    clearTimeout(workerTimer);
    const runId = ++workerRunId;
    const workerSrc =
      'self.onmessage=function(e){' +
      'var d=e.data;try{' +
      'var re=new RegExp(d.pat,d.flags);' +
      'var isG=d.flags.indexOf("g")!==-1||d.flags.indexOf("y")!==-1;' +
      'var found=[];' +
      'if(isG){var m,s=0;while((m=re.exec(d.text))!==null&&s<300){s++;found.push({match:m[0],index:m.index,groups:m.slice(1),namedGroups:m.groups||null});if(m[0].length===0){if(re.lastIndex>=d.text.length)break;re.lastIndex++;}}}' +
      'else{var m1=re.exec(d.text);if(m1)found.push({match:m1[0],index:m1.index,groups:m1.slice(1),namedGroups:m1.groups||null});}' +
      'var repOut=d.hasRep?d.text.replace(new RegExp(d.pat,d.flags),d.rep):"";' +
      'self.postMessage({ok:true,found:found,replacedText:repOut});' +
      '}catch(err){self.postMessage({ok:false,error:err.message});}' +
      '};';
    const blob = new Blob([workerSrc], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    let w;
    try {
      w = new Worker(url);
    } catch (err) {
      URL.revokeObjectURL(url);
      previewEl.textContent = text.slice(0, MAX_HIGHLIGHT_CHARS);
      if (replacedOut) replacedOut.textContent = '';
      matchesEl.innerHTML = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Unable to start regex Web Worker (' + (err && err.message ? err.message : 'blocked') + '). Execution aborted to protect the main thread.');
      return;
    }
    activeWorker = w;
    workerTimer = setTimeout(function () {
      if (runId !== workerRunId) return;
      try { w.terminate(); } catch (_) {}
      URL.revokeObjectURL(url);
      if (activeWorker === w) activeWorker = null;
      previewEl.textContent = text.slice(0, MAX_HIGHLIGHT_CHARS);
      if (replacedOut) replacedOut.textContent = '';
      matchesEl.innerHTML = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Pattern timed out after 350ms (potential catastrophic backtracking / ReDoS). Simplify quantifiers.');
    }, 350);
    w.onmessage = function (ev) {
      if (runId !== workerRunId) return;
      clearTimeout(workerTimer);
      try { w.terminate(); } catch (_) {}
      URL.revokeObjectURL(url);
      if (activeWorker === w) activeWorker = null;
      const res = ev.data;
      if (!res || !res.ok) {
        previewEl.textContent = text.slice(0, MAX_HIGHLIGHT_CHARS);
        if (replacedOut) replacedOut.textContent = '';
        matchesEl.innerHTML = '';
        TOOLJIVA_UI.setStatus(statusEl, 'error', 'Invalid RegExp: ' + (res && res.error ? res.error : 'Unknown error'));
        return;
      }
      renderMatchResults(res.found, res.replacedText, text, doHighlight, '');
    };
    w.onerror = function () {
      if (runId !== workerRunId) return;
      clearTimeout(workerTimer);
      try { w.terminate(); } catch (_) {}
      URL.revokeObjectURL(url);
      if (activeWorker === w) activeWorker = null;
      previewEl.textContent = text.slice(0, MAX_HIGHLIGHT_CHARS);
      if (replacedOut) replacedOut.textContent = '';
      matchesEl.innerHTML = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Regex Web Worker execution failed. Execution aborted to protect the main thread.');
    };
    w.postMessage({ pat: pat, flags: rawFlags, text: text, rep: rep, hasRep: Boolean(replacedOut) });
  }

  function runTest() {
    const pat = patternInput.value;
    const rawFlags = normalizeFlags(flagsInput.value);
    const text = textInput.value;
    lastMatches = [];
    lastMatchRecords = [];
    if (explainOut) explainOut.innerHTML = explainPattern(pat);
    if (codeOut) codeOut.textContent = buildCodeSnippets(pat, rawFlags);

    if (!pat) {
      previewEl.textContent = text.slice(0, MAX_HIGHLIGHT_CHARS);
      if (replacedOut) replacedOut.textContent = text;
      matchesEl.innerHTML = '';
      TOOLJIVA_UI.setStatus(statusEl, '', '');
      return;
    }

    if (text.length > MAX_TEST_CHARS) {
      previewEl.textContent = '';
      if (replacedOut) replacedOut.textContent = '';
      matchesEl.innerHTML = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Test string exceeds ' + MAX_TEST_CHARS.toLocaleString() + ' chars. Trim sample size to prevent browser hang.');
      return;
    }

    if (isReDoSRisk(pat) && text.length > 40) {
      previewEl.textContent = text.slice(0, MAX_HIGHLIGHT_CHARS);
      matchesEl.innerHTML = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Blocked nested quantifier or quantified alternation pattern (ReDoS risk) on long text.');
      return;
    }

    const doHighlight = text.length <= MAX_HIGHLIGHT_CHARS;
    const rep = replaceInput ? replaceInput.value : '';
    if (typeof Worker !== 'function' || typeof Blob !== 'function' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
      previewEl.textContent = text.slice(0, MAX_HIGHLIGHT_CHARS);
      if (replacedOut) replacedOut.textContent = '';
      matchesEl.innerHTML = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Web Workers are unavailable in this environment; regex execution is disabled to prevent main-thread ReDoS.');
      return;
    }
    runWithWorker(pat, rawFlags, text, rep, doHighlight);
  }

  const debouncedTest = TOOLJIVA_UI.debounce ? TOOLJIVA_UI.debounce(runTest, 140) : runTest;

  document.querySelectorAll('[data-flag]').forEach(function (cb) {
    cb.addEventListener('change', function () {
      const fl = cb.getAttribute('data-flag');
      let cur = normalizeFlags(flagsInput.value);
      if (cb.checked && !cur.includes(fl)) cur += fl;
      else if (!cb.checked) cur = cur.replace(new RegExp(fl, 'g'), '');
      flagsInput.value = cur;
      runTest();
    });
  });

  document.querySelectorAll('[data-preset]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      patternInput.value = btn.getAttribute('data-preset');
      if (btn.getAttribute('data-sample-text')) textInput.value = btn.getAttribute('data-sample-text');
      runTest();
    });
  });

  document.querySelectorAll('[data-token]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const tok = btn.getAttribute('data-token');
      const s = patternInput.selectionStart || patternInput.value.length;
      const e = patternInput.selectionEnd || patternInput.value.length;
      patternInput.value = patternInput.value.slice(0, s) + tok + patternInput.value.slice(e);
      patternInput.focus();
      runTest();
    });
  });

  if (tabHl) tabHl.addEventListener('click', function () { setTab('hl'); });
  if (tabSub) tabSub.addEventListener('click', function () { setTab('sub'); });
  if (tabExplain) tabExplain.addEventListener('click', function () { setTab('explain'); });
  if (tabCode) tabCode.addEventListener('click', function () { setTab('code'); });
  if (replaceInput) replaceInput.addEventListener('input', debouncedTest);

  if (copyMatchesBtn) {
    copyMatchesBtn.addEventListener('click', function () {
      TOOLJIVA_UI.copyText(lastMatches.join('\n'), 'Copied ' + lastMatches.length + ' matches');
    });
  }
  if (exportJsonBtn) {
    exportJsonBtn.addEventListener('click', function () {
      if (!lastMatchRecords.length) { TOOLJIVA_UI.setStatus(statusEl, 'error', 'No matches to export yet.'); return; }
      TOOLJIVA_UI.downloadFile('regex-matches.json', JSON.stringify(lastMatchRecords, null, 2), 'application/json');
    });
  }

  patternInput.addEventListener('input', debouncedTest);
  flagsInput.addEventListener('input', function () { syncFlagBoxes(); debouncedTest(); });
  textInput.addEventListener('input', function () {
    if (textInput.value.length > 5000) debouncedTest();
    else runTest();
  });
  document.getElementById('btn-sample').addEventListener('click', function () {
    patternInput.value = '([a-zA-Z0-9._-]+)@([a-zA-Z0-9.-]+\\.[a-zA-Z]{2,})';
    flagsInput.value = 'g';
    textInput.value = 'Contact support@tooljiva.com or hello@example.org for API feedback.';
    if (replaceInput) replaceInput.value = '$1 [at] $2';
    syncFlagBoxes();
    runTest();
  });
  document.getElementById('btn-clear').addEventListener('click', function () {
    patternInput.value = ''; textInput.value = ''; if (replaceInput) replaceInput.value = ''; runTest();
  });
  syncFlagBoxes();
  runTest();
})();
