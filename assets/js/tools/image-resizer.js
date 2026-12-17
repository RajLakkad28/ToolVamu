(function () {
  const fileInput = document.getElementById('ir-file');
  const wInput = document.getElementById('ir-width');
  const hInput = document.getElementById('ir-height');
  const fitSel = document.getElementById('ir-fit');
  const formatSel = document.getElementById('ir-format');
  const lockChk = document.getElementById('ir-lock');
  const qInput = document.getElementById('ir-quality');
  const qVal = document.getElementById('ir-quality-val');
  const preview = document.getElementById('ir-preview');
  const batchWrap = document.getElementById('ir-batch-wrap');
  const batchCountEl = document.getElementById('ir-batch-count');
  const batchListEl = document.getElementById('ir-batch-list');
  const dlAllBtn = document.getElementById('btn-ir-dl-all');
  const clearQBtn = document.getElementById('btn-ir-clear-q');
  const statusEl = document.getElementById('tool-status');
  const dlBtn = document.getElementById('btn-download');

  const MAX_DIM = 8192;
  let img = null;
  let origFileSize = 0;
  let ratio = 1;
  let blobOut = null;
  let lastSrcUrl = null;
  let lastOutUrl = null;
  let batchItems = [];

  function fmtSize(b) {
    return b >= 1048576 ? (b / 1048576).toFixed(2) + ' MB' : (b / 1024).toFixed(1) + ' KB';
  }

  function stepDownSource(sourceImg, dstW, dstH) {
    let cur = sourceImg;
    let cw = sourceImg.naturalWidth, ch = sourceImg.naturalHeight;
    while (cw * 0.5 >= dstW && ch * 0.5 >= dstH && cw > 2 && ch > 2) {
      const nw = Math.max(dstW, Math.round(cw * 0.5));
      const nh = Math.max(dstH, Math.round(ch * 0.5));
      const step = document.createElement('canvas');
      step.width = nw; step.height = nh;
      const sctx = step.getContext('2d');
      if (sctx) { sctx.imageSmoothingEnabled = true; sctx.imageSmoothingQuality = 'high'; sctx.drawImage(cur, 0, 0, nw, nh); }
      cur = step; cw = nw; ch = nh;
    }
    return cur;
  }

  function render() {
    if (!img) { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Choose an image file first.'); return; }
    const w = parseInt(wInput.value, 10);
    const h = parseInt(hInput.value, 10);
    if (!Number.isFinite(w) || !Number.isFinite(h) || w < 1 || h < 1) {
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Width and height must both be at least 1 px.');
      return;
    }
    if (w > MAX_DIM || h > MAX_DIM) {
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Max supported dimension is ' + MAX_DIM.toLocaleString() + ' px per side.');
      return;
    }
    const mime = formatSel ? formatSel.value : 'image/png';
    const fit = fitSel ? fitSel.value : 'stretch';
    const q = qInput ? ((parseInt(qInput.value, 10) || 92) / 100) : 0.92;
    if (qVal) qVal.textContent = Math.round(q * 100) + '%';

    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (mime === 'image/jpeg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h); }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    const sw = img.naturalWidth, sh = img.naturalHeight;
    if (fit === 'cover') {
      const scale = Math.max(w / sw, h / sh);
      const cw = Math.round(w / scale), ch = Math.round(h / scale);
      const sx = Math.round((sw - cw) / 2), sy = Math.round((sh - ch) / 2);
      ctx.drawImage(img, sx, sy, cw, ch, 0, 0, w, h);
    } else if (fit === 'contain') {
      const scale = Math.min(w / sw, h / sh);
      const dw = Math.max(1, Math.round(sw * scale)), dh = Math.max(1, Math.round(sh * scale));
      const dx = Math.round((w - dw) / 2), dy = Math.round((h - dh) / 2);
      const src = stepDownSource(img, dw, dh);
      ctx.drawImage(src, dx, dy, dw, dh);
    } else {
      const src = stepDownSource(img, w, h);
      ctx.drawImage(src, 0, 0, w, h);
    }

    canvas.toBlob(function (b) {
      if (!b) { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Failed to export resized image.'); return; }
      blobOut = b;
      if (lastOutUrl) URL.revokeObjectURL(lastOutUrl);
      lastOutUrl = URL.createObjectURL(b);
      preview.src = lastOutUrl;
      preview.style.display = 'block';
      dlBtn.disabled = false;
      const origInfo = sw + '×' + sh + (origFileSize ? ' (' + fmtSize(origFileSize) + ')' : '');
      TOOLJIVA_UI.setStatus(statusEl, 'success', 'Original: ' + origInfo + ' → Resized (' + fit + '): ' + w + '×' + h + ' px (' + fmtSize(b.size) + ').');
    }, mime, q);
  }

  document.querySelectorAll('[data-preset-size]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const parts = btn.getAttribute('data-preset-size').split('x').map(Number);
      wInput.value = parts[0];
      hInput.value = parts[1] || (img ? Math.max(1, Math.round(parts[0] / ratio)) : parts[0]);
      if (img) render();
    });
  });

  document.querySelectorAll('[data-scale-pct]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (!img) { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Choose an image file first.'); return; }
      const pct = Number(btn.getAttribute('data-scale-pct')) / 100;
      wInput.value = Math.max(1, Math.min(MAX_DIM, Math.round(img.naturalWidth * pct)));
      hInput.value = Math.max(1, Math.min(MAX_DIM, Math.round(img.naturalHeight * pct)));
      render();
    });
  });

  function loadSingle(file) {
    if (!file || !file.type || !file.type.startsWith('image/')) {
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Please select a valid image file (PNG, JPEG, WebP, GIF, or SVG).');
      return;
    }
    if (TOOLJIVA_UI.checkFileSize && !TOOLJIVA_UI.checkFileSize(file, 25, statusEl)) return;
    origFileSize = file.size;
    if (lastSrcUrl) URL.revokeObjectURL(lastSrcUrl);
    lastSrcUrl = URL.createObjectURL(file);
    const i = new Image();
    i.onerror = function () { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Invalid or corrupted image file.'); };
    i.onload = function () {
      img = i;
      ratio = i.naturalWidth / i.naturalHeight;
      let initW = i.naturalWidth, initH = i.naturalHeight;
      if (initW > MAX_DIM || initH > MAX_DIM) {
        const scale = Math.min(MAX_DIM / initW, MAX_DIM / initH);
        initW = Math.max(1, Math.round(initW * scale));
        initH = Math.max(1, Math.round(initH * scale));
      }
      if (!wInput.value) wInput.value = initW;
      if (!hInput.value) hInput.value = initH;
      render();
    };
    i.src = lastSrcUrl;
  }

  function clearBatch() {
    batchItems.forEach(function (it) { if (it.url) URL.revokeObjectURL(it.url); });
    batchItems = [];
    if (batchWrap) batchWrap.style.display = 'none';
    if (batchListEl) batchListEl.innerHTML = '';
    if (batchCountEl) batchCountEl.textContent = '0';
  }

  function renderBatch() {
    if (!batchWrap || !batchListEl) return;
    if (!batchItems.length) { clearBatch(); return; }
    batchWrap.style.display = 'block';
    if (batchCountEl) batchCountEl.textContent = String(batchItems.length);
    batchListEl.innerHTML = batchItems.map(function (it, idx) {
      const info = it.error
        ? '<span style="color:var(--color-error);">' + it.error + '</span>'
        : it.blob ? it.dims + ' · <strong>' + fmtSize(it.blob.size) + '</strong>' : 'Resizing…';
      return '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;border:1px solid var(--color-border);border-radius:var(--radius-sm);background:var(--color-surface);flex-wrap:wrap;">' +
        '<div><div class="font-mono" style="font-size:0.82rem;font-weight:600;">' + it.file.name.replace(/[<>&"]/g, '') + '</div>' +
        '<div style="font-size:0.78rem;color:var(--color-text-secondary);">' + info + '</div></div>' +
        '<div style="display:inline-flex;gap:6px;">' +
        (it.blob ? '<button class="btn btn-secondary btn-sm" type="button" data-ir-dl="' + idx + '">Download</button>' : '') +
        '<button class="btn btn-danger-ghost btn-sm" type="button" data-ir-rm="' + idx + '">Remove</button></div></div>';
    }).join('');
  }

  async function processBatch(files) {
    const list = Array.from(files || []).slice(0, 20);
    if (!list.length) return;
    if (list.length === 1 && !batchItems.length) { loadSingle(list[0]); return; }
    const mime = formatSel ? formatSel.value : 'image/png';
    const q = qInput ? ((parseInt(qInput.value, 10) || 92) / 100) : 0.92;
    for (let k = 0; k < list.length; k++) {
      const f = list[k];
      const entry = { file: f, blob: null, url: null, dims: '', error: '' };
      batchItems.push(entry);
      renderBatch();
      if (!f.type || !f.type.startsWith('image/')) { entry.error = 'Unsupported file'; renderBatch(); continue; }
      try {
        const tmp = URL.createObjectURL(f);
        const im = await new Promise(function (res, rej) {
          const i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { rej(new Error('Invalid image')); }; i.src = tmp;
        });
        URL.revokeObjectURL(tmp);
        let tw = parseInt(wInput.value, 10) || im.naturalWidth;
        let th = parseInt(hInput.value, 10) || Math.max(1, Math.round(tw / (im.naturalWidth / im.naturalHeight)));
        tw = Math.min(MAX_DIM, Math.max(1, tw));
        th = Math.min(MAX_DIM, Math.max(1, th));
        const cv = document.createElement('canvas');
        cv.width = tw; cv.height = th;
        const ctx = cv.getContext('2d');
        if (mime === 'image/jpeg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, tw, th); }
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(stepDownSource(im, tw, th), 0, 0, tw, th);
        const blob = await new Promise(function (res) { cv.toBlob(res, mime, q); });
        if (!blob) entry.error = 'Resize failed';
        else { entry.blob = blob; entry.url = URL.createObjectURL(blob); entry.dims = tw + '×' + th; }
      } catch (err) { entry.error = err.message || 'Load error'; }
      renderBatch();
    }
    if (!img && list[0] && list[0].type && list[0].type.startsWith('image/')) loadSingle(list[0]);
    TOOLJIVA_UI.setStatus(statusEl, 'success', 'Batch resized ' + batchItems.length + ' image(s).');
  }

  if (batchListEl) {
    batchListEl.addEventListener('click', function (e) {
      const dl = e.target && e.target.closest ? e.target.closest('[data-ir-dl]') : null;
      const rm = e.target && e.target.closest ? e.target.closest('[data-ir-rm]') : null;
      const mime = formatSel ? formatSel.value : 'image/png';
      const ext = mime === 'image/webp' ? 'webp' : mime === 'image/jpeg' ? 'jpg' : 'png';
      if (dl) {
        const it = batchItems[parseInt(dl.getAttribute('data-ir-dl'), 10)];
        if (it && it.blob) {
          const a = document.createElement('a'); a.href = it.url; a.download = it.file.name.replace(/\.[^.]+$/, '') + '-' + it.dims + '.' + ext;
          document.body.appendChild(a); a.click(); a.remove();
        }
      } else if (rm) {
        const idx = parseInt(rm.getAttribute('data-ir-rm'), 10);
        if (batchItems[idx] && batchItems[idx].url) URL.revokeObjectURL(batchItems[idx].url);
        batchItems.splice(idx, 1);
        renderBatch();
      }
    });
  }
  if (clearQBtn) clearQBtn.addEventListener('click', clearBatch);
  if (dlAllBtn) dlAllBtn.addEventListener('click', function () {
    const mime = formatSel ? formatSel.value : 'image/png';
    const ext = mime === 'image/webp' ? 'webp' : mime === 'image/jpeg' ? 'jpg' : 'png';
    let n = 0;
    batchItems.forEach(function (it) {
      if (it.blob && it.url) {
        n++;
        const a = document.createElement('a'); a.href = it.url; a.download = it.file.name.replace(/\.[^.]+$/, '') + '-' + it.dims + '.' + ext;
        document.body.appendChild(a); a.click(); a.remove();
      }
    });
    if (n) TOOLJIVA_UI.showToast('Downloading ' + n + ' resized image(s)');
  });

  fileInput.addEventListener('change', function () {
    if (fileInput.files && fileInput.files.length > 1) processBatch(fileInput.files);
    else if (fileInput.files && fileInput.files[0]) loadSingle(fileInput.files[0]);
  });

  wInput.addEventListener('input', function () {
    if (lockChk.checked && img && wInput.value) {
      const val = parseInt(wInput.value, 10);
      if (Number.isFinite(val) && val > 0) hInput.value = Math.max(1, Math.round(val / ratio));
    }
  });
  hInput.addEventListener('input', function () {
    if (lockChk.checked && img && hInput.value) {
      const val = parseInt(hInput.value, 10);
      if (Number.isFinite(val) && val > 0) wInput.value = Math.max(1, Math.round(val * ratio));
    }
  });
  if (fitSel) fitSel.addEventListener('change', function () { if (img) render(); });
  if (formatSel) formatSel.addEventListener('change', function () { if (img) render(); });
  if (qInput) qInput.addEventListener('input', function () { if (qVal) qVal.textContent = qInput.value + '%'; if (img) render(); });
  document.getElementById('btn-resize').addEventListener('click', render);
  dlBtn.addEventListener('click', function () {
    if (!blobOut) return;
    const mime = formatSel ? formatSel.value : 'image/png';
    const ext = mime === 'image/webp' ? 'webp' : mime === 'image/jpeg' ? 'jpg' : 'png';
    const url = URL.createObjectURL(blobOut);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'resized-' + (wInput.value || 'image') + 'x' + (hInput.value || '') + '.' + ext;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    TOOLJIVA_UI.showToast('Downloaded resized image');
  });
})();
