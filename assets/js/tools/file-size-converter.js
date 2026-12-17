(function () {
  const valEl = document.getElementById('fs-val');
  const unitEl = document.getElementById('fs-unit');
  const mbpsEl = document.getElementById('fs-mbps');
  const outEl = document.getElementById('fs-out');
  const dlEl = document.getElementById('fs-dl');

  const UNITS = [
    { key: 'B', label: 'Bytes (B)', mult: 1 },
    { key: 'KB', label: 'Kilobytes (KB · 1000)', mult: 1e3 },
    { key: 'MB', label: 'Megabytes (MB · 1000²)', mult: 1e6 },
    { key: 'GB', label: 'Gigabytes (GB · 1000³)', mult: 1e9 },
    { key: 'TB', label: 'Terabytes (TB · 1000⁴)', mult: 1e12 },
    { key: 'PB', label: 'Petabytes (PB · 1000⁵)', mult: 1e15 },
    { key: 'KiB', label: 'Kibibytes (KiB · 1024)', mult: 1024 },
    { key: 'MiB', label: 'Mebibytes (MiB · 1024²)', mult: 1048576 },
    { key: 'GiB', label: 'Gibibytes (GiB · 1024³)', mult: 1073741824 },
    { key: 'TiB', label: 'Tebibytes (TiB · 1024⁴)', mult: 1099511627776 },
    { key: 'PiB', label: 'Pebibytes (PiB · 1024⁵)', mult: 1125899906842624 },
    { key: 'bits', label: 'Bits (b)', mult: 0.125 }
  ];

  function fmt(n) {
    if (n === 0 || Math.abs(n) < 1e-14) return '0';
    if (n >= 1000) return Number(n.toPrecision(12)).toLocaleString(undefined, { maximumFractionDigits: 2 });
    if (n >= 1) return Number(n.toFixed(6)).toString();
    return Number(n.toPrecision(5)).toString();
  }

  function fmtTime(secs) {
    if (secs < 1) return '< 1 sec';
    if (secs < 60) return secs.toFixed(1) + ' sec';
    if (secs < 3600) return (secs / 60).toFixed(1) + ' min';
    return (secs / 3600).toFixed(1) + ' hr';
  }

  function calc() {
    const raw = valEl.value.trim();
    const parsed = raw === '' ? 0 : Number(raw);
    if (!Number.isFinite(parsed) || parsed < 0) {
      outEl.innerHTML = '<div class="stat-card" style="grid-column:1/-1;color:var(--color-error);">Enter a valid non-negative finite number.</div>';
      if (dlEl) dlEl.innerHTML = '';
      return;
    }
    const val = Math.min(parsed, 1e15);
    const src = UNITS.find(function (u) { return u.key === unitEl.value; }) || UNITS[2];
    const bytes = val * src.mult;
    outEl.innerHTML = UNITS.map(function (u) {
      const display = src.key === u.key ? fmt(val) : fmt(bytes / u.mult);
      return '<button type="button" class="stat-card" style="text-align:left;cursor:pointer;" data-copy-fs="' + display + ' ' + u.key + '" title="Click to copy">' +
        '<div class="stat-label">' + u.label + '</div>' +
        '<div class="font-mono" style="font-size:1.05rem;font-weight:700;margin-top:4px;">' + display + '</div></button>';
    }).join('');
    if (dlEl) {
      const bits = bytes * 8;
      const customMbps = mbpsEl ? Math.max(0.1, Number(mbpsEl.value) || 250) : 250;
      dlEl.innerHTML =
        '<div class="stat-card"><div class="stat-label">10 Mbps</div><div style="font-weight:700;margin-top:4px;">' + fmtTime(bits / 1e7) + '</div></div>' +
        '<div class="stat-card"><div class="stat-label">100 Mbps</div><div style="font-weight:700;margin-top:4px;">' + fmtTime(bits / 1e8) + '</div></div>' +
        '<div class="stat-card"><div class="stat-label">1 Gbps</div><div style="font-weight:700;margin-top:4px;">' + fmtTime(bits / 1e9) + '</div></div>' +
        '<div class="stat-card" style="border-color:var(--color-primary);"><div class="stat-label">Custom (' + customMbps + ' Mbps)</div><div style="font-weight:700;margin-top:4px;color:var(--color-primary);">' + fmtTime(bits / (customMbps * 1e6)) + '</div></div>';
    }
  }

  outEl.addEventListener('click', function (e) {
    const btn = e.target && e.target.closest ? e.target.closest('[data-copy-fs]') : null;
    if (btn) TOOLJIVA_UI.copyText(btn.getAttribute('data-copy-fs'), 'Copied value');
  });

  document.querySelectorAll('[data-fs-preset]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const parts = btn.getAttribute('data-fs-preset').split(':');
      valEl.value = parts[0];
      unitEl.value = parts[1];
      calc();
    });
  });

  valEl.addEventListener('input', calc);
  unitEl.addEventListener('change', calc);
  if (mbpsEl) mbpsEl.addEventListener('input', calc);
  calc();
})();
