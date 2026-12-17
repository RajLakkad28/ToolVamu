(function () {
  const input = document.getElementById('csv-input');
  const fileInput = document.getElementById('csv-file');
  const delimSel = document.getElementById('csv-delim');
  const limitSel = document.getElementById('csv-limit');
  const filterInput = document.getElementById('csv-filter');
  const statsEl = document.getElementById('csv-stats');
  const colStatsEl = document.getElementById('csv-col-stats');
  const tableWrap = document.getElementById('csv-table-wrap');
  const statusEl = document.getElementById('tool-status');

  let parsedRows = [];
  let sortCol = -1;
  let sortDir = 1;

  function getDelim(sampleText) {
    const v = delimSel ? delimSel.value : ',';
    if (v === 'tab') return '\t';
    if (v && v !== 'auto') return v;
    const firstLine = (sampleText || '').split(/\r?\n/)[0] || '';
    const candidates = [',', ';', '\t', '|'];
    let best = ',', bestCount = 0;
    candidates.forEach(function (c) {
      const n = firstLine.split(c).length - 1;
      if (n > bestCount) { bestCount = n; best = c; }
    });
    return best;
  }

  // Full RFC 4180 state-machine CSV parser (supports quoted multi-line fields, "" escapes & UTF-8 BOM)
  function parseCsv(rawText, delim, maxRows) {
    const text = rawText.replace(/^\uFEFF/, '');
    const rows = [];
    let row = [];
    let field = '';
    let inQuotes = false;
    let atFieldStart = true;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"') {
          if (text[i + 1] === '"') {
            field += '"';
            i++;
          } else {
            inQuotes = false;
          }
        } else {
          field += ch;
        }
      } else {
        if (atFieldStart && ch === '"') {
          inQuotes = true;
          atFieldStart = false;
        } else if (ch === delim) {
          row.push(field);
          field = '';
          atFieldStart = true;
        } else if (ch === '\r' || ch === '\n') {
          if (ch === '\r' && text[i + 1] === '\n') i++;
          row.push(field);
          if (row.some(function (cell) { return cell.trim() !== ''; })) rows.push(row);
          row = [];
          field = '';
          atFieldStart = true;
          if (rows.length >= maxRows) return { rows: rows, truncated: i < text.length - 1 };
        } else {
          field += ch;
          atFieldStart = false;
        }
      }
    }
    row.push(field);
    if (row.some(function (cell) { return cell.trim() !== ''; })) rows.push(row);
    return { rows: rows, truncated: false };
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  function toJsonString() {
    if (parsedRows.length < 2) return '[]';
    const headers = parsedRows[0];
    const objs = parsedRows.slice(1).map(function (row) {
      const o = {};
      headers.forEach(function (h, i) { o[h || ('col_' + (i + 1))] = row[i] !== undefined ? row[i] : ''; });
      return o;
    });
    return JSON.stringify(objs, null, 2);
  }

  function getFilteredSortedRows() {
    if (!parsedRows.length) return [];
    const q = (filterInput.value || '').trim().toLowerCase();
    let bodyRows = parsedRows.slice(1).filter(function (row) {
      if (!q) return true;
      return row.some(function (cell) { return cell.toLowerCase().includes(q); });
    });
    if (sortCol >= 0) {
      bodyRows = bodyRows.slice().sort(function (ra, rb) {
        const va = (ra[sortCol] || '').trim();
        const vb = (rb[sortCol] || '').trim();
        const na = /^-?\d+(?:\.\d+)?$/.test(va) ? Number(va) : NaN;
        const nb = /^-?\d+(?:\.\d+)?$/.test(vb) ? Number(vb) : NaN;
        if (!Number.isNaN(na) && !Number.isNaN(nb)) return (na - nb) * sortDir;
        return va.localeCompare(vb, undefined, { numeric: true, sensitivity: 'base' }) * sortDir;
      });
    }
    return bodyRows;
  }

  function toMarkdownTable() {
    if (!parsedRows.length) return '';
    const headers = parsedRows[0];
    const rows = getFilteredSortedRows().slice(0, 1000);
    const escMd = function (s) { return String(s || '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' '); };
    const head = '| ' + headers.map(escMd).join(' | ') + ' |';
    const sep = '| ' + headers.map(function () { return '---'; }).join(' | ') + ' |';
    const body = rows.map(function (r) {
      return '| ' + headers.map(function (_, i) { return escMd(r[i] || ''); }).join(' | ') + ' |';
    });
    return [head, sep].concat(body).join('\n');
  }

  function toCleanCsv() {
    if (!parsedRows.length) return '';
    const rows = [parsedRows[0]].concat(getFilteredSortedRows());
    const escCsv = function (s) {
      const str = String(s || '');
      return /[",\r\n]/.test(str) ? '"' + str.replace(/"/g, '""') + '"' : str;
    };
    return rows.map(function (r) {
      return parsedRows[0].map(function (_, i) { return escCsv(r[i] || ''); }).join(',');
    }).join('\r\n');
  }

  function render() {
    if (!parsedRows.length) {
      tableWrap.innerHTML = '';
      if (statsEl) statsEl.innerHTML = '';
      return;
    }
    const headers = parsedRows[0];
    const bodyRows = getFilteredSortedRows();
    const totalDataRows = Math.max(0, parsedRows.length - 1);
    if (statsEl) {
      statsEl.innerHTML =
        '<div class="stat-card"><div class="stat-value">' + totalDataRows.toLocaleString() + '</div><div class="stat-label">Total Rows</div></div>' +
        '<div class="stat-card"><div class="stat-value">' + headers.length.toLocaleString() + '</div><div class="stat-label">Columns</div></div>' +
        '<div class="stat-card"><div class="stat-value">' + bodyRows.length.toLocaleString() + '</div><div class="stat-label">Matching Rows</div></div>';
    }

    const rowLimit = limitSel ? Math.max(50, Math.min(2000, parseInt(limitSel.value, 10) || 200)) : 200;
    tableWrap.innerHTML =
      '<table class="data-table"><thead><tr>' +
      headers.map(function (h, idx) {
        const arrow = sortCol === idx ? (sortDir === 1 ? ' ↑' : ' ↓') : '';
        return '<th style="cursor:pointer;user-select:none;" data-sort-col="' + idx + '" title="Click column to sort & inspect stats">' + esc(h) + arrow + '</th>';
      }).join('') +
      '</tr></thead><tbody>' +
      bodyRows.slice(0, rowLimit).map(function (row) {
        return '<tr>' + headers.map(function (_, i) { return '<td>' + esc(row[i] || '') + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table>';

    const statIdx = sortCol >= 0 ? sortCol : Math.max(0, headers.findIndex(function (_, i) {
      return bodyRows.length > 0 && bodyRows.every(function (r) { const v = (r[i] || '').trim(); return !v || /^-?\d+(?:\.\d+)?$/.test(v); });
    }));
    if (colStatsEl && headers[statIdx] !== undefined) {
      const vals = bodyRows.map(function (r) { return (r[statIdx] || '').trim(); }).filter(Boolean);
      const uniq = new Set(vals).size;
      const nums = vals.filter(function (v) { return /^-?\d+(?:\.\d+)?$/.test(v); }).map(Number);
      let numSummary = '';
      if (nums.length && nums.length === vals.length) {
        let min = nums[0], max = nums[0], sum = 0;
        nums.forEach(function (n) { if (n < min) min = n; if (n > max) max = n; sum += n; });
        numSummary = ' · Numeric Min: <strong>' + min + '</strong> · Max: <strong>' + max + '</strong> · Avg: <strong>' + (sum / nums.length).toFixed(2) + '</strong>';
      }
      colStatsEl.style.display = 'block';
      colStatsEl.innerHTML = '<strong>Column "' + esc(headers[statIdx]) + '":</strong> ' + vals.length.toLocaleString() + ' non-empty · ' + uniq.toLocaleString() + ' unique' + numSummary;
    } else if (colStatsEl) {
      colStatsEl.style.display = 'none';
    }

    tableWrap.querySelectorAll('[data-sort-col]').forEach(function (th) {
      th.addEventListener('click', function () {
        const idx = parseInt(th.getAttribute('data-sort-col'), 10);
        if (sortCol === idx) sortDir = -sortDir;
        else { sortCol = idx; sortDir = 1; }
        render();
      });
    });
  }

  function loadCsv(text) {
    if (TOOLJIVA_UI.checkTextSize && !TOOLJIVA_UI.checkTextSize(text, 5000000, statusEl)) return;
    sortCol = -1;
    sortDir = 1;
    const delim = getDelim(text);
    const parsed = parseCsv(text, delim, 10001);
    parsedRows = parsed.rows;
    if (!parsedRows.length) {
      tableWrap.innerHTML = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'No CSV rows found.');
      return;
    }
    render();
    TOOLJIVA_UI.setStatus(statusEl, 'success', 'Loaded ' + (parsedRows.length - 1).toLocaleString() + ' RFC-4180 data row(s) and ' + parsedRows[0].length + ' column(s)' + (parsed.truncated ? ' (capped at 10,000 rows).' : '. Click column headers to sort.'));
  }

  document.getElementById('btn-parse').addEventListener('click', function () { loadCsv(input.value); });
  if (delimSel) delimSel.addEventListener('change', function () { if (input.value.trim()) loadCsv(input.value); });
  if (limitSel) limitSel.addEventListener('change', function () { if (parsedRows.length) render(); });
  const copyJsonBtn = document.getElementById('btn-copy-json');
  if (copyJsonBtn) copyJsonBtn.addEventListener('click', function () {
    if (parsedRows.length < 2) { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Load CSV rows before exporting JSON.'); return; }
    TOOLJIVA_UI.copyText(toJsonString(), 'CSV exported as JSON');
  });
  const copyMdBtn = document.getElementById('btn-copy-md');
  if (copyMdBtn) copyMdBtn.addEventListener('click', function () {
    if (!parsedRows.length) { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Load CSV rows before copying Markdown.'); return; }
    TOOLJIVA_UI.copyText(toMarkdownTable(), 'Markdown table copied');
  });
  const dlCsvBtn = document.getElementById('btn-download-csv');
  if (dlCsvBtn) dlCsvBtn.addEventListener('click', function () {
    if (!parsedRows.length) { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Load CSV rows before exporting.'); return; }
    TOOLJIVA_UI.downloadFile('export.csv', toCleanCsv(), 'text/csv');
  });
  filterInput.addEventListener('input', TOOLJIVA_UI.debounce ? TOOLJIVA_UI.debounce(render, 120) : render);
  fileInput.addEventListener('change', function () {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    if (TOOLJIVA_UI.checkFileSize && !TOOLJIVA_UI.checkFileSize(file, 10, statusEl)) return;
    const reader = new FileReader();
    reader.onerror = function () { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Could not read the selected CSV file.'); };
    reader.onload = function (e) { input.value = e.target.result; input.dispatchEvent(new Event('input')); loadCsv(e.target.result); };
    reader.readAsText(file);
  });
  document.getElementById('btn-sample').addEventListener('click', function () {
    const s = 'Tool,Category,"Description"\n"JSON Formatter",Developer,"Beautify, validate & repair JSON"\n"Word Counter",Text,"Count words\nand sentences"\n"Image Compressor",Image,"Compress JPEG/PNG/WebP locally"\n"CSV Viewer",Productivity,"RFC 4180 multi-line & sortable table"';
    input.value = s;
    input.dispatchEvent(new Event('input'));
    loadCsv(s);
  });
  document.getElementById('btn-clear').addEventListener('click', function () { input.value = ''; parsedRows = []; sortCol = -1; tableWrap.innerHTML = ''; if (statsEl) statsEl.innerHTML = ''; TOOLJIVA_UI.setStatus(statusEl, '', ''); input.dispatchEvent(new Event('input')); });
})();
