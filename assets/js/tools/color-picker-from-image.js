(function () {
  const fileInput = document.getElementById('cp-file');
  const sampleBtn = document.getElementById('btn-sample-img');
  const canvas = document.getElementById('cp-canvas');
  const loupe = document.getElementById('cp-loupe');
  const swatch = document.getElementById('cp-swatch');
  const hexEl = document.getElementById('cp-hex');
  const rgbEl = document.getElementById('cp-rgb');
  const hslEl = document.getElementById('cp-hsl');
  const cmykEl = document.getElementById('cp-cmyk');
  const contrastEl = document.getElementById('cp-contrast');
  const historyEl = document.getElementById('cp-history');
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  const loupeCtx = loupe ? loupe.getContext('2d') : null;

  let fullCanvas = null;
  let fullCtx = null;
  let history = [];
  let lastSrcUrl = null;

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0, l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (max === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    return 'hsl(' + Math.round(h * 360) + ', ' + Math.round(s * 100) + '%, ' + Math.round(l * 100) + '%)';
  }

  function rgbToCmyk(r, g, b) {
    const r1 = r / 255, g1 = g / 255, b1 = b / 255;
    const k = 1 - Math.max(r1, g1, b1);
    if (k >= 1) return 'cmyk(0%, 0%, 0%, 100%)';
    const c = Math.round(((1 - r1 - k) / (1 - k)) * 100);
    const m = Math.round(((1 - g1 - k) / (1 - k)) * 100);
    const y = Math.round(((1 - b1 - k) / (1 - k)) * 100);
    return 'cmyk(' + c + '%, ' + m + '%, ' + y + '%, ' + Math.round(k * 100) + '%)';
  }

  // Exact WCAG 2.1 Relative Luminance & Contrast Ratio
  function relLum(r, g, b) {
    const chan = [r, g, b].map(function (v) {
      const c = v / 255;
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * chan[0] + 0.7152 * chan[1] + 0.0722 * chan[2];
  }

  function renderWcagContrast(r, g, b) {
    if (!contrastEl) return;
    const L = relLum(r, g, b);
    const vsWhite = (1.05 / (L + 0.05)).toFixed(2);
    const vsBlack = ((L + 0.05) / 0.05).toFixed(2);
    const wPass = Number(vsWhite) >= 4.5 ? 'AA ✓' : (Number(vsWhite) >= 3 ? 'AA Large' : 'Low');
    const bPass = Number(vsBlack) >= 4.5 ? 'AA ✓' : (Number(vsBlack) >= 3 ? 'AA Large' : 'Low');
    contrastEl.innerHTML =
      '<span style="font-weight:600;color:var(--color-text-secondary);">WCAG Contrast:</span>' +
      '<span class="wcag-badge" style="background:#ffffff;color:#111827;border:1px solid var(--color-border);">vs #FFF: <strong>' + vsWhite + ':1</strong> (' + wPass + ')</span>' +
      '<span class="wcag-badge" style="background:#111827;color:#ffffff;">vs #000: <strong>' + vsBlack + ':1</strong> (' + bPass + ')</span>';
  }

  function toHex(r, g, b) {
    return '#' + [r, g, b].map(function (n) { return n.toString(16).padStart(2, '0'); }).join('').toUpperCase();
  }

  function setColorDisplay(r, g, b) {
    const hex = toHex(r, g, b);
    swatch.style.background = hex;
    hexEl.textContent = hex;
    rgbEl.textContent = 'rgb(' + r + ', ' + g + ', ' + b + ')';
    hslEl.textContent = rgbToHsl(r, g, b);
    if (cmykEl) cmykEl.textContent = rgbToCmyk(r, g, b);
    renderWcagContrast(r, g, b);
    return hex;
  }

  function applyColorHex(hex) {
    const m = hex.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
    if (m) setColorDisplay(parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16));
  }

  function renderPaletteBar() {
    if (!historyEl) return;
    historyEl.innerHTML = history.map(function (c) {
      return '<button type="button" class="chip" style="padding:4px 8px;" data-copy-swatch="' + c + '" title="Click to select & copy">' +
        '<span style="width:12px;height:12px;border-radius:3px;background:' + c + ';display:inline-block;border:1px solid var(--color-border);"></span>' +
        '<span class="font-mono" style="font-size:0.76rem;">' + c + '</span></button>';
    }).join('');
    historyEl.querySelectorAll('[data-copy-swatch]').forEach(function (b) {
      b.addEventListener('click', function () {
        const hex = b.getAttribute('data-copy-swatch');
        applyColorHex(hex);
        TOOLJIVA_UI.copyText(hex, 'HEX copied');
      });
    });
  }

  function extractDominantPalette(sampleCanvas, sampleCtx) {
    if (!sampleCtx || !sampleCanvas.width || !sampleCanvas.height) return [];
    const data = sampleCtx.getImageData(0, 0, sampleCanvas.width, sampleCanvas.height).data;
    const step = Math.max(4, Math.floor(data.length / (4 * 4000)) * 4);
    const bins = Object.create(null);
    for (let i = 0; i < data.length; i += step) {
      if (data[i + 3] < 128) continue;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
      if (!bins[key]) bins[key] = { count: 0, r: 0, g: 0, b: 0 };
      bins[key].count++; bins[key].r += r; bins[key].g += g; bins[key].b += b;
    }
    const sorted = Object.values(bins).sort(function (a, b) { return b.count - a.count; });
    const picked = [];
    for (let i = 0; i < sorted.length && picked.length < 6; i++) {
      const bin = sorted[i];
      const r = Math.round(bin.r / bin.count), g = Math.round(bin.g / bin.count), b = Math.round(bin.b / bin.count);
      const distinct = picked.every(function (p) {
        const dr = p.r - r, dg = p.g - g, db = p.b - b;
        return (dr * dr + dg * dg + db * db) > 2200;
      });
      if (distinct) picked.push({ r: r, g: g, b: b, hex: toHex(r, g, b) });
    }
    return picked.map(function (p) { return p.hex; });
  }

  function finalizeLoadedCanvas() {
    canvas.style.display = 'block';
    const palette = extractDominantPalette(canvas, ctx);
    if (palette.length) {
      history = palette;
      applyColorHex(palette[0]);
      renderPaletteBar();
    }
  }

  fileInput.addEventListener('change', function () {
    const file = fileInput.files && fileInput.files[0];
    if (!file || !file.type.startsWith('image/')) return;
    if (TOOLJIVA_UI.checkFileSize && !TOOLJIVA_UI.checkFileSize(file, 25)) return;
    if (lastSrcUrl) URL.revokeObjectURL(lastSrcUrl);
    lastSrcUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = function () { TOOLJIVA_UI.showToast('Invalid or corrupted image file.'); };
    img.onload = function () {
      const scale = Math.min(1, 640 / img.naturalWidth, 640 / img.naturalHeight);
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      if (img.naturalWidth <= 4096 && img.naturalHeight <= 4096) {
        fullCanvas = document.createElement('canvas');
        fullCanvas.width = img.naturalWidth;
        fullCanvas.height = img.naturalHeight;
        fullCtx = fullCanvas.getContext('2d', { willReadFrequently: true });
        if (fullCtx) fullCtx.drawImage(img, 0, 0);
      } else {
        fullCanvas = canvas; fullCtx = ctx;
      }
      finalizeLoadedCanvas();
    };
    img.src = lastSrcUrl;
  });

  if (sampleBtn) {
    sampleBtn.addEventListener('click', function () {
      canvas.width = 560; canvas.height = 240;
      const g = ctx.createLinearGradient(0, 0, 560, 240);
      g.addColorStop(0, '#635BFF'); g.addColorStop(0.35, '#0EA5E9'); g.addColorStop(0.7, '#10B981'); g.addColorStop(1, '#F59E0B');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 560, 240);
      fullCanvas = canvas; fullCtx = ctx;
      finalizeLoadedCanvas();
    });
  }

  canvas.addEventListener('mousemove', function (e) {
    if (!loupe || !loupeCtx || !canvas.width) return;
    const rect = canvas.getBoundingClientRect();
    const cx = Math.max(0, Math.min(canvas.width - 1, Math.floor((e.clientX - rect.left) * (canvas.width / rect.width))));
    const cy = Math.max(0, Math.min(canvas.height - 1, Math.floor((e.clientY - rect.top) * (canvas.height / rect.height))));
    loupe.style.display = 'block';
    loupeCtx.imageSmoothingEnabled = false;
    loupeCtx.clearRect(0, 0, 90, 90);
    loupeCtx.drawImage(canvas, Math.max(0, cx - 7), Math.max(0, cy - 7), 15, 15, 0, 0, 90, 90);
    loupeCtx.strokeStyle = '#ffffff';
    loupeCtx.lineWidth = 2;
    loupeCtx.strokeRect(42, 42, 6, 6);
  });
  canvas.addEventListener('mouseleave', function () { if (loupe) loupe.style.display = 'none'; });

  canvas.addEventListener('click', function (e) {
    const rect = canvas.getBoundingClientRect();
    const srcCanvas = fullCanvas || canvas;
    const srcCtx = fullCtx || ctx;
    const x = Math.max(0, Math.min(srcCanvas.width - 1, Math.floor((e.clientX - rect.left) * (srcCanvas.width / rect.width))));
    const y = Math.max(0, Math.min(srcCanvas.height - 1, Math.floor((e.clientY - rect.top) * (srcCanvas.height / rect.height))));
    const p = srcCtx.getImageData(x, y, 1, 1).data;
    const hex = setColorDisplay(p[0], p[1], p[2]);
    if (historyEl) {
      history = [hex].concat(history.filter(function (c) { return c !== hex; })).slice(0, 10);
      renderPaletteBar();
    }
  });

  renderWcagContrast(99, 91, 255);
  document.getElementById('btn-copy-hex').addEventListener('click', function () { TOOLJIVA_UI.copyText(hexEl.textContent, 'HEX copied'); });
  document.getElementById('btn-copy-rgb').addEventListener('click', function () { TOOLJIVA_UI.copyText(rgbEl.textContent, 'RGB copied'); });
  const copyHslBtn = document.getElementById('btn-copy-hsl');
  if (copyHslBtn) copyHslBtn.addEventListener('click', function () { TOOLJIVA_UI.copyText(hslEl.textContent, 'HSL copied'); });
  const copyCssBtn = document.getElementById('btn-copy-css');
  if (copyCssBtn) copyCssBtn.addEventListener('click', function () { TOOLJIVA_UI.copyText('--brand-color: ' + hexEl.textContent + ';', 'CSS variable copied'); });
})();
