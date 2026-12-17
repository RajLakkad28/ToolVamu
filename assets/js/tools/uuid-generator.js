(function () {
  const countInput = document.getElementById('uuid-count');
  const versionSel = document.getElementById('uuid-version');
  const formatSel = document.getElementById('uuid-format');
  const upperChk = document.getElementById('uuid-upper');
  const hyphensChk = document.getElementById('uuid-hyphens');
  const inspectInput = document.getElementById('uuid-inspect-input');
  const inspectBtn = document.getElementById('btn-inspect-uuid');
  const inspectResult = document.getElementById('uuid-inspect-result');
  const output = document.getElementById('uuid-output');
  const statusEl = document.getElementById('tool-status');

  // RFC 4122 Section 4.4 CSPRNG UUID v4
  function makeUuidV4() {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    return bytesToUuid(bytes);
  }

  // RFC 9562 Time-Ordered UUID v7 (48-bit Unix ms timestamp + 74 random bits)
  function makeUuidV7(msOffset) {
    const bytes = new Uint8Array(16);
    crypto.getRandomValues(bytes);
    const ms = BigInt(Date.now() + (msOffset || 0));
    bytes[0] = Number((ms >> 40n) & 0xffn);
    bytes[1] = Number((ms >> 32n) & 0xffn);
    bytes[2] = Number((ms >> 24n) & 0xffn);
    bytes[3] = Number((ms >> 16n) & 0xffn);
    bytes[4] = Number((ms >> 8n) & 0xffn);
    bytes[5] = Number(ms & 0xffn);
    bytes[6] = (bytes[6] & 0x0f) | 0x70;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    return bytesToUuid(bytes);
  }

  function bytesToUuid(bytes) {
    const hex = Array.from(bytes, function (b) { return b.toString(16).padStart(2, '0'); }).join('');
    return hex.slice(0, 8) + '-' + hex.slice(8, 12) + '-' + hex.slice(12, 16) + '-' + hex.slice(16, 20) + '-' + hex.slice(20);
  }

  function wrapId(id) {
    const f = formatSel ? formatSel.value : 'plain';
    if (f === 'braces') return '{' + id + '}';
    if (f === 'quotes') return '"' + id + '"';
    if (f === 'urn') return 'urn:uuid:' + id;
    return id;
  }

  function generate() {
    let count = parseInt(countInput.value, 10);
    if (isNaN(count) || count < 1) count = 1;
    if (count > 500) count = 500;
    countInput.value = count;
    const ver = versionSel ? versionSel.value : 'v4';
    const list = [];
    for (let i = 0; i < count; i++) {
      let id = ver === 'v7' ? makeUuidV7(0) : makeUuidV4();
      if (!hyphensChk.checked) id = id.replace(/-/g, '');
      if (upperChk.checked) id = id.toUpperCase();
      list.push(wrapId(id));
    }
    output.textContent = list.join('\n');
    if (inspectInput && !inspectInput.value.trim() && list.length) {
      inspectInput.value = list[0].replace(/^urn:uuid:/i, '').replace(/[{}"']/g, '');
      inspectUuid();
    }
    TOOLJIVA_UI.setStatus(statusEl, 'success', 'Generated ' + count + ' ' + (ver === 'v7' ? 'RFC 9562 time-ordered UUID v7' : 'RFC 4122 CSPRNG UUID v4') + (count === 1 ? ' identifier.' : ' identifiers.'));
  }

  function inspectUuid() {
    if (!inspectInput || !inspectResult) return;
    const raw = inspectInput.value.trim().replace(/^urn:uuid:/i, '').replace(/[{}"'\-]/g, '');
    if (!raw) { inspectResult.textContent = ''; return; }
    if (!/^[0-9a-fA-F]{32}$/.test(raw)) {
      inspectResult.innerHTML = '<span style="color:var(--color-error);font-weight:600;">Invalid UUID: must contain exactly 32 hexadecimal digits.</span>';
      return;
    }
    const norm = raw.toLowerCase();
    if (norm === '00000000000000000000000000000000') {
      inspectResult.innerHTML = '<span class="badge badge-soon">Valid Nil UUID</span> Version: Nil (0) · All zeros';
      return;
    }
    const version = parseInt(norm[12], 16);
    const variantByte = parseInt(norm.slice(16, 18), 16);
    const variant = (variantByte & 0x80) === 0 ? 'NCS (0xx)' : (variantByte & 0xc0) === 0x80 ? 'RFC 4122 / RFC 9562 (10xx)' : (variantByte & 0xe0) === 0xc0 ? 'Microsoft GUID (110x)' : 'Reserved (111x)';
    let extra = '';
    if (version === 7) {
      const ms = parseInt(norm.slice(0, 12), 16);
      extra = ' · Timestamp: <code>' + new Date(ms).toISOString() + '</code>';
    }
    inspectResult.innerHTML = '<span class="badge badge-live">Valid UUID v' + version + '</span> Variant: <strong>' + variant + '</strong>' + extra;
  }

  document.getElementById('btn-generate').addEventListener('click', generate);
  document.getElementById('btn-nil').addEventListener('click', function () {
    output.textContent = wrapId(hyphensChk.checked ? '00000000-0000-0000-0000-000000000000' : '00000000000000000000000000000000');
    TOOLJIVA_UI.setStatus(statusEl, 'success', 'Inserted RFC 4122 Nil UUID.');
  });
  document.getElementById('btn-copy').addEventListener('click', function () { TOOLJIVA_UI.copyText(output.textContent, 'UUIDs copied'); });
  document.getElementById('btn-download').addEventListener('click', function () { TOOLJIVA_UI.downloadFile('uuids.txt', output.textContent); });
  document.getElementById('btn-clear').addEventListener('click', function () { output.textContent = ''; TOOLJIVA_UI.setStatus(statusEl, '', ''); });
  if (versionSel) versionSel.addEventListener('change', generate);
  if (formatSel) formatSel.addEventListener('change', generate);
  if (inspectBtn) inspectBtn.addEventListener('click', inspectUuid);
  if (inspectInput) inspectInput.addEventListener('input', inspectUuid);
  upperChk.addEventListener('change', generate);
  hyphensChk.addEventListener('change', generate);
  generate();
})();
