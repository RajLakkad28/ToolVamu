(function () {
  const minEl = document.getElementById('cron-min');
  const hourEl = document.getElementById('cron-hour');
  const domEl = document.getElementById('cron-dom');
  const monEl = document.getElementById('cron-mon');
  const dowEl = document.getElementById('cron-dow');
  const rawEl = document.getElementById('cron-raw');
  const parseBtn = document.getElementById('btn-parse-cron');
  const tzSel = document.getElementById('cron-tz');
  const nextTitle = document.getElementById('cron-next-title');
  const outEl = document.getElementById('cron-output');
  const descEl = document.getElementById('cron-desc');
  const nextEl = document.getElementById('cron-next');

  const MONTH_NAMES = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  const DOW_NAMES = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
  const DOW_LABELS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

  function replaceAliases(expr, map) {
    if (!map) return expr;
    return String(expr).replace(/[a-zA-Z]{3}/g, function (w) {
      const k = w.toLowerCase();
      return Object.prototype.hasOwnProperty.call(map, k) ? String(map[k]) : w;
    });
  }

  function validateField(expr, min, max, label, aliasMap) {
    if (!expr || expr === '*') return null;
    const norm = replaceAliases(expr, aliasMap);
    const parts = norm.split(',');
    if (parts.length > 60) return label + ' has too many items';
    for (let i = 0; i < parts.length; i++) {
      const p = parts[i].trim();
      const sm = p.match(/^([^/]+)\/(\d+)$/);
      const base = sm ? sm[1] : p;
      const step = sm ? parseInt(sm[2], 10) : 1;
      if (sm && (step < 1 || step > max)) return label + ' step "' + p + '" is out of range (1–' + max + ')';
      if (base === '*') continue;
      if (/^(\d+)-(\d+)$/.test(base)) {
        const rm = base.match(/^(\d+)-(\d+)$/);
        const a = parseInt(rm[1], 10), b = parseInt(rm[2], 10);
        if (a < min || b > max || a > b) return label + ' range "' + p + '" must be within ' + min + '–' + max;
      } else if (/^\d+$/.test(base)) {
        const n = parseInt(base, 10);
        if (n < min || n > max) return label + ' value "' + p + '" must be within ' + min + '–' + max;
      } else {
        return label + ' token "' + p + '" is invalid';
      }
    }
    return null;
  }

  function buildTable(expr, min, max, aliasMap, isDow) {
    const allowed = new Uint8Array(max + 1);
    if (!expr || expr === '*') {
      for (let i = min; i <= max; i++) allowed[i] = 1;
      return allowed;
    }
    const norm = replaceAliases(expr, aliasMap);
    norm.split(',').slice(0, 60).forEach(function (part) {
      part = part.trim();
      const sm = part.match(/^([^/]+)\/(\d+)$/);
      const base = sm ? sm[1] : part;
      const step = sm ? Math.max(1, parseInt(sm[2], 10)) : 1;
      let start = min, end = max;
      if (base === '*') {
        start = min; end = max;
      } else if (/^(\d+)-(\d+)$/.test(base)) {
        const rm = base.match(/^(\d+)-(\d+)$/);
        start = Math.max(min, parseInt(rm[1], 10));
        end = Math.min(max, parseInt(rm[2], 10));
      } else if (/^\d+$/.test(base)) {
        start = parseInt(base, 10);
        end = sm ? max : start;
      } else {
        return;
      }
      for (let i = start; i <= end; i += step) {
        const idx = (isDow && i === 7) ? 0 : i;
        if (idx >= min && idx <= max) allowed[idx] = 1;
      }
    });
    return allowed;
  }

  function explainCronHuman(m, h, dom, mon, dow, isLocal) {
    const tzLabel = isLocal ? 'Local Time' : 'UTC';
    if (m === '*' && h === '*' && dom === '*' && mon === '*' && dow === '*') return 'Runs every minute (' + tzLabel + ').';
    if (/^\*\/(\d+)$/.test(m) && h === '*' && dom === '*' && mon === '*' && dow === '*') return 'Runs every ' + m.slice(2) + ' minutes (' + tzLabel + ').';
    if (/^\d+$/.test(m) && /^\d+$/.test(h) && dom === '*' && mon === '*' && dow === '*') {
      return 'Runs daily at ' + h.padStart(2, '0') + ':' + m.padStart(2, '0') + ' ' + tzLabel + '.';
    }
    if (/^\d+$/.test(m) && /^\d+$/.test(h) && dom === '*' && mon === '*' && (dow === '1-5' || dow.toLowerCase() === 'mon-fri')) {
      return 'Runs at ' + h.padStart(2, '0') + ':' + m.padStart(2, '0') + ' ' + tzLabel + ', Monday through Friday.';
    }
    const dowDesc = dow === '*' ? 'every weekday' : (/^\d$/.test(dow) ? DOW_LABELS[parseInt(dow, 10) % 7] : 'day of week ' + dow);
    return 'Runs at minute ' + m + ', hour ' + h + ', day-of-month ' + dom + ', month ' + mon + ', ' + dowDesc + ' (' + tzLabel + ')' +
      (dom !== '*' && dow !== '*' ? ' [POSIX OR between DOM & DOW]' : '.');
  }

  function computeNextRuns(m, h, dom, mon, dow, limit, useLocal) {
    const minTab = buildTable(m, 0, 59);
    const hourTab = buildTable(h, 0, 23);
    const domTab = buildTable(dom, 1, 31);
    const monTab = buildTable(mon, 1, 12, MONTH_NAMES);
    const dowTab = buildTable(dow, 0, 7, DOW_NAMES, true);

    const domWild = dom === '*';
    const dowWild = dow === '*';
    const allowedMins = [];
    for (let x = 0; x < 60; x++) if (minTab[x]) allowedMins.push(x);
    const allowedHours = [];
    for (let x = 0; x < 24; x++) if (hourTab[x]) allowedHours.push(x);
    if (!allowedMins.length || !allowedHours.length) return [];

    const runs = [];
    const cur = new Date();
    if (useLocal) { cur.setSeconds(0, 0); cur.setMinutes(cur.getMinutes() + 1); }
    else { cur.setUTCSeconds(0, 0); cur.setUTCMinutes(cur.getUTCMinutes() + 1); }

    const startDay = useLocal
      ? new Date(cur.getFullYear(), cur.getMonth(), cur.getDate())
      : new Date(Date.UTC(cur.getUTCFullYear(), cur.getUTCMonth(), cur.getUTCDate()));

    for (let d = 0; d < 1461 && runs.length < limit; d++) {
      const day = useLocal
        ? new Date(startDay.getFullYear(), startDay.getMonth(), startDay.getDate() + d)
        : new Date(startDay.getTime() + d * 86400000);
      const month = (useLocal ? day.getMonth() : day.getUTCMonth()) + 1;
      const date = useLocal ? day.getDate() : day.getUTCDate();
      const weekday = useLocal ? day.getDay() : day.getUTCDay();
      if (!monTab[month]) continue;

      const domOk = Boolean(domTab[date]);
      const dowOk = Boolean(dowTab[weekday]);
      const dayMatches = (domWild && dowWild) ? true : (domWild ? dowOk : (dowWild ? domOk : (domOk || dowOk)));
      if (!dayMatches) continue;

      const curH = useLocal ? cur.getHours() : cur.getUTCHours();
      const curM = useLocal ? cur.getMinutes() : cur.getUTCMinutes();
      for (let hi = 0; hi < allowedHours.length && runs.length < limit; hi++) {
        const hr = allowedHours[hi];
        if (d === 0 && hr < curH) continue;
        for (let mi = 0; mi < allowedMins.length && runs.length < limit; mi++) {
          const mn = allowedMins[mi];
          if (d === 0 && hr === curH && mn < curM) continue;
          const hit = useLocal
            ? new Date(day.getFullYear(), day.getMonth(), date, hr, mn)
            : new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), date, hr, mn));
          runs.push(useLocal ? hit.toLocaleString() : hit.toUTCString());
        }
      }
    }
    return runs;
  }

  function update(fromRaw) {
    const m = minEl.value.trim() || '*';
    const h = hourEl.value.trim() || '*';
    const dom = domEl.value.trim() || '*';
    const mon = monEl.value.trim() || '*';
    const dow = dowEl.value.trim() || '*';
    const expr = [m, h, dom, mon, dow].join(' ');
    outEl.textContent = expr;
    if (rawEl && !fromRaw) rawEl.value = expr;
    const useLocal = tzSel && tzSel.value === 'local';
    if (nextTitle) nextTitle.textContent = 'Next 8 Scheduled Runs (' + (useLocal ? 'Local Time' : 'UTC') + ')';

    const err =
      validateField(m, 0, 59, 'Minute') ||
      validateField(h, 0, 23, 'Hour') ||
      validateField(dom, 1, 31, 'Day (Mo)') ||
      validateField(mon, 1, 12, 'Month', MONTH_NAMES) ||
      validateField(dow, 0, 7, 'Day (Wk)', DOW_NAMES);
    if (err) {
      descEl.style.color = 'var(--color-error)';
      descEl.textContent = 'Invalid Cron Field: ' + err + '.';
      if (nextEl) nextEl.innerHTML = '';
      return;
    }
    descEl.style.color = 'var(--color-primary)';
    descEl.textContent = explainCronHuman(m, h, dom, mon, dow, useLocal);
    if (nextEl) {
      const runs = computeNextRuns(m, h, dom, mon, dow, 8, useLocal);
      nextEl.innerHTML = runs.length
        ? runs.map(function (r, idx) { return '<div class="stat-card" style="padding:8px 12px;"><span class="stat-label">Run #' + (idx + 1) + '</span> <span class="font-mono" style="font-size:0.84rem;font-weight:600;margin-left:8px;">' + r + '</span></div>'; }).join('')
        : '<div class="stat-card" style="padding:8px 12px;color:var(--color-text-secondary);">No matching runs found within the next 4 years (check day-of-month/month combination).</div>';
    }
  }

  function applyRawExpression() {
    if (!rawEl) return;
    const parts = rawEl.value.trim().split(/\s+/).filter(Boolean);
    if (parts.length !== 5) {
      descEl.style.color = 'var(--color-error)';
      descEl.textContent = 'Standard cron requires exactly 5 space-separated fields (min hour dom mon dow).';
      if (nextEl) nextEl.innerHTML = '';
      return;
    }
    minEl.value = parts[0]; hourEl.value = parts[1]; domEl.value = parts[2]; monEl.value = parts[3]; dowEl.value = parts[4];
    update(true);
  }

  const debouncedUpdate = TOOLJIVA_UI.debounce ? TOOLJIVA_UI.debounce(function () { update(false); }, 100) : function () { update(false); };
  [minEl, hourEl, domEl, monEl, dowEl].forEach(function (el) { el.addEventListener('input', debouncedUpdate); });
  if (parseBtn) parseBtn.addEventListener('click', applyRawExpression);
  if (rawEl) rawEl.addEventListener('keydown', function (e) { if (e.key === 'Enter') applyRawExpression(); });
  if (tzSel) tzSel.addEventListener('change', function () { update(false); });
  document.querySelectorAll('[data-cron]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const parts = btn.getAttribute('data-cron').split(' ');
      minEl.value = parts[0]; hourEl.value = parts[1]; domEl.value = parts[2]; monEl.value = parts[3]; dowEl.value = parts[4];
      update(false);
    });
  });
  document.getElementById('btn-copy').addEventListener('click', function () { TOOLJIVA_UI.copyText(outEl.textContent, 'Cron expression copied'); });
  update(false);
})();
