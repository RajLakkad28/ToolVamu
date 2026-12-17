(function () {
  const fileInput = document.getElementById('i2b-file');
  const formatSel = document.getElementById('i2b-format');
  const sampleBtn = document.getElementById('btn-sample');
  const output = document.getElementById('i2b-output');
  const preview = document.getElementById('i2b-preview');
  const statsEl = document.getElementById('i2b-stats');
  const statusEl = document.getElementById('tool-status');

  let rawDataUrl = '';
  let fileMime = '';
  let fileBytes = 0;

  function render() {
    if (!rawDataUrl) return;
    const mode = formatSel.value;
    let text = rawDataUrl;
    if (mode === 'raw') text = rawDataUrl.split(',')[1] || '';
    else if (mode === 'img') text = '<img src="' + rawDataUrl + '" alt="Embedded image">';
    else if (mode === 'css') text = 'background-image: url("' + rawDataUrl + '");';
    else if (mode === 'favicon') text = '<link rel="icon" type="' + (fileMime || 'image/png') + '" href="' + rawDataUrl + '">';
    else if (mode === 'markdown') text = '![Embedded image](' + rawDataUrl + ')';
    output.textContent = text;
    const overheadPct = fileBytes > 0 ? Math.round(((text.length - fileBytes) / fileBytes) * 100) : 0;
    statsEl.innerHTML =
      '<div class="stat-card"><div class="stat-value">' + fileBytes.toLocaleString() + ' B</div><div class="stat-label">Image File Size</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + text.length.toLocaleString() + '</div><div class="stat-label">Output Chars (+' + Math.max(0, overheadPct) + '%)</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + (fileMime || 'image') + '</div><div class="stat-label">MIME Type</div></div>';
  }

  fileInput.addEventListener('change', function () {
    const file = fileInput.files && fileInput.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Please choose a valid image file.');
      return;
    }
    if (TOOLJIVA_UI.checkFileSize && !TOOLJIVA_UI.checkFileSize(file, 5, statusEl)) return;
    fileMime = file.type;
    fileBytes = file.size;
    const reader = new FileReader();
    reader.onerror = function () { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Could not read the selected image file.'); };
    reader.onload = function (e) {
      rawDataUrl = e.target.result;
      preview.src = rawDataUrl;
      preview.style.display = 'block';
      render();
      TOOLJIVA_UI.setStatus(statusEl, 'success', 'Image converted to Base64 locally. Nothing was uploaded.');
    };
    reader.readAsDataURL(file);
  });

  if (sampleBtn) {
    sampleBtn.addEventListener('click', function () {
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#635BFF"/><path d="M20 34l8 8 16-20" stroke="#fff" stroke-width="6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      rawDataUrl = 'data:image/svg+xml;base64,' + btoa(svg);
      fileMime = 'image/svg+xml';
      fileBytes = svg.length;
      preview.src = rawDataUrl;
      preview.style.display = 'block';
      render();
      TOOLJIVA_UI.setStatus(statusEl, 'success', 'Loaded sample SVG badge locally.');
    });
  }

  formatSel.addEventListener('change', render);
  document.getElementById('btn-copy').addEventListener('click', function () { TOOLJIVA_UI.copyText(output.textContent, 'Base64 output copied'); });
  document.getElementById('btn-download').addEventListener('click', function () { TOOLJIVA_UI.downloadFile('image-base64.txt', output.textContent); });
  document.getElementById('btn-clear').addEventListener('click', function () {
    rawDataUrl = '';
    fileInput.value = '';
    output.textContent = '';
    preview.style.display = 'none';
    statsEl.innerHTML = '';
    TOOLJIVA_UI.setStatus(statusEl, '', '');
  });
})();
