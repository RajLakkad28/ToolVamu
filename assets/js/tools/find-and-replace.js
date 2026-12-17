(function () {
  const input = document.getElementById('fr-input');
  const findEl = document.getElementById('fr-find');
  const repEl = document.getElementById('fr-replace');
  const caseChk = document.getElementById('fr-case');
  const regexChk = document.getElementById('fr-regex');
  const wholeChk = document.getElementById('fr-whole');
  const badgeEl = document.getElementById('fr-match-badge');
  const output = document.getElementById('fr-output');
  const preview = document.getElementById('fr-preview');
  const tabText = document.getElementById('tab-fr-text');
  const tabDiff = document.getElementById('tab-fr-diff');
  const escapeRegexBtn = document.getElementById('btn-escape-regex');
  const statusEl = document.getElementById('tool-status');
  let activeWorker = null;
  let workerTimer = null;
  let workerRunId = 0;
  let countWorker = null;
  let countTimer = null;
  let countRunId = 0;

  function escHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function escapeRegexLiteral(str) {
    return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function isReDoSRisk(pat) {
    return /\((?:[^()\\]|\\.)*[+*|][^()]*\)[+*{]/.test(pat) || /(\.\*|\.\+){2,}/.test(pat);
  }

  function buildRegexSource(find, isRegex, isCase, isWhole) {
    const flags = isCase ? 'g' : 'gi';
    let source = isRegex ? find : escapeRegexLiteral(find);
    if (isWhole) source = '\\b(?:' + source + ')\\b';
    return { source: source, flags: flags };
  }

  function workerAvailable() {
    return typeof Worker === 'function' && typeof Blob === 'function' && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function';
  }

  function countMatches() {
    const text = input.value;
    const find = findEl.value;
    if (countWorker) { try { countWorker.terminate(); } catch (_) {} countWorker = null; }
    clearTimeout(countTimer);
    if (!text || !find) {
      if (badgeEl) badgeEl.textContent = '0 matches';
      return;
    }
    if (regexChk.checked && isReDoSRisk(find) && text.length > 40) {
      if (badgeEl) badgeEl.textContent = 'ReDoS blocked';
      return;
    }
    if (!workerAvailable()) {
      if (badgeEl) badgeEl.textContent = 'Worker unavailable';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Web Workers are unavailable in this environment; regex matching is disabled to prevent main-thread ReDoS.');
      return;
    }

    const runId = ++countRunId;
    const spec = buildRegexSource(find, regexChk.checked, caseChk.checked, Boolean(wholeChk && wholeChk.checked));
    const workerSrc =
      'self.onmessage=function(e){' +
      'var d=e.data;try{' +
      'var re=new RegExp(d.source,d.flags);' +
      'var count=0,m;' +
      'while((m=re.exec(d.text))!==null){' +
      'count++;' +
      'if(m[0].length===0){if(re.lastIndex>=d.text.length)break;re.lastIndex++;}' +
      'if(count>50000)break;' +
      '}' +
      'self.postMessage({ok:true,count:count});' +
      '}catch(err){self.postMessage({ok:false,error:err.message});}' +
      '};';
    const blob = new Blob([workerSrc], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    let w;
    try {
      w = new Worker(url);
    } catch (_) {
      URL.revokeObjectURL(url);
      if (badgeEl) badgeEl.textContent = 'Worker error';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Unable to start match-counting Web Worker.');
      return;
    }
    countWorker = w;
    countTimer = setTimeout(function () {
      if (runId !== countRunId) return;
      try { w.terminate(); } catch (_) {}
      URL.revokeObjectURL(url);
      if (countWorker === w) countWorker = null;
      if (badgeEl) badgeEl.textContent = 'Timed out';
    }, 350);
    w.onmessage = function (ev) {
      if (runId !== countRunId) return;
      clearTimeout(countTimer);
      try { w.terminate(); } catch (_) {}
      URL.revokeObjectURL(url);
      if (countWorker === w) countWorker = null;
      const res = ev.data;
      if (!res || !res.ok) {
        if (badgeEl) badgeEl.textContent = 'Invalid pattern';
        return;
      }
      if (badgeEl) badgeEl.textContent = res.count + (res.count === 1 ? ' match' : ' matches');
    };
    w.onerror = function () {
      if (runId !== countRunId) return;
      clearTimeout(countTimer);
      try { w.terminate(); } catch (_) {}
      URL.revokeObjectURL(url);
      if (countWorker === w) countWorker = null;
      if (badgeEl) badgeEl.textContent = 'Worker error';
    };
    w.postMessage({ source: spec.source, flags: spec.flags, text: text });
  }

  function setTab(mode) {
    if (tabText && tabDiff) {
      tabText.classList.toggle('active', mode === 'text');
      tabText.setAttribute('aria-selected', mode === 'text' ? 'true' : 'false');
      tabDiff.classList.toggle('active', mode === 'diff');
      tabDiff.setAttribute('aria-selected', mode === 'diff' ? 'true' : 'false');
    }
    if (output) output.style.display = mode === 'text' ? '' : 'none';
    if (preview) preview.style.display = mode === 'diff' ? '' : 'none';
  }

  function applyResult(outText, previewHtml, matches) {
    if (preview) {
      if (previewHtml !== null) preview.innerHTML = previewHtml;
      else preview.textContent = outText;
    }
    output.textContent = outText;
    if (badgeEl) badgeEl.textContent = matches + (matches === 1 ? ' match' : ' matches');
    TOOLJIVA_UI.setStatus(statusEl, 'success', 'Replaced ' + matches + ' occurrence' + (matches === 1 ? '.' : 's.'));
  }

  function runWithWorker(text, find, replacement, isRegex, isCase, isWhole) {
    if (activeWorker) { try { activeWorker.terminate(); } catch (_) {} activeWorker = null; }
    clearTimeout(workerTimer);
    const runId = ++workerRunId;
    const spec = buildRegexSource(find, isRegex, isCase, isWhole);
    const workerSrc =
      'self.onmessage=function(e){' +
      'var d=e.data;try{' +
      'var re=new RegExp(d.source,d.flags);' +
      'var singleRe=d.isRegex?new RegExp(d.source,d.flags.replace("g","")):null;' +
      'var matches=0,lastIdx=0,outParts=[],segs=[],m;' +
      'while((m=re.exec(d.text))!==null){' +
      'matches++;' +
      'var repVal=d.isRegex?m[0].replace(singleRe,d.rep):d.rep;' +
      'outParts.push(d.text.slice(lastIdx,m.index),repVal);' +
      'if(d.wantSegs&&m.index<120000){segs.push([d.text.slice(lastIdx,m.index),repVal]);}' +
      'lastIdx=m.index+m[0].length;' +
      'if(m[0].length===0){if(re.lastIndex>=d.text.length)break;re.lastIndex++;}' +
      '}' +
      'outParts.push(d.text.slice(lastIdx));' +
      'self.postMessage({ok:true,outText:outParts.join(""),matches:matches,segs:segs,tail:d.wantSegs&&lastIdx<120000?d.text.slice(lastIdx):null});' +
      '}catch(err){self.postMessage({ok:false,error:err.message});}' +
      '};';
    const blob = new Blob([workerSrc], { type: 'application/javascript' });
    const url = URL.createObjectURL(blob);
    let w;
    try {
      w = new Worker(url);
    } catch (err) {
      URL.revokeObjectURL(url);
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Unable to start Find & Replace Web Worker (' + (err && err.message ? err.message : 'blocked') + '). Execution aborted to protect the main thread.');
      return;
    }
    activeWorker = w;
    workerTimer = setTimeout(function () {
      if (runId !== workerRunId) return;
      try { w.terminate(); } catch (_) {}
      URL.revokeObjectURL(url);
      if (activeWorker === w) activeWorker = null;
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Regex timed out after 350ms (potential catastrophic backtracking / ReDoS).');
    }, 350);
    w.onmessage = function (ev) {
      if (runId !== workerRunId) return;
      clearTimeout(workerTimer);
      try { w.terminate(); } catch (_) {}
      URL.revokeObjectURL(url);
      if (activeWorker === w) activeWorker = null;
      const res = ev.data;
      if (!res || !res.ok) {
        TOOLJIVA_UI.setStatus(statusEl, 'error', 'Invalid pattern: ' + (res && res.error ? res.error : 'Unknown error'));
        return;
      }
      let previewHtml = null;
      if (preview && res.tail !== null) {
        const parts = res.segs.map(function (s) {
          return escHtml(s[0]) + '<mark style="background:rgba(99,91,255,0.18);color:inherit;padding:0 2px;border-radius:3px;">' + escHtml(s[1] || '∅') + '</mark>';
        });
        parts.push(escHtml(res.tail));
        previewHtml = parts.join('');
      }
      applyResult(res.outText, previewHtml, res.matches);
    };
    w.onerror = function () {
      if (runId !== workerRunId) return;
      clearTimeout(workerTimer);
      try { w.terminate(); } catch (_) {}
      URL.revokeObjectURL(url);
      if (activeWorker === w) activeWorker = null;
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Find & Replace Web Worker execution failed. Execution aborted to protect the main thread.');
    };
    w.postMessage({ source: spec.source, flags: spec.flags, text: text, rep: replacement, isRegex: isRegex, wantSegs: Boolean(preview) });
  }

  function run() {
    const text = input.value;
    const find = findEl.value;
    if (!find) {
      output.textContent = text;
      if (preview) preview.innerHTML = escHtml(text);
      if (badgeEl) badgeEl.textContent = '0 matches';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Enter text or a pattern to find.');
      return;
    }
    if (TOOLJIVA_UI.checkTextSize && !TOOLJIVA_UI.checkTextSize(text, 2000000, statusEl)) return;
    const isRegex = regexChk.checked;
    const isCase = caseChk.checked;
    const isWhole = Boolean(wholeChk && wholeChk.checked);
    const replacement = repEl.value;
    if (isRegex && isReDoSRisk(find) && text.length > 40) {
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Blocked nested quantifier or quantified alternation regex pattern (ReDoS risk) to prevent browser hang.');
      return;
    }
    if (!workerAvailable()) {
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Web Workers are unavailable in this environment; execution is disabled to prevent main-thread ReDoS.');
      return;
    }
    runWithWorker(text, find, replacement, isRegex, isCase, isWhole);
  }

  if (escapeRegexBtn) {
    escapeRegexBtn.addEventListener('click', function () {
      if (!findEl.value) { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Enter text in the Find field to escape.'); return; }
      findEl.value = escapeRegexLiteral(findEl.value);
      countMatches();
      TOOLJIVA_UI.setStatus(statusEl, 'success', 'Escaped special regex characters in Find pattern.');
    });
  }

  document.querySelectorAll('[data-fr-preset]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      findEl.value = btn.getAttribute('data-fr-preset') || '';
      repEl.value = btn.getAttribute('data-fr-rep') || '';
      regexChk.checked = true;
      countMatches();
      if (input.value) run();
    });
  });

  if (tabText) tabText.addEventListener('click', function () { setTab('text'); });
  if (tabDiff) tabDiff.addEventListener('click', function () { setTab('diff'); });
  [input, findEl].forEach(function (el) { el.addEventListener('input', countMatches); });
  [caseChk, regexChk, wholeChk].forEach(function (c) {
    if (c) c.addEventListener('change', function () {
      countMatches();
      if (input.value && findEl.value) run();
    });
  });
  document.getElementById('btn-replace').addEventListener('click', run);
  document.getElementById('btn-sample').addEventListener('click', function () {
    input.value = 'Welcome to ExampleCorp. Contact ExampleCorp support at help@examplecorp.com.';
    findEl.value = 'ExampleCorp';
    repEl.value = 'ToolJiva';
    input.dispatchEvent(new Event('input'));
    run();
  });
  document.getElementById('btn-copy').addEventListener('click', function () { TOOLJIVA_UI.copyText(output.textContent, 'Result copied'); });
  document.getElementById('btn-download').addEventListener('click', function () { TOOLJIVA_UI.downloadFile('replaced.txt', output.textContent); });
  document.getElementById('btn-clear').addEventListener('click', function () {
    input.value = ''; output.textContent = '';
    if (preview) preview.innerHTML = '';
    if (badgeEl) badgeEl.textContent = '0 matches';
    TOOLJIVA_UI.setStatus(statusEl, '', '');
    input.dispatchEvent(new Event('input'));
  });
  input.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') run(); });
})();
