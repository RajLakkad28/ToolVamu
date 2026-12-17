(function () {
  const fileInput = document.getElementById('crop-file');
  const ratioSel = document.getElementById('crop-ratio');
  const formatSel = document.getElementById('crop-format');
  const xEl = document.getElementById('crop-x');
  const yEl = document.getElementById('crop-y');
  const wEl = document.getElementById('crop-w');
  const hEl = document.getElementById('crop-h');
  const rotLeftBtn = document.getElementById('btn-rot-left');
  const rotRightBtn = document.getElementById('btn-rot-right');
  const flipHBtn = document.getElementById('btn-flip-h');
  const stage = document.getElementById('crop-stage');
  const preview = document.getElementById('crop-preview');
  const statusEl = document.getElementById('tool-status');
  const dlBtn = document.getElementById('btn-download');

  const stageCtx = stage ? stage.getContext('2d') : null;
  let img = null;
  let workCanvas = null; // Holds current rotated/flipped source image
  let rotation = 0; // degrees: 0, 90, 180, 270
  let flipH = false;
  let crop = { x: 0, y: 0, w: 0, h: 0 };
  let dragMode = null; // 'move' | 'nw' | 'ne' | 'sw' | 'se' | 'draw'
  let dragStart = { mx: 0, my: 0, box: null };
  let origBaseName = 'cropped-image';
  let blobOut = null;
  let lastSrcUrl = null;
  let lastOutUrl = null;

  function parseAspectRatio() {
    const r = ratioSel ? ratioSel.value : 'free';
    if (!r || r === 'free') return 0;
    const p = r.split(':').map(Number);
    return p[0] && p[1] ? p[0] / p[1] : 0;
  }

  function rebuildWorkCanvas() {
    if (!img) return;
    const swap = rotation === 90 || rotation === 270;
    const w = swap ? img.naturalHeight : img.naturalWidth;
    const h = swap ? img.naturalWidth : img.naturalHeight;
    workCanvas = document.createElement('canvas');
    workCanvas.width = w;
    workCanvas.height = h;
    const ctx = workCanvas.getContext('2d');
    if (ctx) {
      ctx.save();
      ctx.translate(w / 2, h / 2);
      ctx.rotate((rotation * Math.PI) / 180);
      ctx.scale(flipH ? -1 : 1, 1);
      ctx.drawImage(img, -img.naturalWidth / 2, -img.naturalHeight / 2);
      ctx.restore();
    }
    resetCropBoxToRatio();
    drawStage();
    applyCrop();
  }

  function resetCropBoxToRatio() {
    if (!workCanvas) return;
    const sw = workCanvas.width, sh = workCanvas.height;
    const targetRatio = parseAspectRatio();
    let tw = sw, th = sh;
    if (targetRatio > 0) {
      if (sw / sh > targetRatio) tw = Math.round(sh * targetRatio);
      else th = Math.round(sw / targetRatio);
    }
    crop = {
      x: Math.round((sw - tw) / 2),
      y: Math.round((sh - th) / 2),
      w: Math.max(1, tw),
      h: Math.max(1, th)
    };
    syncInputsFromCrop();
  }

  function syncInputsFromCrop() {
    if (xEl) xEl.value = Math.round(crop.x);
    if (yEl) yEl.value = Math.round(crop.y);
    if (wEl) wEl.value = Math.round(crop.w);
    if (hEl) hEl.value = Math.round(crop.h);
  }

  function clampCrop() {
    if (!workCanvas) return;
    const sw = workCanvas.width, sh = workCanvas.height;
    crop.w = Math.max(10, Math.min(sw, Math.round(crop.w)));
    crop.h = Math.max(10, Math.min(sh, Math.round(crop.h)));
    crop.x = Math.max(0, Math.min(sw - crop.w, Math.round(crop.x)));
    crop.y = Math.max(0, Math.min(sh - crop.h, Math.round(crop.y)));
  }

  function drawStage() {
    if (!stage || !stageCtx || !workCanvas) return;
    const maxW = 540, maxH = 420;
    const scale = Math.min(1, maxW / workCanvas.width, maxH / workCanvas.height);
    stage.width = Math.max(1, Math.round(workCanvas.width * scale));
    stage.height = Math.max(1, Math.round(workCanvas.height * scale));
    stageCtx.drawImage(workCanvas, 0, 0, stage.width, stage.height);

    const sx = crop.x * scale, sy = crop.y * scale, sw = crop.w * scale, sh = crop.h * scale;
    // Dim area outside crop box
    stageCtx.fillStyle = 'rgba(15, 23, 42, 0.55)';
    stageCtx.fillRect(0, 0, stage.width, sy);
    stageCtx.fillRect(0, sy + sh, stage.width, stage.height - (sy + sh));
    stageCtx.fillRect(0, sy, sx, sh);
    stageCtx.fillRect(sx + sw, sy, stage.width - (sx + sw), sh);

    // Crisp crop border & rule-of-thirds gridlines
    stageCtx.strokeStyle = '#635BFF';
    stageCtx.lineWidth = 2;
    stageCtx.strokeRect(sx, sy, sw, sh);

    stageCtx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    stageCtx.lineWidth = 1;
    for (let k = 1; k <= 2; k++) {
      stageCtx.beginPath();
      stageCtx.moveTo(sx + (sw * k) / 3, sy);
      stageCtx.lineTo(sx + (sw * k) / 3, sy + sh);
      stageCtx.moveTo(sx, sy + (sh * k) / 3);
      stageCtx.lineTo(sx + sw, sy + (sh * k) / 3);
      stageCtx.stroke();
    }

    // Corner handles
    const hs = 8;
    stageCtx.fillStyle = '#ffffff';
    stageCtx.strokeStyle = '#635BFF';
    [[sx, sy], [sx + sw, sy], [sx, sy + sh], [sx + sw, sy + sh]].forEach(function (pt) {
      stageCtx.fillRect(pt[0] - hs / 2, pt[1] - hs / 2, hs, hs);
      stageCtx.strokeRect(pt[0] - hs / 2, pt[1] - hs / 2, hs, hs);
    });
  }

  function applyCrop() {
    if (!workCanvas) { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Choose an image file first.'); return; }
    clampCrop();
    syncInputsFromCrop();
    drawStage();

    const mime = formatSel ? formatSel.value : 'image/png';
    let outW = crop.w, outH = crop.h;
    if (outW > 8192 || outH > 8192) {
      const scale = Math.min(8192 / outW, 8192 / outH);
      outW = Math.max(1, Math.round(outW * scale));
      outH = Math.max(1, Math.round(outH * scale));
    }
    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (mime === 'image/jpeg') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, outW, outH); }
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(workCanvas, crop.x, crop.y, crop.w, crop.h, 0, 0, outW, outH);
    canvas.toBlob(function (b) {
      if (!b) { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Failed to export cropped image.'); return; }
      blobOut = b;
      if (lastOutUrl) URL.revokeObjectURL(lastOutUrl);
      lastOutUrl = URL.createObjectURL(b);
      preview.src = lastOutUrl;
      preview.style.display = 'block';
      dlBtn.disabled = false;
      TOOLJIVA_UI.setStatus(statusEl, 'success', 'Cropped to ' + outW + '×' + outH + ' px at (' + crop.x + ', ' + crop.y + ') · ' + (b.size / 1024).toFixed(1) + ' KB.');
    }, mime, 0.92);
  }

  function stageCoords(ev) {
    const rect = stage.getBoundingClientRect();
    const pt = ev.touches ? ev.touches[0] : ev;
    const scaleX = workCanvas.width / rect.width;
    const scaleY = workCanvas.height / rect.height;
    return {
      x: (pt.clientX - rect.left) * scaleX,
      y: (pt.clientY - rect.top) * scaleY,
      tol: 14 * scaleX
    };
  }

  if (stage) {
    function onDown(ev) {
      if (!workCanvas) return;
      if (ev.cancelable) ev.preventDefault();
      const pt = stageCoords(ev);
      const t = pt.tol;
      if (Math.abs(pt.x - crop.x) <= t && Math.abs(pt.y - crop.y) <= t) dragMode = 'nw';
      else if (Math.abs(pt.x - (crop.x + crop.w)) <= t && Math.abs(pt.y - crop.y) <= t) dragMode = 'ne';
      else if (Math.abs(pt.x - crop.x) <= t && Math.abs(pt.y - (crop.y + crop.h)) <= t) dragMode = 'sw';
      else if (Math.abs(pt.x - (crop.x + crop.w)) <= t && Math.abs(pt.y - (crop.y + crop.h)) <= t) dragMode = 'se';
      else if (pt.x >= crop.x && pt.x <= crop.x + crop.w && pt.y >= crop.y && pt.y <= crop.y + crop.h) dragMode = 'move';
      else dragMode = 'draw';
      dragStart = { mx: pt.x, my: pt.y, box: Object.assign({}, crop) };
    }
    function onMove(ev) {
      if (!dragMode || !workCanvas) return;
      if (ev.cancelable) ev.preventDefault();
      const pt = stageCoords(ev);
      const dx = pt.x - dragStart.mx;
      const dy = pt.y - dragStart.my;
      const b = dragStart.box;
      const ar = parseAspectRatio();

      if (dragMode === 'move') {
        crop.x = Math.max(0, Math.min(workCanvas.width - b.w, Math.round(b.x + dx)));
        crop.y = Math.max(0, Math.min(workCanvas.height - b.h, Math.round(b.y + dy)));
      } else if (dragMode === 'se') {
        crop.w = Math.max(20, b.w + dx);
        crop.h = ar > 0 ? crop.w / ar : Math.max(20, b.h + dy);
        clampCrop();
      } else if (dragMode === 'sw') {
        const nw = Math.max(20, b.w - dx);
        crop.x = Math.max(0, b.x + b.w - nw);
        crop.w = nw;
        crop.h = ar > 0 ? nw / ar : Math.max(20, b.h + dy);
        clampCrop();
      } else if (dragMode === 'ne') {
        const nw = Math.max(20, b.w + dx);
        const nh = ar > 0 ? nw / ar : Math.max(20, b.h - dy);
        crop.w = nw;
        crop.y = Math.max(0, b.y + b.h - nh);
        crop.h = nh;
        clampCrop();
      } else if (dragMode === 'nw') {
        const nw = Math.max(20, b.w - dx);
        const nh = ar > 0 ? nw / ar : Math.max(20, b.h - dy);
        crop.x = Math.max(0, b.x + b.w - nw);
        crop.y = Math.max(0, b.y + b.h - nh);
        crop.w = nw; crop.h = nh;
        clampCrop();
      } else if (dragMode === 'draw') {
        const x1 = Math.max(0, Math.min(workCanvas.width, dragStart.mx));
        const y1 = Math.max(0, Math.min(workCanvas.height, dragStart.my));
        const x2 = Math.max(0, Math.min(workCanvas.width, pt.x));
        const y2 = Math.max(0, Math.min(workCanvas.height, pt.y));
        crop.x = Math.round(Math.min(x1, x2));
        crop.y = Math.round(Math.min(y1, y2));
        crop.w = Math.max(20, Math.round(Math.abs(x2 - x1)));
        crop.h = ar > 0 ? Math.max(20, Math.round(crop.w / ar)) : Math.max(20, Math.round(Math.abs(y2 - y1)));
        clampCrop();
      }
      syncInputsFromCrop();
      drawStage();
    }
    function onUp() {
      if (!dragMode) return;
      dragMode = null;
      applyCrop();
    }
    stage.addEventListener('mousedown', onDown);
    stage.addEventListener('mousemove', onMove);
    stage.addEventListener('mouseup', onUp);
    stage.addEventListener('mouseleave', onUp);
    stage.addEventListener('touchstart', onDown, { passive: false });
    stage.addEventListener('touchmove', onMove, { passive: false });
    stage.addEventListener('touchend', onUp);
  }

  [xEl, yEl, wEl, hEl].forEach(function (el) {
    if (!el) return;
    el.addEventListener('change', function () {
      if (!workCanvas) return;
      crop = { x: Number(xEl.value) || 0, y: Number(yEl.value) || 0, w: Number(wEl.value) || 100, h: Number(hEl.value) || 100 };
      applyCrop();
    });
  });

  if (rotLeftBtn) rotLeftBtn.addEventListener('click', function () { if (img) { rotation = (rotation + 270) % 360; rebuildWorkCanvas(); } });
  if (rotRightBtn) rotRightBtn.addEventListener('click', function () { if (img) { rotation = (rotation + 90) % 360; rebuildWorkCanvas(); } });
  if (flipHBtn) flipHBtn.addEventListener('click', function () { if (img) { flipH = !flipH; rebuildWorkCanvas(); } });

  fileInput.addEventListener('change', function () {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Please select a valid image file.');
      return;
    }
    if (TOOLJIVA_UI.checkFileSize && !TOOLJIVA_UI.checkFileSize(file, 25, statusEl)) return;
    origBaseName = (file.name || 'cropped-image').replace(/\.[^.]+$/, '') + '-cropped';
    rotation = 0; flipH = false;
    if (lastSrcUrl) URL.revokeObjectURL(lastSrcUrl);
    lastSrcUrl = URL.createObjectURL(file);
    const i = new Image();
    i.onerror = function () { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Invalid or corrupted image file.'); };
    i.onload = function () { img = i; rebuildWorkCanvas(); };
    i.src = lastSrcUrl;
  });

  ratioSel.addEventListener('change', function () { if (workCanvas) { resetCropBoxToRatio(); applyCrop(); } });
  if (formatSel) formatSel.addEventListener('change', function () { if (workCanvas) applyCrop(); });
  document.getElementById('btn-crop').addEventListener('click', applyCrop);
  dlBtn.addEventListener('click', function () {
    if (!blobOut) return;
    const mime = formatSel ? formatSel.value : 'image/png';
    const ext = mime === 'image/webp' ? 'webp' : mime === 'image/jpeg' ? 'jpg' : 'png';
    const url = URL.createObjectURL(blobOut);
    const a = document.createElement('a');
    a.href = url;
    a.download = origBaseName + '.' + ext;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    TOOLJIVA_UI.showToast('Downloaded ' + a.download);
  });
})();
