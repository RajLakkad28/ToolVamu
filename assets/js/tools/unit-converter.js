(function () {
  const catSel = document.getElementById('uc-cat');
  const valEl = document.getElementById('uc-val');
  const fromSel = document.getElementById('uc-from');
  const toSel = document.getElementById('uc-to');
  const outEl = document.getElementById('uc-out');
  const allEl = document.getElementById('uc-all');

  // Exact international NIST / SI conversion constants
  const GROUPS = {
    length: { m: 1, km: 1000, cm: 0.01, mm: 0.001, mi: 1609.344, yd: 0.9144, ft: 0.3048, in: 0.0254 },
    weight: { kg: 1, g: 0.001, mg: 1e-6, lb: 0.45359237, oz: 0.028349523125, 'metric ton': 1000 },
    speed: { 'm/s': 1, 'km/h': 1 / 3.6, mph: 0.44704, knot: 1852 / 3600, 'ft/s': 0.3048 },
    temperature: { C: 1, F: 1, K: 1 },
    area: { 'm²': 1, 'km²': 1e6, ha: 10000, acre: 4046.8564224, 'sq mi': 2589988.110336, 'sq yd': 0.83612736, 'sq ft': 0.09290304, 'sq in': 0.00064516 },
    volume: { L: 1, mL: 0.001, 'm³': 1000, 'gal (US)': 3.785411784, 'qt (US)': 0.946352946, 'pt (US)': 0.473176473, 'cup (US)': 0.2365882365, 'fl oz (US)': 0.0295735295625 },
    time: { s: 1, ms: 0.001, min: 60, hr: 3600, day: 86400, week: 604800, 'year (365d)': 31536000 },
    pressure: { Pa: 1, kPa: 1000, bar: 100000, atm: 101325, psi: 6894.757293168, mmHg: 133.322387415 }
  };

  function cleanNumber(n) {
    if (Math.abs(n) < 1e-14) return '0';
    return Number(n.toPrecision(10)).toString();
  }

  function convertSingle(cat, f, t, val) {
    if (cat === 'temperature') {
      const c = f === 'C' ? val : f === 'F' ? (val - 32) * (5 / 9) : val - 273.15;
      return t === 'C' ? c : t === 'F' ? (c * 9 / 5) + 32 : c + 273.15;
    }
    return f === t ? val : (val * GROUPS[cat][f]) / GROUPS[cat][t];
  }

  function populate() {
    const keys = Object.keys(GROUPS[catSel.value]);
    fromSel.innerHTML = keys.map(function (k) { return '<option value="' + k + '">' + k + '</option>'; }).join('');
    toSel.innerHTML = keys.map(function (k, i) { return '<option value="' + k + '"' + (i === 1 ? ' selected' : '') + '>' + k + '</option>'; }).join('');
    calc();
  }

  function calc() {
    const raw = valEl.value.trim();
    const val = raw === '' ? 0 : Number(raw);
    if (!Number.isFinite(val)) {
      outEl.textContent = 'Invalid number';
      if (allEl) allEl.innerHTML = '';
      return;
    }
    const cat = catSel.value;
    const f = fromSel.value;
    const t = toSel.value;
    if (cat === 'temperature') {
      const c = f === 'C' ? val : f === 'F' ? (val - 32) * (5 / 9) : val - 273.15;
      if (c < -273.15) {
        outEl.textContent = 'Below absolute zero (-273.15 °C)';
        if (allEl) allEl.innerHTML = '';
        return;
      }
    } else if (val < 0) {
      outEl.textContent = 'Enter a non-negative value';
      if (allEl) allEl.innerHTML = '';
      return;
    }
    const res = convertSingle(cat, f, t, val);
    outEl.textContent = cleanNumber(res) + ' ' + t;
    if (allEl) {
      const keys = Object.keys(GROUPS[cat]);
      allEl.innerHTML = keys.map(function (u) {
        const vStr = cleanNumber(convertSingle(cat, f, u, val));
        return '<button type="button" class="stat-card" data-copy-uc="' + vStr + ' ' + u + '" style="text-align:left;cursor:pointer;' + (u === t ? 'border-color:var(--color-primary);' : '') + '" title="Click to copy">' +
          '<div class="stat-label">' + u + '</div>' +
          '<div class="font-mono" style="font-size:1rem;font-weight:700;margin-top:4px;">' + vStr + '</div></button>';
      }).join('');
    }
  }

  if (allEl) {
    allEl.addEventListener('click', function (e) {
      const card = e.target && e.target.closest ? e.target.closest('[data-copy-uc]') : null;
      if (card) TOOLJIVA_UI.copyText(card.getAttribute('data-copy-uc'), 'Converted value copied');
    });
  }

  catSel.addEventListener('change', populate);
  valEl.addEventListener('input', calc);
  fromSel.addEventListener('change', calc);
  toSel.addEventListener('change', calc);
  document.getElementById('btn-copy').addEventListener('click', function () { TOOLJIVA_UI.copyText(outEl.textContent, 'Result copied'); });
  const swapBtn = document.getElementById('btn-swap-units');
  if (swapBtn) {
    swapBtn.addEventListener('click', function () {
      const tmp = fromSel.value; fromSel.value = toSel.value; toSel.value = tmp; calc();
    });
  }
  populate();
})();
