(function () {
  const input = document.getElementById('qr-input');
  const sizeSel = document.getElementById('qr-size');
  const colorSel = document.getElementById('qr-color');
  const eccSel = document.getElementById('qr-ecc');
  const wrap = document.getElementById('qr-wrap');
  const statusEl = document.getElementById('tool-status');
  const dlBtn = document.getElementById('btn-download');
  const dlSvgBtn = document.getElementById('btn-download-svg');

  const tabText = document.getElementById('qr-tab-text');
  const tabWifi = document.getElementById('qr-tab-wifi');
  const tabEmail = document.getElementById('qr-tab-email');
  const tabVcard = document.getElementById('qr-tab-vcard');
  const panelWifi = document.getElementById('qr-panel-wifi');
  const panelEmail = document.getElementById('qr-panel-email');
  const panelVcard = document.getElementById('qr-panel-vcard');
  let activeType = 'text';

  function escWifi(s) { return String(s || '').replace(/([\\;:,])/g, '\\$1'); }

  function switchType(type) {
    activeType = type;
    [[tabText, 'text'], [tabWifi, 'wifi'], [tabEmail, 'email'], [tabVcard, 'vcard']].forEach(function (pair) {
      if (pair[0]) {
        pair[0].classList.toggle('active', pair[1] === type);
        pair[0].setAttribute('aria-selected', pair[1] === type ? 'true' : 'false');
      }
    });
    if (panelWifi) panelWifi.style.display = type === 'wifi' ? 'block' : 'none';
    if (panelEmail) panelEmail.style.display = type === 'email' ? 'block' : 'none';
    if (panelVcard) panelVcard.style.display = type === 'vcard' ? 'block' : 'none';
  }

  function syncStructuredInput() {
    if (activeType === 'wifi') {
      const ssid = document.getElementById('qr-wifi-ssid').value.trim();
      const pass = document.getElementById('qr-wifi-pass').value;
      const enc = document.getElementById('qr-wifi-enc').value;
      if (ssid) {
        input.value = 'WIFI:T:' + enc + ';S:' + escWifi(ssid) + ';P:' + (enc === 'nopass' ? '' : escWifi(pass)) + ';;';
        generate();
      }
    } else if (activeType === 'email') {
      const to = document.getElementById('qr-email-to').value.trim();
      const sub = document.getElementById('qr-email-sub').value.trim();
      if (to) {
        input.value = 'mailto:' + to + (sub ? '?subject=' + encodeURIComponent(sub) : '');
        generate();
      }
    } else if (activeType === 'vcard') {
      const name = document.getElementById('qr-vc-name').value.trim();
      const phone = document.getElementById('qr-vc-phone').value.trim();
      const email = document.getElementById('qr-vc-email').value.trim();
      if (name || phone || email) {
        const lines = ['BEGIN:VCARD', 'VERSION:3.0'];
        if (name) lines.push('FN:' + name);
        if (phone) lines.push('TEL:' + phone);
        if (email) lines.push('EMAIL:' + email);
        lines.push('END:VCARD');
        input.value = lines.join('\n');
        generate();
      }
    }
  }

  function generate() {
    const text = input.value.trim();
    if (!text) {
      wrap.innerHTML = '';
      dlBtn.disabled = true;
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Enter a URL or text to encode as a QR code.');
      return;
    }
    const byteLen = new TextEncoder().encode(text).length;
    if (byteLen > 2300) {
      wrap.innerHTML = '';
      dlBtn.disabled = true;
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Payload is too dense (' + byteLen + ' UTF-8 bytes). Keep under 2,300 bytes so QR scanners can read it reliably.');
      return;
    }
    if (typeof window.QRCode !== 'function') {
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'QR library failed to load from CDN. Check network access.');
      return;
    }
    const size = Math.max(120, Math.min(512, parseInt(sizeSel.value, 10) || 240));
    const requestedEcc = byteLen > 1100 ? 'L' : (eccSel ? eccSel.value : 'M');
    const clMap = window.QRCode.CorrectLevel || {};
    const ecl = clMap[requestedEcc] !== undefined ? clMap[requestedEcc] : (clMap.M !== undefined ? clMap.M : 0);
    wrap.innerHTML = '';
    try {
      new window.QRCode(wrap, {
        text: text,
        width: size,
        height: size,
        colorDark: colorSel ? colorSel.value : '#111827',
        colorLight: '#ffffff',
        correctLevel: ecl
      });
      dlBtn.disabled = false;
      if (dlSvgBtn) dlSvgBtn.disabled = false;
      TOOLJIVA_UI.setStatus(statusEl, 'success', 'QR code generated locally (' + byteLen + ' bytes, ECC ' + requestedEcc + ').');
    } catch (err) {
      wrap.innerHTML = '';
      dlBtn.disabled = true;
      if (dlSvgBtn) dlSvgBtn.disabled = true;
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Could not encode QR payload: ' + err.message);
    }
  }

  if (tabText) tabText.addEventListener('click', function () { switchType('text'); });
  if (tabWifi) tabWifi.addEventListener('click', function () { switchType('wifi'); });
  if (tabEmail) tabEmail.addEventListener('click', function () { switchType('email'); });
  if (tabVcard) tabVcard.addEventListener('click', function () { switchType('vcard'); });
  ['qr-wifi-ssid', 'qr-wifi-pass', 'qr-wifi-enc', 'qr-email-to', 'qr-email-sub', 'qr-vc-name', 'qr-vc-phone', 'qr-vc-email'].forEach(function (id) {
    const el = document.getElementById(id);
    if (el) { el.addEventListener('input', syncStructuredInput); el.addEventListener('change', syncStructuredInput); }
  });

  document.getElementById('btn-generate').addEventListener('click', generate);
  sizeSel.addEventListener('change', generate);
  if (colorSel) colorSel.addEventListener('change', generate);
  if (eccSel) eccSel.addEventListener('change', generate);
  document.querySelectorAll('[data-qr-preset]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      switchType('text');
      input.value = btn.getAttribute('data-qr-preset');
      generate();
    });
  });
    dlBtn.addEventListener('click', function () {
    const canvas = wrap.querySelector('canvas');
    const img = wrap.querySelector('img');
    if (canvas && typeof canvas.toBlob === 'function') {
      canvas.toBlob(function (blob) {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = 'tooljiva-qr.png';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
        TOOLJIVA_UI.showToast('Downloaded QR code PNG');
      }, 'image/png');
      return;
    }
    const url = img ? img.src : '';
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tooljiva-qr.png';
    document.body.appendChild(a);
    a.click();
    a.remove();
    TOOLJIVA_UI.showToast('Downloaded QR code PNG');
  });

  if (dlSvgBtn) {
    dlSvgBtn.addEventListener('click', function () {
      const canvas = wrap.querySelector('canvas');
      if (!canvas) { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Generate a QR code first to export SVG.'); return; }
      const ctx = canvas.getContext('2d');
      const w = canvas.width, h = canvas.height;
      const data = ctx.getImageData(0, 0, w, h).data;
      const fg = colorSel ? colorSel.value : '#111827';
      // Sample run-length horizontal dark spans per row (with 4px quiet zone)
      const paths = [];
      for (let y = 0; y < h; y++) {
        let runStart = -1;
        for (let x = 0; x <= w; x++) {
          const isDark = x < w && (data[(y * w + x) * 4] + data[(y * w + x) * 4 + 1] + data[(y * w + x) * 4 + 2]) < 380;
          if (isDark && runStart === -1) runStart = x;
          else if (!isDark && runStart !== -1) {
            paths.push('M' + (runStart + 8) + ' ' + (y + 8) + 'h' + (x - runStart) + 'v1h-' + (x - runStart) + 'z');
            runStart = -1;
          }
        }
      }
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + (w + 16) + ' ' + (h + 16) + '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#ffffff"/><path fill="' + fg + '" d="' + paths.join('') + '"/></svg>';
      TOOLJIVA_UI.downloadFile('tooljiva-qr.svg', svg, 'image/svg+xml');
    });
  }
  generate();
})();
