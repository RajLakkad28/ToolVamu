(function () {
  const srcSel = document.getElementById('tz-source');
  const input = document.getElementById('tz-input');
  const h24Chk = document.getElementById('tz-24h');
  const filterEl = document.getElementById('tz-filter');
  const copyBtn = document.getElementById('btn-copy');
  const outEl = document.getElementById('tz-out');
  const statusEl = document.getElementById('tool-status');
  let lastScheduleText = '';

  const ZONES = [
    ['UTC', 'UTC'],
    ['New York (ET)', 'America/New_York'],
    ['Los Angeles (PT)', 'America/Los_Angeles'],
    ['London (UK)', 'Europe/London'],
    ['Berlin (CET)', 'Europe/Berlin'],
    ['Dubai (GST)', 'Asia/Dubai'],
    ['India (IST)', 'Asia/Kolkata'],
    ['Singapore (SGT)', 'Asia/Singapore'],
    ['Tokyo (JST)', 'Asia/Tokyo'],
    ['Sydney (AET)', 'Australia/Sydney']
  ];

  function zoneWallClockNow(zone) {
    if (!zone || zone === 'local') {
      return new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    }
    const now = new Date();
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hour12: false
    }).formatToParts(now);
    const map = {};
    parts.forEach(function (p) { map[p.type] = p.value; });
    const hh = map.hour === '24' ? '00' : map.hour;
    return map.year + '-' + map.month + '-' + map.day + 'T' + hh + ':' + map.minute;
  }

  // Deterministic wall-clock -> Date converter across any IANA source zone
  function parseZoneDateTime(val, zone) {
    if (!val) return new Date();
    const m = val.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
    if (!m) return new Date(val);
    const y = Number(m[1]), mo = Number(m[2]), da = Number(m[3]), h = Number(m[4]), mi = Number(m[5]);
    if (!zone || zone === 'local') return new Date(y, mo - 1, da, h, mi);
    if (zone === 'UTC') return new Date(Date.UTC(y, mo - 1, da, h, mi));
    const targetUtc = Date.UTC(y, mo - 1, da, h, mi);
    let guess = targetUtc;
    const dtf = new Intl.DateTimeFormat('en-US', {
      timeZone: zone,
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hour12: false
    });
    for (let pass = 0; pass < 2; pass++) {
      const pMap = {};
      dtf.formatToParts(new Date(guess)).forEach(function (p) { pMap[p.type] = p.value; });
      const hh = pMap.hour === '24' ? 0 : Number(pMap.hour);
      const rendered = Date.UTC(Number(pMap.year), Number(pMap.month) - 1, Number(pMap.day), hh, Number(pMap.minute));
      guess += targetUtc - rendered;
    }
    return new Date(guess);
  }

  input.value = zoneWallClockNow(srcSel ? srcSel.value : 'local');

  function render() {
    const srcZone = srcSel ? srcSel.value : 'local';
    const d = parseZoneDateTime(input.value, srcZone);
    if (Number.isNaN(d.getTime())) return;
    const use12 = !(h24Chk && h24Chk.checked);
    const q = filterEl ? filterEl.value.trim().toLowerCase() : '';
    const filtered = ZONES.filter(function (z) {
      return !q || z[0].toLowerCase().includes(q) || z[1].toLowerCase().includes(q);
    });
    const scheduleLines = [];
    outEl.innerHTML = filtered.map(function (z) {
      const formatted = new Intl.DateTimeFormat(undefined, {
        timeZone: z[1],
        weekday: 'short', month: 'short', day: 'numeric',
        hour: '2-digit', minute: '2-digit', hour12: use12,
        timeZoneName: 'shortOffset'
      }).format(d);
      scheduleLines.push(z[0] + ': ' + formatted);
      const isSource = z[1] === srcZone;
      return '<div class="stat-card" style="cursor:pointer;' + (isSource ? 'border-color:var(--color-primary);' : '') + '" data-copy-tz="' + z[0] + ': ' + formatted + '" title="Click to copy">' +
        '<div class="stat-label">' + z[0] + (isSource ? ' · Source' : '') + '</div>' +
        '<div style="font-size:0.95rem;font-weight:700;margin-top:4px;">' + formatted + '</div></div>';
    }).join('') || '<div class="stat-card" style="grid-column:1/-1;">No matching time zones.</div>';
    lastScheduleText = scheduleLines.join('\n');
    if (statusEl) TOOLJIVA_UI.setStatus(statusEl, 'success', 'Showing ' + filtered.length + ' world clock(s) converted from ' + (srcZone === 'local' ? 'Browser Local' : srcZone) + '.');
  }

  outEl.addEventListener('click', function (e) {
    const card = e.target && e.target.closest ? e.target.closest('[data-copy-tz]') : null;
    if (card) TOOLJIVA_UI.copyText(card.getAttribute('data-copy-tz'), 'Time copied');
  });

  if (srcSel) srcSel.addEventListener('change', function () {
    input.value = zoneWallClockNow(srcSel.value);
    render();
  });
  input.addEventListener('change', render);
  input.addEventListener('input', render);
  if (filterEl) filterEl.addEventListener('input', render);
  if (h24Chk) h24Chk.addEventListener('change', render);
  if (copyBtn) copyBtn.addEventListener('click', function () { TOOLJIVA_UI.copyText(lastScheduleText, 'World schedule copied'); });
  document.getElementById('btn-now').addEventListener('click', function () {
    input.value = zoneWallClockNow(srcSel ? srcSel.value : 'local');
    render();
  });
  render();
})();
