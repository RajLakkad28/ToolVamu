(function () {
  const startEl = document.getElementById('dd-start');
  const endEl = document.getElementById('dd-end');
  const baseEl = document.getElementById('dd-base');
  const opEl = document.getElementById('dd-op');
  const offsetEl = document.getElementById('dd-offset');
  const unitEl = document.getElementById('dd-unit');
  const tabDiff = document.getElementById('dd-tab-diff');
  const tabAdd = document.getElementById('dd-tab-add');
  const diffInputs = document.getElementById('dd-diff-inputs');
  const addInputs = document.getElementById('dd-add-inputs');
  const outEl = document.getElementById('dd-out');
  const statusEl = document.getElementById('tool-status');

  let mode = 'diff';

  const today = new Date();
  const next = new Date(today.getTime() + 30 * 86400000);
  startEl.value = today.toISOString().slice(0, 10);
  endEl.value = next.toISOString().slice(0, 10);
  if (baseEl) baseEl.value = today.toISOString().slice(0, 10);

  // Exact O(1) mathematical Mon-Fri weekday count for ANY date range
  function countBusinessDaysO1(startUtc, endUtc) {
    const totalDays = Math.round((endUtc.getTime() - startUtc.getTime()) / 86400000);
    if (totalDays <= 0) return 0;
    const fullWeeks = Math.floor(totalDays / 7);
    const rem = totalDays % 7;
    let biz = fullWeeks * 5;
    const startDow = startUtc.getUTCDay(); // 0=Sun..6=Sat
    for (let i = 0; i < rem; i++) {
      const dow = (startDow + i) % 7;
      if (dow !== 0 && dow !== 6) biz++;
    }
    return biz;
  }

  // Exact Gregorian calendar Y/M/D breakdown accounting for leap years & variable month lengths
  function calendarBreakdown(a, b) {
    let years = b.getUTCFullYear() - a.getUTCFullYear();
    let months = b.getUTCMonth() - a.getUTCMonth();
    let days = b.getUTCDate() - a.getUTCDate();
    if (days < 0) {
      months--;
      const prevMonthDays = new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), 0)).getUTCDate();
      days += prevMonthDays;
    }
    if (months < 0) {
      years--;
      months += 12;
    }
    const parts = [];
    if (years) parts.push(years + ' yr' + (years === 1 ? '' : 's'));
    if (months) parts.push(months + ' mo' + (months === 1 ? '' : 's'));
    parts.push(days + ' day' + (days === 1 ? '' : 's'));
    return parts.join(', ');
  }

  function addBusinessDays(baseUtc, count, sign) {
    const cur = new Date(baseUtc.getTime());
    let left = count;
    while (left > 0) {
      cur.setUTCDate(cur.getUTCDate() + sign);
      const dow = cur.getUTCDay();
      if (dow !== 0 && dow !== 6) left--;
    }
    return cur;
  }

  function switchTab(nextMode) {
    mode = nextMode;
    if (tabDiff && tabAdd) {
      tabDiff.classList.toggle('active', mode === 'diff');
      tabDiff.setAttribute('aria-selected', mode === 'diff' ? 'true' : 'false');
      tabAdd.classList.toggle('active', mode === 'add');
      tabAdd.setAttribute('aria-selected', mode === 'add' ? 'true' : 'false');
    }
    if (diffInputs) diffInputs.style.display = mode === 'diff' ? 'flex' : 'none';
    if (addInputs) addInputs.style.display = mode === 'add' ? 'flex' : 'none';
    calc();
  }

  function calc() {
    if (mode === 'add' && baseEl) {
      if (!baseEl.value) {
        TOOLJIVA_UI.setStatus(statusEl, 'error', 'Pick a base date first.');
        return;
      }
      const d = new Date(baseEl.value + 'T00:00:00Z');
      if (Number.isNaN(d.getTime())) { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Invalid base date.'); return; }
      const n = Math.max(0, Math.min(36500, parseInt(offsetEl.value, 10) || 0));
      const sign = opEl && opEl.value === 'sub' ? -1 : 1;
      const unit = unitEl ? unitEl.value : 'days';
      let resultDate;
      if (unit === 'biz') {
        resultDate = addBusinessDays(d, n, sign);
      } else {
        const deltaDays = n * (unit === 'weeks' ? 7 : 1) * sign;
        resultDate = new Date(d.getTime() + deltaDays * 86400000);
      }
      const iso = resultDate.toISOString().slice(0, 10);
      const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'long', timeZone: 'UTC' }).format(resultDate);
      const calDiff = d <= resultDate ? calendarBreakdown(d, resultDate) : calendarBreakdown(resultDate, d);
      const elapsedDays = Math.abs(Math.round((resultDate.getTime() - d.getTime()) / 86400000));
      outEl.innerHTML =
        '<div class="stat-card"><div class="stat-value font-mono">' + iso + '</div><div class="stat-label">Result Date</div></div>' +
        '<div class="stat-card"><div class="stat-value">' + weekday + '</div><div class="stat-label">Day of Week</div></div>' +
        '<div class="stat-card"><div class="stat-value">' + elapsedDays.toLocaleString() + '</div><div class="stat-label">Calendar Days Shifted</div></div>' +
        '<div class="stat-card"><div class="stat-value" style="font-size:1.15rem;">' + calDiff + '</div><div class="stat-label">Exact Span</div></div>';
      TOOLJIVA_UI.setStatus(statusEl, 'success', 'Result: ' + weekday + ', ' + iso + '.');
      return;
    }

    if (!startEl.value || !endEl.value) {
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Pick both a start date and an end date.');
      return;
    }
    const d1 = new Date(startEl.value + 'T00:00:00Z');
    const d2 = new Date(endEl.value + 'T00:00:00Z');
    if (Number.isNaN(d1.getTime()) || Number.isNaN(d2.getTime())) {
      outEl.innerHTML = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Invalid calendar date.');
      return;
    }
    const a = d1 <= d2 ? d1 : d2;
    const b = d1 <= d2 ? d2 : d1;
    const days = Math.round((b.getTime() - a.getTime()) / 86400000);
    const bizDays = countBusinessDaysO1(a, b);
    const weeks = (days / 7).toFixed(1);
    const hours = days * 24;
    const breakdown = calendarBreakdown(a, b);

    outEl.innerHTML =
      '<div class="stat-card"><div class="stat-value">' + days.toLocaleString() + '</div><div class="stat-label">Total Days</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + bizDays.toLocaleString() + '</div><div class="stat-label">Business Days (M–F)</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + weeks + '</div><div class="stat-label">Weeks</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + hours.toLocaleString() + '</div><div class="stat-label">Hours</div></div>' +
      '<div class="stat-card"><div class="stat-value" style="font-size:1.15rem;">' + breakdown + '</div><div class="stat-label">Calendar Breakdown</div></div>';
    TOOLJIVA_UI.setStatus(statusEl, 'success', 'Exact difference: ' + days.toLocaleString() + ' day(s) (' + breakdown + ').');
  }

  if (tabDiff) tabDiff.addEventListener('click', function () { switchTab('diff'); });
  if (tabAdd) tabAdd.addEventListener('click', function () { switchTab('add'); });
  [startEl, endEl, baseEl, opEl, unitEl].forEach(function (el) { if (el) el.addEventListener('change', calc); });
  if (offsetEl) offsetEl.addEventListener('input', calc);
  document.getElementById('btn-calc').addEventListener('click', calc);
  calc();
})();
