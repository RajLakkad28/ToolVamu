(function () {
  const aEl = document.getElementById('diff-a');
  const bEl = document.getElementById('diff-b');
  const wsChk = document.getElementById('diff-ws');
  const caseChk = document.getElementById('diff-case');
  const changesOnlyChk = document.getElementById('diff-changes-only');
  const btnUnified = document.getElementById('diff-view-unified');
  const btnSplit = document.getElementById('diff-view-split');
  const dlBtn = document.getElementById('btn-download');
  const outEl = document.getElementById('diff-output');
  const statsEl = document.getElementById('diff-stats');
  let lastUnified = '';
  let viewMode = 'unified';

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  function norm(s) {
    let x = wsChk && wsChk.checked ? s.trim().replace(/\s+/g, ' ') : s;
    if (caseChk && caseChk.checked) x = x.toLowerCase();
    return x;
  }

  function inlineTokenDiff(lineA, lineB) {
    const aToks = lineA.split(/(\s+|\b)/).filter(Boolean);
    const bToks = lineB.split(/(\s+|\b)/).filter(Boolean);
    const m = aToks.length, n = bToks.length;
    if (m * n > 20000 || !m || !n) return { leftHtml: esc(lineA), rightHtml: esc(lineB) };
    const cols = n + 1;
    const dp = new Int32Array((m + 1) * cols);
    for (let i = m - 1; i >= 0; i--) {
      for (let j = n - 1; j >= 0; j--) {
        dp[i * cols + j] = norm(aToks[i]) === norm(bToks[j])
          ? 1 + dp[(i + 1) * cols + (j + 1)]
          : Math.max(dp[(i + 1) * cols + j], dp[i * cols + (j + 1)]);
      }
    }
    const left = [], right = [];
    let i = 0, j = 0;
    while (i < m && j < n) {
      if (norm(aToks[i]) === norm(bToks[j])) {
        left.push(esc(aToks[i])); right.push(esc(bToks[j])); i++; j++;
      } else if (dp[(i + 1) * cols + j] >= dp[i * cols + (j + 1)]) {
        left.push('<del style="background:rgba(220,38,38,0.22);text-decoration:none;border-radius:2px;padding:0 1px;">', esc(aToks[i]), '</del>'); i++;
      } else {
        right.push('<ins style="background:rgba(22,163,74,0.22);text-decoration:none;border-radius:2px;padding:0 1px;">', esc(bToks[j]), '</ins>'); j++;
      }
    }
    while (i < m) left.push('<del style="background:rgba(220,38,38,0.22);text-decoration:none;border-radius:2px;padding:0 1px;">', esc(aToks[i++]), '</del>');
    while (j < n) right.push('<ins style="background:rgba(22,163,74,0.22);text-decoration:none;border-radius:2px;padding:0 1px;">', esc(bToks[j++]), '</ins>');
    return { leftHtml: left.join(''), rightHtml: right.join('') };
  }

  function computeLineDiff(aLines, bLines) {
    const aNorm = aLines.map(norm);
    const bNorm = bLines.map(norm);
    let p = 0;
    const minLen = Math.min(aLines.length, bLines.length);
    while (p < minLen && aNorm[p] === bNorm[p]) p++;
    let s = 0;
    while (p + s < minLen && aNorm[aLines.length - 1 - s] === bNorm[bLines.length - 1 - s]) s++;

    const ops = [];
    for (let i = 0; i < p; i++) ops.push({ type: 'eq', aIdx: i, bIdx: i, text: aLines[i] });

    const midA = aLines.length - p - s;
    const midB = bLines.length - p - s;
    if (midA > 0 || midB > 0) {
      if (midA * midB <= 2500000) {
        const cols = midB + 1;
        const dp = new Int32Array((midA + 1) * cols);
        for (let i = midA - 1; i >= 0; i--) {
          for (let j = midB - 1; j >= 0; j--) {
            dp[i * cols + j] = aNorm[p + i] === bNorm[p + j]
              ? 1 + dp[(i + 1) * cols + (j + 1)]
              : Math.max(dp[(i + 1) * cols + j], dp[i * cols + (j + 1)]);
          }
        }
        let i = 0, j = 0;
        while (i < midA && j < midB) {
          if (aNorm[p + i] === bNorm[p + j]) { ops.push({ type: 'eq', aIdx: p + i, bIdx: p + j, text: aLines[p + i] }); i++; j++; }
          else if (dp[(i + 1) * cols + j] >= dp[i * cols + (j + 1)]) { ops.push({ type: 'del', aIdx: p + i, text: aLines[p + i] }); i++; }
          else { ops.push({ type: 'add', bIdx: p + j, text: bLines[p + j] }); j++; }
        }
        while (i < midA) { ops.push({ type: 'del', aIdx: p + i, text: aLines[p + i] }); i++; }
        while (j < midB) { ops.push({ type: 'add', bIdx: p + j, text: bLines[p + j] }); j++; }
      } else {
        let i = 0, j = 0;
        while (i < midA && j < midB) {
          if (aNorm[p + i] === bNorm[p + j]) { ops.push({ type: 'eq', aIdx: p + i, bIdx: p + j, text: aLines[p + i] }); i++; j++; }
          else {
            let syncA = -1, syncB = -1;
            for (let k = 1; k <= 30; k++) {
              if (j + k < midB && aNorm[p + i] === bNorm[p + j + k]) { syncB = k; break; }
              if (i + k < midA && aNorm[p + i + k] === bNorm[p + j]) { syncA = k; break; }
            }
            if (syncB !== -1) { for (let k = 0; k < syncB; k++) ops.push({ type: 'add', bIdx: p + j + k, text: bLines[p + j + k] }); j += syncB; }
            else if (syncA !== -1) { for (let k = 0; k < syncA; k++) ops.push({ type: 'del', aIdx: p + i + k, text: aLines[p + i + k] }); i += syncA; }
            else { ops.push({ type: 'del', aIdx: p + i, text: aLines[p + i] }); ops.push({ type: 'add', bIdx: p + j, text: bLines[p + j] }); i++; j++; }
          }
        }
        while (i < midA) { ops.push({ type: 'del', aIdx: p + i, text: aLines[p + i] }); i++; }
        while (j < midB) { ops.push({ type: 'add', bIdx: p + j, text: bLines[p + j] }); j++; }
      }
    }
    for (let k = 0; k < s; k++) ops.push({ type: 'eq', aIdx: aLines.length - s + k, bIdx: bLines.length - s + k, text: aLines[aLines.length - s + k] });
    return ops;
  }

  function setViewMode(mode) {
    viewMode = mode;
    if (btnUnified) btnUnified.classList.toggle('active', mode === 'unified');
    if (btnSplit) btnSplit.classList.toggle('active', mode === 'split');
    if (aEl.value || bEl.value) compare();
  }

  function compare() {
    if (aEl.value.length > 2000000 || bEl.value.length > 2000000) {
      outEl.innerHTML = '<div style="padding:12px;color:var(--color-error);">Inputs exceed 2,000,000 characters. Trim text size to keep comparison fast.</div>';
      return;
    }
    const aLines = aEl.value.split(/\r?\n/);
    const bLines = bEl.value.split(/\r?\n/);
    const ops = computeLineDiff(aLines, bLines);
    const onlyChanges = Boolean(changesOnlyChk && changesOnlyChk.checked);
    const MAX_DOM_ROWS = 2000;
    let same = 0, added = 0, removed = 0;
    const rows = [], leftSplit = [], rightSplit = [], plain = [];

    for (let i = 0; i < ops.length; i++) {
      const op = ops[i];
      if (op.type === 'eq') {
        same++;
        if (!onlyChanges) {
          if (rows.length < MAX_DOM_ROWS) {
            rows.push('<div style="padding:2px 10px;color:var(--color-text-secondary);">  ' + (op.bIdx + 1) + ' | ' + esc(op.text) + '</div>');
            leftSplit.push('<div class="diff-line" style="color:var(--color-text-secondary);"><span class="diff-ln">' + (op.aIdx + 1) + '</span><span>' + esc(op.text) + '</span></div>');
            rightSplit.push('<div class="diff-line" style="color:var(--color-text-secondary);"><span class="diff-ln">' + (op.bIdx + 1) + '</span><span>' + esc(op.text) + '</span></div>');
          }
          if (plain.length < 25000) plain.push('  ' + op.text);
        }
      } else if (op.type === 'del' && ops[i + 1] && ops[i + 1].type === 'add') {
        const nextOp = ops[i + 1];
        removed++; added++;
        if (rows.length < MAX_DOM_ROWS) {
          const inline = inlineTokenDiff(op.text, nextOp.text);
          rows.push('<div style="padding:2px 10px;background:var(--color-error-soft);color:var(--color-error);">- ' + (op.aIdx + 1) + ' | ' + inline.leftHtml + '</div>');
          rows.push('<div style="padding:2px 10px;background:var(--color-success-soft);color:var(--color-success);">+ ' + (nextOp.bIdx + 1) + ' | ' + inline.rightHtml + '</div>');
          leftSplit.push('<div class="diff-line" style="background:var(--color-error-soft);color:var(--color-error);"><span class="diff-ln">' + (op.aIdx + 1) + '</span><span>- ' + inline.leftHtml + '</span></div>');
          rightSplit.push('<div class="diff-line" style="background:var(--color-success-soft);color:var(--color-success);"><span class="diff-ln">' + (nextOp.bIdx + 1) + '</span><span>+ ' + inline.rightHtml + '</span></div>');
        }
        if (plain.length < 25000) plain.push('- ' + op.text, '+ ' + nextOp.text);
        i++;
      } else if (op.type === 'del') {
        removed++;
        if (rows.length < MAX_DOM_ROWS) {
          rows.push('<div style="padding:2px 10px;background:var(--color-error-soft);color:var(--color-error);">- ' + (op.aIdx + 1) + ' | ' + esc(op.text) + '</div>');
          leftSplit.push('<div class="diff-line" style="background:var(--color-error-soft);color:var(--color-error);"><span class="diff-ln">' + (op.aIdx + 1) + '</span><span>- ' + esc(op.text) + '</span></div>');
          rightSplit.push('<div class="diff-line" style="opacity:0.45;"><span class="diff-ln"></span><span> </span></div>');
        }
        if (plain.length < 25000) plain.push('- ' + op.text);
      } else {
        added++;
        if (rows.length < MAX_DOM_ROWS) {
          rows.push('<div style="padding:2px 10px;background:var(--color-success-soft);color:var(--color-success);">+ ' + (op.bIdx + 1) + ' | ' + esc(op.text) + '</div>');
          leftSplit.push('<div class="diff-line" style="opacity:0.45;"><span class="diff-ln"></span><span> </span></div>');
          rightSplit.push('<div class="diff-line" style="background:var(--color-success-soft);color:var(--color-success);"><span class="diff-ln">' + (op.bIdx + 1) + '</span><span>+ ' + esc(op.text) + '</span></div>');
        }
        if (plain.length < 25000) plain.push('+ ' + op.text);
      }
    }

    lastUnified = plain.join('\n');
    if (viewMode === 'split') {
      outEl.innerHTML = leftSplit.length
        ? '<div class="diff-split-grid"><div class="diff-split-pane">' + leftSplit.join('') + '</div><div class="diff-split-pane">' + rightSplit.join('') + '</div></div>'
        : '<div style="padding:12px;color:var(--color-text-secondary);">No differences found.</div>';
    } else {
      if (ops.length > MAX_DOM_ROWS) rows.push('<div style="padding:10px;color:var(--color-warning);font-weight:600;">… Preview capped at ' + MAX_DOM_ROWS.toLocaleString() + ' diff rows for smooth scrolling.</div>');
      outEl.innerHTML = rows.length ? rows.join('') : '<div style="padding:12px;color:var(--color-text-secondary);">No differences found.</div>';
    }

    statsEl.innerHTML =
      '<div class="stat-card"><div class="stat-value">' + same + '</div><div class="stat-label">Matching Lines</div></div>' +
      '<div class="stat-card"><div class="stat-value" style="color:var(--color-success)">+' + added + '</div><div class="stat-label">Added Lines</div></div>' +
      '<div class="stat-card"><div class="stat-value" style="color:var(--color-error)">-' + removed + '</div><div class="stat-label">Removed Lines</div></div>';
  }

  document.getElementById('btn-compare').addEventListener('click', compare);
  if (btnUnified) btnUnified.addEventListener('click', function () { setViewMode('unified'); });
  if (btnSplit) btnSplit.addEventListener('click', function () { setViewMode('split'); });
  document.getElementById('btn-swap').addEventListener('click', function () {
    const tmp = aEl.value; aEl.value = bEl.value; bEl.value = tmp; compare();
  });
  document.getElementById('btn-copy').addEventListener('click', function () { TOOLJIVA_UI.copyText(lastUnified, 'Unified diff copied'); });
  if (dlBtn) dlBtn.addEventListener('click', function () { TOOLJIVA_UI.downloadFile('changes.diff', lastUnified, 'text/plain'); });
  document.getElementById('btn-sample').addEventListener('click', function () {
    aEl.value = 'line 1: hello world\nline 2: version 1.0\nline 3: keep this\nline 4: old line';
    bEl.value = 'line 1: hello world\ninserted line before v2\nline 2: version 2.0\nline 3: keep this\nline 4: new line\nline 5: added line';
    compare();
  });
  document.getElementById('btn-clear').addEventListener('click', function () { aEl.value = ''; bEl.value = ''; outEl.innerHTML = ''; statsEl.innerHTML = ''; lastUnified = ''; });
  [wsChk, caseChk, changesOnlyChk].forEach(function (c) { if (c) c.addEventListener('change', function () { if (aEl.value || bEl.value) compare(); }); });
})();
