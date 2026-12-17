(function () {
  const nowSecEl = document.getElementById('ts-now-sec');
  const nowMsEl = document.getElementById('ts-now-ms');
  const tsInput = document.getElementById('ts-input');
  const tsOut = document.getElementById('ts-out');
  const dateInput = document.getElementById('dt-input');
  const dtOut = document.getElementById('dt-out');
  const statusEl = document.getElementById('tool-status');

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  function updateNow() {
    const now = Date.now();
    nowSecEl.textContent = String(Math.floor(now / 1000));
    nowMsEl.textContent = String(now);
  }

  function convertEpoch() {
    const raw = tsInput.value.trim();
    if (!raw) {
      tsOut.innerHTML = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Enter a Unix timestamp (seconds, ms, µs, ns) or ISO date.');
      return;
    }
    let ms, unitLabel;
    if (/^-?\d+(?:\.\d+)?$/.test(raw)) {
      const num = Number(raw);
      if (!Number.isFinite(num)) {
        tsOut.innerHTML = '';
        TOOLJIVA_UI.setStatus(statusEl, 'error', 'Timestamp out of numeric precision bounds.');
        return;
      }
      const abs = Math.abs(num);
      if (abs >= 1e17) { ms = num / 1e6; unitLabel = 'Nanoseconds (ns)'; }
      else if (abs >= 1e14) { ms = num / 1e3; unitLabel = 'Microseconds (µs)'; }
      else if (abs >= 1e11) { ms = num; unitLabel = 'Milliseconds (ms)'; }
      else { ms = num * 1000; unitLabel = 'Seconds (s)'; }
    } else {
      const parsed = Date.parse(raw);
      if (Number.isNaN(parsed)) {
        tsOut.innerHTML = '';
        TOOLJIVA_UI.setStatus(statusEl, 'error', 'Invalid numeric timestamp or date string.');
        return;
      }
      ms = parsed;
      unitLabel = 'Date String Input';
    }

    const d = new Date(ms);
    if (Number.isNaN(d.getTime())) {
      tsOut.innerHTML = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Timestamp is out of valid JS Date range (±8.64e15 ms).');
      return;
    }
    const diffSec = Math.round((ms - Date.now()) / 1000);
    const abs = Math.abs(diffSec);
    const rel = abs < 60 ? abs + 's'
      : abs < 3600 ? Math.round(abs / 60) + ' min'
      : abs < 86400 ? Math.round(abs / 3600) + ' hr'
      : abs < 31536000 ? Math.round(abs / 86400) + ' day(s)'
      : (abs / 31536000).toFixed(1) + ' yr(s)';
    const relText = diffSec >= 0 ? 'in ' + rel : rel + ' ago';
    tsOut.innerHTML =
      '<div class="stat-card" data-copy-ts="' + esc(unitLabel) + '" style="cursor:pointer;" title="Click to copy"><div class="stat-label">Detected Scale · Relative</div><div style="font-weight:600;margin-top:4px;">' + esc(unitLabel) + ' · ' + esc(relText) + '</div></div>' +
      '<div class="stat-card" data-copy-ts="' + esc(d.toUTCString()) + '" style="cursor:pointer;" title="Click to copy"><div class="stat-label">UTC (RFC 2822) · Copy</div><div style="font-weight:600;margin-top:4px;font-size:0.88rem;">' + esc(d.toUTCString()) + '</div></div>' +
      '<div class="stat-card" data-copy-ts="' + esc(d.toISOString()) + '" style="cursor:pointer;" title="Click to copy"><div class="stat-label">ISO 8601 · Copy</div><div class="font-mono" style="font-weight:600;margin-top:4px;font-size:0.84rem;">' + esc(d.toISOString()) + '</div></div>' +
      '<div class="stat-card" data-copy-ts="' + esc(d.toLocaleString()) + '" style="cursor:pointer;" title="Click to copy"><div class="stat-label">Local Time · Copy</div><div style="font-weight:600;margin-top:4px;font-size:0.88rem;">' + esc(d.toLocaleString()) + '</div></div>' +
      '<div class="stat-card" data-copy-ts="' + Math.floor(ms / 1000) + '" style="cursor:pointer;" title="Click to copy"><div class="stat-label">Unix Seconds · Copy</div><div class="font-mono" style="font-weight:600;margin-top:4px;font-size:0.88rem;">' + Math.floor(ms / 1000) + '</div></div>' +
      '<div class="stat-card" data-copy-ts="' + Math.round(ms) + '" style="cursor:pointer;" title="Click to copy"><div class="stat-label">Unix Milliseconds · Copy</div><div class="font-mono" style="font-weight:600;margin-top:4px;font-size:0.88rem;">' + Math.round(ms) + '</div></div>';
    TOOLJIVA_UI.setStatus(statusEl, 'success', 'Converted timestamp (' + unitLabel + ') successfully. Click any card to copy.');
  }

  function convertDate() {
    const val = dateInput.value;
    if (!val) return;
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return;
    const ms = d.getTime();
    dtOut.innerHTML =
      '<div class="stat-card" data-copy-ts="' + Math.floor(ms / 1000) + '" style="cursor:pointer;" title="Click to copy"><div class="stat-label">Unix Seconds · Copy</div><div class="font-mono" style="font-weight:700;margin-top:4px;">' + Math.floor(ms / 1000) + '</div></div>' +
      '<div class="stat-card" data-copy-ts="' + ms + '" style="cursor:pointer;" title="Click to copy"><div class="stat-label">Unix Milliseconds · Copy</div><div class="font-mono" style="font-weight:700;margin-top:4px;">' + ms + '</div></div>' +
      '<div class="stat-card" data-copy-ts="' + esc(d.toISOString()) + '" style="cursor:pointer;" title="Click to copy"><div class="stat-label">ISO 8601 (UTC) · Copy</div><div class="font-mono" style="font-weight:600;margin-top:4px;font-size:0.84rem;">' + esc(d.toISOString()) + '</div></div>';
  }

  [tsOut, dtOut].forEach(function (box) {
    if (!box) return;
    box.addEventListener('click', function (e) {
      const card = e.target && e.target.closest ? e.target.closest('[data-copy-ts]') : null;
      if (card) TOOLJIVA_UI.copyText(card.getAttribute('data-copy-ts'), 'Timestamp value copied');
    });
  });

  document.querySelectorAll('[data-ts-offset]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const off = btn.getAttribute('data-ts-offset');
      if (off === 'midnight') {
        const now = new Date();
        tsInput.value = String(Math.floor(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) / 1000));
      } else {
        const curSec = /^\d{1,12}$/.test(tsInput.value.trim()) ? Number(tsInput.value.trim()) : Math.floor(Date.now() / 1000);
        tsInput.value = String(Math.round(curSec + Number(off)));
      }
      convertEpoch();
    });
  });

  document.getElementById('btn-convert-ts').addEventListener('click', convertEpoch);
  document.getElementById('btn-use-now').addEventListener('click', function () {
    tsInput.value = String(Math.floor(Date.now() / 1000));
    convertEpoch();
  });
  document.getElementById('btn-copy-now').addEventListener('click', function () { TOOLJIVA_UI.copyText(nowSecEl.textContent, 'Current Unix timestamp copied'); });
  dateInput.addEventListener('change', convertDate);

  updateNow();
  setInterval(updateNow, 1000);
  tsInput.value = String(Math.floor(Date.now() / 1000));
  convertEpoch();
  const isoLocal = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  dateInput.value = isoLocal;
  convertDate();

  const batchIn = document.getElementById('ts-batch-input');
  const batchOut = document.getElementById('ts-batch-out');
  const batchBtn = document.getElementById('btn-batch-ts');
  if (batchBtn && batchIn && batchOut) {
    batchBtn.addEventListener('click', function () {
      const lines = batchIn.value.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean).slice(0, 500);
      if (!lines.length) { batchOut.textContent = ''; TOOLJIVA_UI.setStatus(statusEl, 'error', 'Enter one or more timestamps or ISO dates.'); return; }
      const out = lines.map(function (raw) {
        let ms;
        if (/^-?\d+(?:\.\d+)?$/.test(raw)) {
          const num = Number(raw);
          const abs = Math.abs(num);
          ms = abs >= 1e17 ? num / 1e6 : abs >= 1e14 ? num / 1e3 : abs >= 1e11 ? num : num * 1000;
        } else {
          ms = Date.parse(raw);
        }
        const d = new Date(ms);
        return Number.isNaN(d.getTime()) ? (raw + ' → Invalid timestamp') : (raw + ' → ' + d.toISOString() + ' (' + d.toUTCString() + ') · Unix: ' + Math.floor(ms / 1000));
      });
      batchOut.textContent = out.join('\n');
      TOOLJIVA_UI.setStatus(statusEl, 'success', 'Batch converted ' + out.length + ' timestamp(s).');
    });
  }
})();
