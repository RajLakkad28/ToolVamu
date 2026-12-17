(function () {
  const input = document.getElementById('sql-input');
  const fileInput = document.getElementById('sql-file');
  const output = document.getElementById('sql-output');
  const caseSel = document.getElementById('sql-case');
  const indentSel = document.getElementById('sql-indent');
  const minBtn = document.getElementById('btn-minify');
  const statusEl = document.getElementById('tool-status');
  const statsEl = document.getElementById('sql-stats');

  const SAMPLE = "with active_users as (select id, name from users where active = 1) select u.id, u.name, coalesce(count(o.id), 0) as total_orders, case when count(o.id) > 10 then 'VIP' else 'Standard' end as tier from active_users u left join orders o on u.id = o.user_id where o.created_at >= '2026-01-01' and u.status in ('active', 'trial') group by u.id, u.name having count(o.id) > 0 order by total_orders desc limit 20;";

  const SINGLE_KEYWORDS = new Set([
    'WITH','SELECT','DISTINCT','FROM','WHERE','JOIN','ON','AND','OR','HAVING','LIMIT','OFFSET','UNION','VALUES',
    'UPDATE','SET','CASE','WHEN','THEN','ELSE','END','AS','IN','NOT','NULL','IS','LIKE','ILIKE','BETWEEN','DESC',
    'ASC','COUNT','SUM','AVG','MIN','MAX','COALESCE','OVER','EXISTS','USING','EXCEPT','INTERSECT','RETURNING'
  ]);
  const MULTI_CLAUSES = [
    ['LEFT', 'OUTER', 'JOIN'], ['RIGHT', 'OUTER', 'JOIN'], ['FULL', 'OUTER', 'JOIN'],
    ['LEFT', 'JOIN'], ['RIGHT', 'JOIN'], ['INNER', 'JOIN'], ['CROSS', 'JOIN'],
    ['GROUP', 'BY'], ['ORDER', 'BY'], ['PARTITION', 'BY'], ['UNION', 'ALL'],
    ['INSERT', 'INTO'], ['DELETE', 'FROM'], ['CREATE', 'TABLE'], ['ALTER', 'TABLE'], ['DROP', 'TABLE'],
    ['ON', 'CONFLICT']
  ];
  const LINE_BREAK_CLAUSES = new Set([
    'WITH','SELECT','FROM','WHERE','JOIN','LEFT JOIN','RIGHT JOIN','INNER JOIN','CROSS JOIN',
    'LEFT OUTER JOIN','RIGHT OUTER JOIN','FULL OUTER JOIN','GROUP BY','ORDER BY','HAVING',
    'LIMIT','OFFSET','UNION','UNION ALL','EXCEPT','INTERSECT','INSERT INTO','VALUES','UPDATE','SET','DELETE FROM','RETURNING'
  ]);

  function tokenizeSql(sql) {
    const tokens = [];
    let i = 0;
    const len = sql.length;
    while (i < len) {
      const ch = sql[i];
      if (/\s/.test(ch)) {
        while (i < len && /\s/.test(sql[i])) i++;
        continue;
      }
      if (ch === '-' && sql[i + 1] === '-') {
        let j = i + 2;
        while (j < len && sql[j] !== '\n') j++;
        tokens.push({ type: 'comment', text: sql.slice(i, j) });
        i = j;
      } else if (ch === '/' && sql[i + 1] === '*') {
        const end = sql.indexOf('*/', i + 2);
        const stop = end === -1 ? len : end + 2;
        tokens.push({ type: 'comment', text: sql.slice(i, stop) });
        i = stop;
      } else if (ch === "'" || ch === '"' || ch === '`') {
        let j = i + 1;
        while (j < len) {
          if (sql[j] === ch && sql[j + 1] === ch) { j += 2; continue; }
          if (sql[j] === '\\') { j += 2; continue; }
          if (sql[j] === ch) { j++; break; }
          j++;
        }
        tokens.push({ type: 'literal', text: sql.slice(i, j) });
        i = j;
      } else if (ch === '[') {
        const end = sql.indexOf(']', i + 1);
        const stop = end === -1 ? len : end + 1;
        tokens.push({ type: 'literal', text: sql.slice(i, stop) });
        i = stop;
      } else if (ch === '$' && sql[i + 1] === '$') {
        const end = sql.indexOf('$$', i + 2);
        const stop = end === -1 ? len : end + 2;
        tokens.push({ type: 'literal', text: sql.slice(i, stop) });
        i = stop;
      } else if (ch === '(' || ch === ')' || ch === ',' || ch === ';' || ch === '.') {
        tokens.push({ type: 'punct', text: ch });
        i++;
      } else if (/[=<>!+\-*/%|:]/.test(ch)) {
        const two = sql.slice(i, i + 2);
        const op = (two === '<=' || two === '>=' || two === '<>' || two === '!=' || two === '||' || two === '::') ? two : ch;
        tokens.push({ type: 'op', text: op });
        i += op.length;
      } else {
        let j = i + 1;
        while (j < len && /[a-zA-Z0-9_$]/.test(sql[j])) j++;
        tokens.push({ type: 'word', text: sql.slice(i, j) });
        i = j;
      }
    }
    return tokens;
  }

  function applyCase(word, kwCase) {
    if (kwCase === 'upper') return word.toUpperCase();
    if (kwCase === 'lower') return word.toLowerCase();
    return word;
  }

  function mergeSqlTokens(rawTokens, kwCase) {
    const merged = [];
    for (let i = 0; i < rawTokens.length; i++) {
      const t = rawTokens[i];
      if (t.type === 'word') {
        let matched = null;
        for (let m = 0; m < MULTI_CLAUSES.length; m++) {
          const seq = MULTI_CLAUSES[m];
          if (i + seq.length <= rawTokens.length) {
            let ok = true;
            for (let k = 0; k < seq.length; k++) {
              if (rawTokens[i + k].type !== 'word' || rawTokens[i + k].text.toUpperCase() !== seq[k]) { ok = false; break; }
            }
            if (ok) { matched = seq; break; }
          }
        }
        if (matched) {
          merged.push({ type: 'kw', upper: matched.join(' '), text: applyCase(matched.join(' '), kwCase) });
          i += matched.length - 1;
          continue;
        }
        const up = t.text.toUpperCase();
        if (SINGLE_KEYWORDS.has(up)) {
          merged.push({ type: 'kw', upper: up, text: applyCase(t.text, kwCase) });
          continue;
        }
      }
      merged.push(t);
    }
    return merged;
  }

  function minifySql(sql, kwCase) {
    const merged = mergeSqlTokens(tokenizeSql(sql), kwCase).filter(function (t) { return t.type !== 'comment'; });
    const out = [];
    for (let i = 0; i < merged.length; i++) {
      const t = merged[i];
      if (t.type === 'punct') {
        if (t.text === '.' || t.text === ')' || t.text === ',' || t.text === ';') {
          while (out.length && out[out.length - 1] === ' ') out.pop();
          out.push(t.text);
          if (t.text === ',' || t.text === ';') out.push(' ');
        } else {
          out.push(t.text);
        }
        continue;
      }
      if (t.type === 'op' && t.text === '::') {
        while (out.length && out[out.length - 1] === ' ') out.pop();
        out.push('::');
        continue;
      }
      if (out.length && !/[(. \t:]$/.test(out[out.length - 1]) && out[out.length - 1] !== '::') out.push(' ');
      out.push(t.text);
    }
    return out.join('').replace(/\s+/g, ' ').trim();
  }

  function formatSql(sql, kwCase, indentUnit) {
    const merged = mergeSqlTokens(tokenizeSql(sql), kwCase);
    const out = [];
    const parenStack = [];
    let caseDepth = 0;
    let inSelectCols = false;

    function indentLevel() { return parenStack.filter(function (k) { return k === 'subquery'; }).length + caseDepth; }
    function pushNewline(extraIndent) {
      while (out.length && out[out.length - 1] === ' ') out.pop();
      if (out.length && !out[out.length - 1].endsWith('\n')) out.push('\n');
      out.push(indentUnit.repeat(Math.max(0, indentLevel() + (extraIndent || 0))));
    }

    for (let i = 0; i < merged.length; i++) {
      const tok = merged[i];
      const prev = merged[i - 1];
      const next = merged[i + 1];

      if (tok.type === 'comment') {
        if (out.length && !out[out.length - 1].endsWith('\n')) pushNewline(0);
        out.push(tok.text);
        pushNewline(0);
        continue;
      }
      if (tok.type === 'punct') {
        if (tok.text === '(') {
          const isSub = next && next.type === 'kw' && (next.upper === 'SELECT' || next.upper === 'WITH');
          if (out.length && prev && prev.type !== 'word' && !/[.(\n ]$/.test(out[out.length - 1])) out.push(' ');
          out.push('(');
          parenStack.push(isSub ? 'subquery' : 'inline');
          if (isSub) pushNewline(0);
        } else if (tok.text === ')') {
          while (out.length && out[out.length - 1] === ' ') out.pop();
          if (parenStack.pop() === 'subquery') pushNewline(0);
          out.push(')');
        } else if (tok.text === ',') {
          while (out.length && out[out.length - 1] === ' ') out.pop();
          const inInlineParen = parenStack.length && parenStack[parenStack.length - 1] === 'inline';
          if (!inInlineParen && (inSelectCols || !parenStack.length)) {
            out.push(',');
            pushNewline(inSelectCols ? 1 : 0);
          } else {
            out.push(', ');
          }
        } else if (tok.text === ';') {
          while (out.length && out[out.length - 1] === ' ') out.pop();
          inSelectCols = false; caseDepth = 0; out.push(';');
          if (i + 1 < merged.length) out.push('\n\n');
        } else if (tok.text === '.') {
          while (out.length && out[out.length - 1] === ' ') out.pop();
          out.push('.');
        }
        continue;
      }
      if (tok.type === 'kw') {
        const up = tok.upper;
        if (up === 'SELECT') inSelectCols = true;
        else if (LINE_BREAK_CLAUSES.has(up)) inSelectCols = false;
        if (up === 'CASE') { if (out.length && !/[(\n ]$/.test(out[out.length - 1])) out.push(' '); out.push(tok.text); caseDepth++; continue; }
        if (up === 'WHEN' || up === 'ELSE') { pushNewline(0); out.push(tok.text, ' '); continue; }
        if (up === 'END') { caseDepth = Math.max(0, caseDepth - 1); pushNewline(0); out.push(tok.text); continue; }
        if (up === 'AND' || up === 'OR') {
          if (up === 'AND' && i >= 2 && merged[i - 2] && merged[i - 2].upper === 'BETWEEN') out.push(' ', tok.text, ' ');
          else { pushNewline(1); out.push(tok.text, ' '); }
          continue;
        }
        if (LINE_BREAK_CLAUSES.has(up)) {
          if (out.length && !out[out.length - 1].endsWith('\n')) pushNewline(0);
          out.push(tok.text);
          if (up === 'SELECT' || up === 'INSERT INTO' || up === 'SET') pushNewline(up === 'SELECT' ? 1 : 0);
          else out.push(' ');
          continue;
        }
      }
      if (tok.type === 'op' && tok.text === '::') {
        while (out.length && out[out.length - 1] === ' ') out.pop();
        out.push('::'); continue;
      }
      if (out.length && !/[\n (\t.]$/.test(out[out.length - 1]) && out[out.length - 1] !== '::') out.push(' ');
      out.push(tok.text);
    }
    return out.join('').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  function updateStats(raw, out) {
    if (!statsEl) return;
    const lines = out ? out.split('\n').length : 0;
    statsEl.innerHTML =
      '<div class="stat-card"><div class="stat-value">' + lines + '</div><div class="stat-label">Lines</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + new Blob([raw]).size.toLocaleString() + ' B</div><div class="stat-label">Input Size</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + new Blob([out]).size.toLocaleString() + ' B</div><div class="stat-label">Output Size</div></div>';
  }

  function run(minify) {
    const raw = input.value.trim();
    if (!raw) {
      output.textContent = '';
      if (statsEl) statsEl.innerHTML = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Paste a SQL query or drop a .sql file to format.');
      return;
    }
    if (TOOLJIVA_UI.checkTextSize && !TOOLJIVA_UI.checkTextSize(raw, 2000000, statusEl)) return;
    const unit = indentSel.value === 'tab' ? '\t' : ' '.repeat(parseInt(indentSel.value, 10) || 2);
    const out = minify ? minifySql(raw, caseSel.value) : formatSql(raw, caseSel.value, unit);
    output.textContent = out;
    updateStats(raw, out);
    TOOLJIVA_UI.setStatus(statusEl, 'success', minify ? 'SQL query minified to compact single-line SQL.' : 'SQL formatted with depth-aware clause & subquery indentation.');
  }

  document.getElementById('btn-format').addEventListener('click', function () { run(false); });
  if (minBtn) minBtn.addEventListener('click', function () { run(true); });
  document.getElementById('btn-sample').addEventListener('click', function () { input.value = SAMPLE; input.dispatchEvent(new Event('input')); run(false); });
  document.getElementById('btn-copy').addEventListener('click', function () { TOOLJIVA_UI.copyText(output.textContent, 'Formatted SQL copied'); });
  document.getElementById('btn-download').addEventListener('click', function () { TOOLJIVA_UI.downloadFile('query.sql', output.textContent, 'application/sql'); });
  document.getElementById('btn-clear').addEventListener('click', function () {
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
      reader.onload = function (e) { input.value = e.target.result; input.dispatchEvent(new Event('input')); run(false); };
      reader.readAsText(f);
    });
  }
  caseSel.addEventListener('change', function () { if (input.value.trim()) run(false); });
  indentSel.addEventListener('change', function () { if (input.value.trim()) run(false); });
  input.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') run(false); });
})();
