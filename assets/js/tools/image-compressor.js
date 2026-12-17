(function () {
  const fileInput = document.getElementById('ic-file');
  const formatSel = document.getElementById('ic-format');
  const qualityInput = document.getElementById('ic-quality');
  const qualityVal = document.getElementById('ic-quality-val');
  const maxWidthInput = document.getElementById('ic-maxwidth');
  const targetKbEl = document.getElementById('ic-target-kb');
  const fitBtn = document.getElementById('btn-fit-size');
  const compareEl = document.getElementById('ic-format-compare');
  const previewOrig = document.getElementById('ic-preview-orig');
  const previewComp = document.getElementById('ic-preview-comp');
  const viewSideBtn = document.getElementById('ic-view-side');
  const viewSplitBtn = document.getElementById('ic-view-split');
  const sidePanes = document.getElementById('ic-side-panes');
  const splitPanel = document.getElementById('ic-split-panel');
  const splitOrig = document.getElementById('ic-split-orig');
  const splitComp = document.getElementById('ic-split-comp');
  const splitOverlay = document.getElementById('ic-split-overlay');
  const splitDivider = document.getElementById('ic-split-divider');
  const splitRange = document.getElementById('ic-split-range');
  const sampleBtn = document.getElementById('btn-sample-img');
  const batchWrap = document.getElementById('ic-batch-wrap');
  const batchCountEl = document.getElementById('ic-batch-count');
  const batchListEl = document.getElementById('ic-batch-list');
  const dlAllBtn = document.getElementById('btn-ic-dl-all');
  const clearQBtn = document.getElementById('btn-ic-clear-q');
  const statsEl = document.getElementById('ic-stats');
  const barEl = document.getElementById('ic-savings-bar');
  const statusEl = document.getElementById('tool-status');
  const downloadBtn = document.getElementById('btn-download');

  let loadedImg = null;
  let origFile = null;
  let compressedBlob = null;
  let lastOrigUrl = null;
  let lastCompUrl = null;
  let batchItems = [];

  function fmtBytes(b) {
    if (b < 1024) return b + ' B';
    if (b < 1048576) return (b / 1024).toFixed(1) + ' KB';
    return (b / 1048576).toFixed(2) + ' MB';
  }

  function drawStepped(img, targetW, targetH, bgWhite) {
    let curSrc = img;
    let cw = img.naturalWidth;
    let ch = img.naturalHeight;
    while (cw * 0.5 >= targetW && ch * 0.5 >= targetH && cw > 2 && ch > 2) {
      const nw = Math.max(targetW, Math.round(cw * 0.5));
      const nh = Math.max(targetH, Math.round(ch * 0.5));
      const step = document.createElement('canvas');
      step.width = nw;
      step.height = nh;
      const sctx = step.getContext('2d');
      if (sctx) { sctx.imageSmoothingEnabled = true; sctx.imageSmoothingQuality = 'high'; sctx.drawImage(curSrc, 0, 0, nw, nh); }
      curSrc = step;
      cw = nw; ch = nh;
    }
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (bgWhite) { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, targetW, targetH); }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(curSrc, 0, 0, targetW, targetH);
    return canvas;
  }

  function targetDims() {
    const maxW = Math.min(8192, Math.max(0, parseInt(maxWidthInput.value, 10) || 0));
    let w = loadedImg.naturalWidth;
    let h = loadedImg.naturalHeight;
    if (maxW > 0 && w > maxW) { h = Math.max(1, Math.round((h * maxW) / w)); w = maxW; }
    if (w > 8192 || h > 8192) {
      const scale = Math.min(8192 / w, 8192 / h);
      w = Math.max(1, Math.round(w * scale));
      h = Math.max(1, Math.round(h * scale));
    }
    return { w: w, h: h };
  }

  function encodeBlob(canvas, mime, q) {
    return new Promise(function (resolve) {
      canvas.toBlob(function (b) { resolve(b); }, mime, q);
    });
  }

  async function renderFormatBenchmarks(w, h, q) {
    if (!compareEl || !loadedImg || !origFile) return;
    const mimes = [
      { mime: 'image/webp', label: 'WebP' },
      { mime: 'image/jpeg', label: 'JPEG' },
      { mime: 'image/png', label: 'PNG' }
    ];
    const results = await Promise.all(mimes.map(async function (item) {
      const cv = drawStepped(loadedImg, w, h, item.mime === 'image/jpeg');
      const b = await encodeBlob(cv, item.mime, q);
      return { mime: item.mime, label: item.label, size: b ? b.size : 0 };
    }));
    compareEl.innerHTML = results.map(function (r) {
      const active = r.mime === formatSel.value;
      const pct = origFile.size > 0 ? Math.round(((origFile.size - r.size) / origFile.size) * 100) : 0;
      return '<button type="button" class="stat-card" data-switch-fmt="' + r.mime + '" style="text-align:left;cursor:pointer;' + (active ? 'border-color:var(--color-primary);background:var(--color-primary-soft);' : '') + '">' +
        '<div class="stat-label">' + r.label + (active ? ' (Selected)' : '') + '</div>' +
        '<div class="font-mono" style="font-size:1rem;font-weight:700;margin-top:2px;">' + fmtBytes(r.size) + '</div>' +
        '<div style="font-size:0.74rem;color:' + (pct >= 0 ? 'var(--color-success)' : 'var(--color-warning)') + ';">' + (pct >= 0 ? '-' + pct + '%' : '+' + Math.abs(pct) + '%') + '</div></button>';
    }).join('');
    compareEl.querySelectorAll('[data-switch-fmt]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        formatSel.value = btn.getAttribute('data-switch-fmt');
        compress();
      });
    });
  }

  function compress() {
    if (!loadedImg || !origFile) return;
    const quality = (parseInt(qualityInput.value, 10) || 80) / 100;
    qualityVal.textContent = Math.round(quality * 100) + '%';
    const d = targetDims();
    const canvas = drawStepped(loadedImg, d.w, d.h, formatSel.value === 'image/jpeg');

    canvas.toBlob(function (blob) {
      if (!blob) {
        TOOLJIVA_UI.setStatus(statusEl, 'error', 'Browser failed to encode this image format.');
        return;
      }
      compressedBlob = blob;
      if (lastCompUrl) URL.revokeObjectURL(lastCompUrl);
      lastCompUrl = URL.createObjectURL(blob);
      previewComp.src = lastCompUrl;
      previewComp.style.display = 'block';
      if (splitComp) splitComp.src = lastCompUrl;
      if (splitPanel && viewSplitBtn && viewSplitBtn.classList.contains('active')) splitPanel.style.display = 'block';
      const saved = origFile.size - blob.size;
      const pct = origFile.size > 0 ? ((saved / origFile.size) * 100) : 0;
      if (barEl) barEl.style.width = saved > 0 ? Math.min(100, Math.round(pct)) + '%' : '0%';
      statsEl.innerHTML =
        '<div class="stat-card"><div class="stat-value">' + fmtBytes(origFile.size) + '</div><div class="stat-label">Original Size</div></div>' +
        '<div class="stat-card"><div class="stat-value">' + fmtBytes(blob.size) + '</div><div class="stat-label">Compressed Size</div></div>' +
        '<div class="stat-card"><div class="stat-value" style="color:' + (saved >= 0 ? 'var(--color-success)' : 'var(--color-warning)') + '">' + (saved >= 0 ? '-' : '+') + Math.abs(pct).toFixed(1) + '%</div><div class="stat-label">Size Change</div></div>' +
        '<div class="stat-card"><div class="stat-value">' + d.w + '×' + d.h + '</div><div class="stat-label">Dimensions</div></div>';
      downloadBtn.disabled = false;
      const hint = saved < 0 && formatSel.value === 'image/png' ? ' Tip: pick WebP or JPEG below for lossy compression.' : '';
      TOOLJIVA_UI.setStatus(statusEl, 'success', 'Image compressed locally with multi-step filtering.' + hint);
      renderFormatBenchmarks(d.w, d.h, quality);
    }, formatSel.value, quality);
  }

  // Binary search best quality percentage to hit target max KB in WebP/JPEG
  async function fitToTargetKb() {
    if (!loadedImg || !origFile) { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Choose an image first.'); return; }
    const kb = parseInt(targetKbEl ? targetKbEl.value : '', 10);
    if (!Number.isFinite(kb) || kb < 5) { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Enter a target size of at least 5 KB.'); return; }
    if (formatSel.value === 'image/png') formatSel.value = 'image/webp';
    const targetBytes = kb * 1024;
    const d = targetDims();
    const cv = drawStepped(loadedImg, d.w, d.h, formatSel.value === 'image/jpeg');
    let lo = 10, hi = 100, bestQ = 10;
    for (let step = 0; step < 7; step++) {
      const mid = Math.round((lo + hi) / 2);
      const b = await encodeBlob(cv, formatSel.value, mid / 100);
      if (b && b.size <= targetBytes) { bestQ = mid; lo = mid + 1; }
      else hi = mid - 1;
    }
    qualityInput.value = String(bestQ);
    compress();
  }

  document.querySelectorAll('[data-q-preset]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      qualityInput.value = btn.getAttribute('data-q-preset');
      qualityVal.textContent = qualityInput.value + '%';
      if (loadedImg) compress();
    });
  });
  if (fitBtn) fitBtn.addEventListener('click', fitToTargetKb);

  function setPreviewMode(mode) {
    if (viewSideBtn && viewSplitBtn) {
      viewSideBtn.classList.toggle('active', mode === 'side');
      viewSideBtn.setAttribute('aria-selected', mode === 'side' ? 'true' : 'false');
      viewSplitBtn.classList.toggle('active', mode === 'split');
      viewSplitBtn.setAttribute('aria-selected', mode === 'split' ? 'true' : 'false');
    }
    if (sidePanes) sidePanes.style.display = mode === 'side' ? '' : 'none';
    if (splitPanel) splitPanel.style.display = mode === 'split' && loadedImg ? 'block' : 'none';
  }

  function loadImageFile(file) {
    if (!file || !file.type || !file.type.startsWith('image/')) {
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Please select a valid image file (JPEG, PNG, or WebP).');
      return;
    }
    if (TOOLJIVA_UI.checkFileSize && !TOOLJIVA_UI.checkFileSize(file, 25, statusEl)) return;
    origFile = file;
    if (lastOrigUrl) URL.revokeObjectURL(lastOrigUrl);
    lastOrigUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onerror = function () { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Invalid or corrupted image file.'); };
    img.onload = function () {
      loadedImg = img;
      previewOrig.src = lastOrigUrl;
      previewOrig.style.display = 'block';
      if (splitOrig) splitOrig.src = lastOrigUrl;
      compress();
    };
    img.src = lastOrigUrl;
  }

  if (viewSideBtn) viewSideBtn.addEventListener('click', function () { setPreviewMode('side'); });
  if (viewSplitBtn) viewSplitBtn.addEventListener('click', function () { setPreviewMode('split'); });
  if (splitRange) {
    splitRange.addEventListener('input', function () {
      const pct = splitRange.value + '%';
      if (splitOverlay) splitOverlay.style.width = pct;
      if (splitDivider) splitDivider.style.left = pct;
    });
  }

  if (sampleBtn) {
    sampleBtn.addEventListener('click', function () {
      const cv = document.createElement('canvas');
      cv.width = 960; cv.height = 600;
      const ctx = cv.getContext('2d');
      if (!ctx) return;
      const g = ctx.createLinearGradient(0, 0, 960, 600);
      g.addColorStop(0, '#635BFF'); g.addColorStop(0.5, '#0ea5e9'); g.addColorStop(1, '#10b981');
      ctx.fillStyle = g; ctx.fillRect(0, 0, 960, 600);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath(); ctx.arc(280, 300, 160, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 48px sans-serif';
      ctx.fillText('ToolJiva Image Compression', 140, 315);
      cv.toBlob(function (blob) {
        if (blob) loadImageFile(new File([blob], 'sample-banner.png', { type: 'image/png' }));
      }, 'image/png');
    });
  }

  function clearBatchQueue() {
    batchItems.forEach(function (item) { if (item.url) URL.revokeObjectURL(item.url); });
    batchItems = [];
    if (batchWrap) batchWrap.style.display = 'none';
    if (batchListEl) batchListEl.innerHTML = '';
    if (batchCountEl) batchCountEl.textContent = '0';
  }

  function renderBatchQueue() {
    if (!batchWrap || !batchListEl) return;
    if (!batchItems.length) { clearBatchQueue(); return; }
    batchWrap.style.display = 'block';
    if (batchCountEl) batchCountEl.textContent = String(batchItems.length);
    batchListEl.innerHTML = batchItems.map(function (item, idx) {
      const saved = item.blob ? item.file.size - item.blob.size : 0;
      const pct = item.blob && item.file.size ? ((saved / item.file.size) * 100).toFixed(1) : '0.0';
      const meta = item.error
        ? '<span style="color:var(--color-error);">' + item.error + '</span>'
        : item.blob
          ? fmtBytes(item.file.size) + ' → <strong>' + fmtBytes(item.blob.size) + '</strong> (' + (saved >= 0 ? '-' : '+') + Math.abs(parseFloat(pct)).toFixed(1) + '%)'
          : 'Processing…';
      return '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;border:1px solid var(--color-border);border-radius:var(--radius-sm);background:var(--color-surface);flex-wrap:wrap;">' +
        '<div style="min-width:180px;flex:1;"><div class="font-mono" style="font-size:0.82rem;font-weight:600;word-break:break-all;">' + item.file.name.replace(/[<>&"]/g, '') + '</div>' +
        '<div style="font-size:0.78rem;color:var(--color-text-secondary);">' + meta + '</div></div>' +
        '<div style="display:inline-flex;gap:6px;">' +
        (item.blob ? '<button class="btn btn-secondary btn-sm" type="button" data-q-dl="' + idx + '">Download</button>' : '') +
        '<button class="btn btn-danger-ghost btn-sm" type="button" data-q-rm="' + idx + '">Remove</button></div></div>';
    }).join('');
  }

  async function processBatchFiles(fileList) {
    const files = Array.from(fileList || []).slice(0, 20);
    if (!files.length) return;
    if (files.length === 1 && !batchItems.length) { loadImageFile(files[0]); return; }
    const quality = (parseInt(qualityInput.value, 10) || 80) / 100;
    const mime = formatSel.value;
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      const entry = { file: f, blob: null, url: null, error: '' };
      batchItems.push(entry);
      renderBatchQueue();
      if (!f.type || !f.type.startsWith('image/')) { entry.error = 'Unsupported file type'; renderBatchQueue(); continue; }
      if (f.size > 25 * 1024 * 1024) { entry.error = 'Exceeds 25 MB limit'; renderBatchQueue(); continue; }
      try {
        const tmpUrl = URL.createObjectURL(f);
        const img = await new Promise(function (res, rej) {
          const im = new Image();
          im.onload = function () { res(im); };
          im.onerror = function () { rej(new Error('Corrupted image')); };
          im.src = tmpUrl;
        });
        URL.revokeObjectURL(tmpUrl);
        const maxW = Math.min(8192, Math.max(0, parseInt(maxWidthInput.value, 10) || 0));
        let w = img.naturalWidth, h = img.naturalHeight;
        if (maxW > 0 && w > maxW) { h = Math.max(1, Math.round((h * maxW) / w)); w = maxW; }
        const cv = drawStepped(img, w, h, mime === 'image/jpeg');
        const blob = await encodeBlob(cv, mime, quality);
        if (!blob) entry.error = 'Encode failed';
        else { entry.blob = blob; entry.url = URL.createObjectURL(blob); }
      } catch (err) {
        entry.error = err.message || 'Load error';
      }
      renderBatchQueue();
    }
    if (!loadedImg && files[0] && files[0].type && files[0].type.startsWith('image/')) loadImageFile(files[0]);
    TOOLJIVA_UI.setStatus(statusEl, 'success', 'Batch processed ' + batchItems.length + ' image(s) locally.');
  }

  if (batchListEl) {
    batchListEl.addEventListener('click', function (e) {
      const dl = e.target && e.target.closest ? e.target.closest('[data-q-dl]') : null;
      const rm = e.target && e.target.closest ? e.target.closest('[data-q-rm]') : null;
      if (dl) {
        const item = batchItems[parseInt(dl.getAttribute('data-q-dl'), 10)];
        if (item && item.blob) {
          const ext = formatSel.value === 'image/webp' ? 'webp' : formatSel.value === 'image/png' ? 'png' : 'jpg';
          const a = document.createElement('a');
          a.href = item.url;
          a.download = item.file.name.replace(/\.[^.]+$/, '') + '-compressed.' + ext;
          document.body.appendChild(a); a.click(); a.remove();
        }
      } else if (rm) {
        const idx = parseInt(rm.getAttribute('data-q-rm'), 10);
        if (batchItems[idx] && batchItems[idx].url) URL.revokeObjectURL(batchItems[idx].url);
        batchItems.splice(idx, 1);
        renderBatchQueue();
      }
    });
  }
  if (clearQBtn) clearQBtn.addEventListener('click', clearBatchQueue);
  if (dlAllBtn) dlAllBtn.addEventListener('click', function () {
    const ext = formatSel.value === 'image/webp' ? 'webp' : formatSel.value === 'image/png' ? 'png' : 'jpg';
    let count = 0;
    batchItems.forEach(function (item) {
      if (item.blob && item.url) {
        count++;
        const a = document.createElement('a');
        a.href = item.url;
        a.download = item.file.name.replace(/\.[^.]+$/, '') + '-compressed.' + ext;
        document.body.appendChild(a); a.click(); a.remove();
      }
    });
    if (count) TOOLJIVA_UI.showToast('Downloading ' + count + ' compressed image(s)');
  });

  fileInput.addEventListener('change', function () {
    if (fileInput.files && fileInput.files.length > 1) processBatchFiles(fileInput.files);
    else if (fileInput.files && fileInput.files[0]) loadImageFile(fileInput.files[0]);
  });

  qualityInput.addEventListener('input', function () {
    qualityVal.textContent = qualityInput.value + '%';
    if (loadedImg) compress();
  });
  formatSel.addEventListener('change', function () { if (loadedImg) compress(); });
  maxWidthInput.addEventListener('change', function () { if (loadedImg) compress(); });

  downloadBtn.addEventListener('click', function () {
    if (!compressedBlob) return;
    const ext = formatSel.value === 'image/webp' ? 'webp' : formatSel.value === 'image/png' ? 'png' : 'jpg';
    const base = (origFile && origFile.name ? origFile.name.replace(/\.[^.]+$/, '') : 'compressed');
    const url = URL.createObjectURL(compressedBlob);
    const a = document.createElement('a');
    a.href = url;
    a.download = base + '-compressed.' + ext;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    TOOLJIVA_UI.showToast('Downloaded compressed image');
  });
})();
