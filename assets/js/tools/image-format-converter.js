(function () {
  const fileInput = document.getElementById('ifc-file');
  const formatSel = document.getElementById('ifc-format');
  const bgInput = document.getElementById('ifc-bg');
  const qualityInput = document.getElementById('ifc-quality');
  const qualityVal = document.getElementById('ifc-quality-val');
  const compareEl = document.getElementById('ifc-compare');
  const batchWrap = document.getElementById('ifc-batch-wrap');
  const batchCountEl = document.getElementById('ifc-batch-count');
  const batchListEl = document.getElementById('ifc-batch-list');
  const dlAllBtn = document.getElementById('btn-ifc-dl-all');
  const clearQBtn = document.getElementById('btn-ifc-clear-q');
  const preview = document.getElementById('ifc-preview');
  const statusEl = document.getElementById('tool-status');
  const dlBtn = document.getElementById('btn-download');

  let img = null;
  let origName = 'converted';
  let origSize = 0;
  let blobOut = null;
  let lastSrcUrl = null;
  let lastOutUrl = null;
  let batchItems = [];

  function renderCanvasForMime(mime) {
    let cw = img.naturalWidth, ch = img.naturalHeight;
    if (cw > 8192 || ch > 8192) {
      const scale = Math.min(8192 / cw, 8192 / ch);
      cw = Math.max(1, Math.round(cw * scale));
      ch = Math.max(1, Math.round(ch * scale));
    }
    const canvas = document.createElement('canvas');
    canvas.width = cw; canvas.height = ch;
    const ctx = canvas.getContext('2d');
    if (mime === 'image/jpeg') {
      ctx.fillStyle = (bgInput && bgInput.value) || '#ffffff';
      ctx.fillRect(0, 0, cw, ch);
    }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, cw, ch);
    return canvas;
  }

  async function updateBenchmarks(q) {
    if (!compareEl || !img) return;
    const list = [
      { mime: 'image/webp', label: 'WebP' },
      { mime: 'image/png', label: 'PNG' },
      { mime: 'image/jpeg', label: 'JPEG' }
    ];
    const stats = await Promise.all(list.map(function (it) {
      return new Promise(function (res) {
        renderCanvasForMime(it.mime).toBlob(function (b) { res({ mime: it.mime, label: it.label, size: b ? b.size : 0 }); }, it.mime, q);
      });
    }));
    compareEl.innerHTML = stats.map(function (s) {
      const active = s.mime === formatSel.value;
      return '<button type="button" class="stat-card" data-ifc-pick="' + s.mime + '" style="text-align:left;cursor:pointer;' + (active ? 'border-color:var(--color-primary);background:var(--color-primary-soft);' : '') + '">' +
        '<div class="stat-label">' + s.label + '</div>' +
        '<div class="font-mono" style="font-size:1rem;font-weight:700;">' + (s.size / 1024).toFixed(1) + ' KB</div></button>';
    }).join('');
    compareEl.querySelectorAll('[data-ifc-pick]').forEach(function (b) {
      b.addEventListener('click', function () { formatSel.value = b.getAttribute('data-ifc-pick'); convert(); });
    });
  }

  function convert() {
    if (!img) return;
    const mime = formatSel.value;
    const q = qualityInput ? ((parseInt(qualityInput.value, 10) || 90) / 100) : 0.92;
    if (qualityVal) qualityVal.textContent = Math.round(q * 100) + '%';
    const canvas = renderCanvasForMime(mime);
    canvas.toBlob(function (b) {
      if (!b) { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Browser failed to convert to this format.'); return; }
      blobOut = b;
      if (lastOutUrl) URL.revokeObjectURL(lastOutUrl);
      lastOutUrl = URL.createObjectURL(b);
      preview.src = lastOutUrl;
      preview.style.display = 'block';
      dlBtn.disabled = false;
      const diff = origSize > 0 ? ' (from ' + (origSize / 1024).toFixed(1) + ' KB)' : '';
      TOOLJIVA_UI.setStatus(statusEl, 'success', 'Converted to ' + mime.replace('image/', '').toUpperCase() + ': ' + (b.size / 1024).toFixed(1) + ' KB' + diff + ' · ' + canvas.width + '×' + canvas.height + ' px.');
      updateBenchmarks(q);
    }, mime, q);
  }

  function loadSingleFile(file) {
    if (!file || !file.type || !file.type.startsWith('image/')) {
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Please select a valid image file.');
      return;
    }
    if (TOOLJIVA_UI.checkFileSize && !TOOLJIVA_UI.checkFileSize(file, 25, statusEl)) return;
    origName = file.name.replace(/\.[^.]+$/, '');
    origSize = file.size;
    if (lastSrcUrl) URL.revokeObjectURL(lastSrcUrl);
    lastSrcUrl = URL.createObjectURL(file);
    const i = new Image();
    i.onerror = function () { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Invalid or corrupted image file.'); };
    i.onload = function () { img = i; convert(); };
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
        : it.blob ? (it.file.size / 1024).toFixed(1) + ' KB → <strong>' + (it.blob.size / 1024).toFixed(1) + ' KB</strong>' : 'Converting…';
      return '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;border:1px solid var(--color-border);border-radius:var(--radius-sm);background:var(--color-surface);flex-wrap:wrap;">' +
        '<div><div class="font-mono" style="font-size:0.82rem;font-weight:600;">' + it.file.name.replace(/[<>&"]/g, '') + '</div>' +
        '<div style="font-size:0.78rem;color:var(--color-text-secondary);">' + info + '</div></div>' +
        '<div style="display:inline-flex;gap:6px;">' +
        (it.blob ? '<button class="btn btn-secondary btn-sm" type="button" data-ifc-dl="' + idx + '">Download</button>' : '') +
        '<button class="btn btn-danger-ghost btn-sm" type="button" data-ifc-rm="' + idx + '">Remove</button></div></div>';
    }).join('');
  }

  async function processBatch(files) {
    const list = Array.from(files || []).slice(0, 20);
    if (!list.length) return;
    if (list.length === 1 && !batchItems.length) { loadSingleFile(list[0]); return; }
    const mime = formatSel.value;
    const q = qualityInput ? ((parseInt(qualityInput.value, 10) || 90) / 100) : 0.92;
    for (let k = 0; k < list.length; k++) {
      const f = list[k];
      const entry = { file: f, blob: null, url: null, error: '' };
      batchItems.push(entry);
      renderBatch();
      if (!f.type || !f.type.startsWith('image/')) { entry.error = 'Unsupported file'; renderBatch(); continue; }
      try {
        const tmp = URL.createObjectURL(f);
        const im = await new Promise(function (res, rej) {
          const i = new Image(); i.onload = function () { res(i); }; i.onerror = function () { rej(new Error('Invalid image')); }; i.src = tmp;
        });
        URL.revokeObjectURL(tmp);
        const prevImg = img;
        img = im;
        const cv = renderCanvasForMime(mime);
        img = prevImg;
        const blob = await new Promise(function (res) { cv.toBlob(res, mime, q); });
        if (!blob) entry.error = 'Encode failed';
        else { entry.blob = blob; entry.url = URL.createObjectURL(blob); }
      } catch (err) { entry.error = err.message || 'Load error'; }
      renderBatch();
    }
    if (!img && list[0] && list[0].type && list[0].type.startsWith('image/')) loadSingleFile(list[0]);
    TOOLJIVA_UI.setStatus(statusEl, 'success', 'Batch converted ' + batchItems.length + ' image(s).');
  }

  if (batchListEl) {
    batchListEl.addEventListener('click', function (e) {
      const dl = e.target && e.target.closest ? e.target.closest('[data-ifc-dl]') : null;
      const rm = e.target && e.target.closest ? e.target.closest('[data-ifc-rm]') : null;
      const ext = formatSel.value === 'image/webp' ? 'webp' : formatSel.value === 'image/jpeg' ? 'jpg' : 'png';
      if (dl) {
        const it = batchItems[parseInt(dl.getAttribute('data-ifc-dl'), 10)];
        if (it && it.blob) {
          const a = document.createElement('a'); a.href = it.url; a.download = it.file.name.replace(/\.[^.]+$/, '') + '.' + ext;
          document.body.appendChild(a); a.click(); a.remove();
        }
      } else if (rm) {
        const idx = parseInt(rm.getAttribute('data-ifc-rm'), 10);
        if (batchItems[idx] && batchItems[idx].url) URL.revokeObjectURL(batchItems[idx].url);
        batchItems.splice(idx, 1);
        renderBatch();
      }
    });
  }
  if (clearQBtn) clearQBtn.addEventListener('click', clearBatch);
  if (dlAllBtn) dlAllBtn.addEventListener('click', function () {
    const ext = formatSel.value === 'image/webp' ? 'webp' : formatSel.value === 'image/jpeg' ? 'jpg' : 'png';
    let n = 0;
    batchItems.forEach(function (it) {
      if (it.blob && it.url) {
        n++;
        const a = document.createElement('a'); a.href = it.url; a.download = it.file.name.replace(/\.[^.]+$/, '') + '.' + ext;
        document.body.appendChild(a); a.click(); a.remove();
      }
    });
    if (n) TOOLJIVA_UI.showToast('Downloading ' + n + ' converted image(s)');
  });

  fileInput.addEventListener('change', function () {
    if (fileInput.files && fileInput.files.length > 1) processBatch(fileInput.files);
    else if (fileInput.files && fileInput.files[0]) loadSingleFile(fileInput.files[0]);
  });
  formatSel.addEventListener('change', convert);
  if (bgInput) bgInput.addEventListener('input', function () { if (img) convert(); });
  if (qualityInput) qualityInput.addEventListener('input', function () { if (qualityVal) qualityVal.textContent = qualityInput.value + '%'; if (img) convert(); });
  dlBtn.addEventListener('click', function () {
    if (!blobOut) return;
    const ext = formatSel.value === 'image/webp' ? 'webp' : formatSel.value === 'image/jpeg' ? 'jpg' : 'png';
    const url = URL.createObjectURL(blobOut);
    const a = document.createElement('a');
    a.href = url;
    a.download = origName + '.' + ext;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    TOOLJIVA_UI.showToast('Downloaded ' + a.download);
  });
})();
