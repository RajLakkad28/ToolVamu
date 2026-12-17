(function () {
  const input = document.getElementById('hash-input');
  const fileInput = document.getElementById('hash-file');
  const algoSel = document.getElementById('hash-algo');
  const upperChk = document.getElementById('hash-upper');
  const hmacKeyEl = document.getElementById('hash-hmac-key');
  const compareEl = document.getElementById('hash-compare');
  const output = document.getElementById('hash-output');
  const allOut = document.getElementById('hash-all');
  const statusEl = document.getElementById('tool-status');

  let runSeq = 0;
  let activeFileBytes = null;
  let activeFileName = '';

  // Pure-JS RFC 1321 MD5 supporting both UTF-8 text and raw Uint8Array binary file buffers
  function md5Bytes(bytes) {
    const bitLen = bytes.length * 8;
    const padLen = ((bytes.length + 8) >> 6) + 1;
    const words = new Int32Array(padLen * 16);
    for (let i = 0; i < bytes.length; i++) words[i >> 2] |= bytes[i] << ((i % 4) * 8);
    words[bytes.length >> 2] |= 0x80 << ((bytes.length % 4) * 8);
    words[padLen * 16 - 2] = bitLen >>> 0;
    words[padLen * 16 - 1] = Math.floor(bitLen / 0x100000000);

    function add(x, y) { return (x + y) | 0; }
    function rol(v, s) { return (v << s) | (v >>> (32 - s)); }
    function cmn(q, a, b, x, s, t) { return add(rol(add(add(a, q), add(x, t)), s), b); }
    function ff(a, b, c, d, x, s, t) { return cmn((b & c) | ((~b) & d), a, b, x, s, t); }
    function gg(a, b, c, d, x, s, t) { return cmn((b & d) | (c & (~d)), a, b, x, s, t); }
    function hh(a, b, c, d, x, s, t) { return cmn(b ^ c ^ d, a, b, x, s, t); }
    function ii(a, b, c, d, x, s, t) { return cmn(c ^ (b | (~d)), a, b, x, s, t); }

    let a = 1732584193, b = -271733879, c = -1732584194, d = 271733878;
    for (let i = 0; i < words.length; i += 16) {
      const oa = a, ob = b, oc = c, od = d;
      a=ff(a,b,c,d,words[i+0],7,-680876936); d=ff(d,a,b,c,words[i+1],12,-389564586); c=ff(c,d,a,b,words[i+2],17,606105819); b=ff(b,c,d,a,words[i+3],22,-1044525330);
      a=ff(a,b,c,d,words[i+4],7,-176418897); d=ff(d,a,b,c,words[i+5],12,1200080426); c=ff(c,d,a,b,words[i+6],17,-1473231341); b=ff(b,c,d,a,words[i+7],22,-45705983);
      a=ff(a,b,c,d,words[i+8],7,1770035416); d=ff(d,a,b,c,words[i+9],12,-1958414417); c=ff(c,d,a,b,words[i+10],17,-42063); b=ff(b,c,d,a,words[i+11],22,-1990404162);
      a=ff(a,b,c,d,words[i+12],7,1804603682); d=ff(d,a,b,c,words[i+13],12,-40341101); c=ff(c,d,a,b,words[i+14],17,-1502002290); b=ff(b,c,d,a,words[i+15],22,1236535329);

      a=gg(a,b,c,d,words[i+1],5,-165796510); d=gg(d,a,b,c,words[i+6],9,-1069501632); c=gg(c,d,a,b,words[i+11],14,643717713); b=gg(b,c,d,a,words[i+0],20,-373897302);
      a=gg(a,b,c,d,words[i+5],5,-701558691); d=gg(d,a,b,c,words[i+10],9,38016083); c=gg(c,d,a,b,words[i+15],14,-660478335); b=gg(b,c,d,a,words[i+4],20,-405537848);
      a=gg(a,b,c,d,words[i+9],5,568446438); d=gg(d,a,b,c,words[i+14],9,-1019803690); c=gg(c,d,a,b,words[i+3],14,-187363961); b=gg(b,c,d,a,words[i+8],20,1163531501);
      a=gg(a,b,c,d,words[i+13],5,-1444681467); d=gg(d,a,b,c,words[i+2],9,-51403784); c=gg(c,d,a,b,words[i+7],14,1735328473); b=gg(b,c,d,a,words[i+12],20,-1926607734);

      a=hh(a,b,c,d,words[i+5],4,-378558); d=hh(d,a,b,c,words[i+8],11,-2022574463); c=hh(c,d,a,b,words[i+11],16,1839030562); b=hh(b,c,d,a,words[i+14],23,-35309556);
      a=hh(a,b,c,d,words[i+1],4,-1530992060); d=hh(d,a,b,c,words[i+4],11,1272893353); c=hh(c,d,a,b,words[i+7],16,-155497632); b=hh(b,c,d,a,words[i+10],23,-1094730640);
      a=hh(a,b,c,d,words[i+13],4,681279174); d=hh(d,a,b,c,words[i+0],11,-358537222); c=hh(c,d,a,b,words[i+3],16,-722521979); b=hh(b,c,d,a,words[i+6],23,76029189);
      a=hh(a,b,c,d,words[i+9],4,-640364487); d=hh(d,a,b,c,words[i+12],11,-421815835); c=hh(c,d,a,b,words[i+15],16,530742520); b=hh(b,c,d,a,words[i+2],23,-995338651);

      a=ii(a,b,c,d,words[i+0],6,-198630844); d=ii(d,a,b,c,words[i+7],10,1126891415); c=ii(c,d,a,b,words[i+14],15,-1416354905); b=ii(b,c,d,a,words[i+5],21,-57434055);
      a=ii(a,b,c,d,words[i+12],6,1700485571); d=ii(d,a,b,c,words[i+3],10,-1894986606); c=ii(c,d,a,b,words[i+10],15,-1051523); b=ii(b,c,d,a,words[i+1],21,-2054922799);
      a=ii(a,b,c,d,words[i+8],6,1873313359); d=ii(d,a,b,c,words[i+15],10,-30611744); c=ii(c,d,a,b,words[i+6],15,-1560198380); b=ii(b,c,d,a,words[i+13],21,1309151649);
      a=ii(a,b,c,d,words[i+4],6,-145523070); d=ii(d,a,b,c,words[i+11],10,-1120210379); c=ii(c,d,a,b,words[i+2],15,718787259); b=ii(b,c,d,a,words[i+9],21,-343485551);

      a=add(a,oa); b=add(b,ob); c=add(c,oc); d=add(d,od);
    }
    return [a, b, c, d].map(function (n) {
      let hex = '';
      for (let j = 0; j < 4; j++) hex += ((n >>> (j * 8)) & 0xff).toString(16).padStart(2, '0');
      return hex;
    }).join('');
  }

  async function digestBytesHex(algo, bytes) {
    const hmacKey = hmacKeyEl ? hmacKeyEl.value : '';
    if (hmacKey && algo !== 'MD5') {
      const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(hmacKey), { name: 'HMAC', hash: algo }, false, ['sign']);
      const sig = await crypto.subtle.sign('HMAC', key, bytes);
      const hex = Array.from(new Uint8Array(sig)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
      return upperChk && upperChk.checked ? hex.toUpperCase() : hex;
    }
    if (algo === 'MD5') {
      const h = md5Bytes(bytes);
      return upperChk && upperChk.checked ? h.toUpperCase() : h;
    }
    const buffer = await crypto.subtle.digest(algo, bytes);
    const hex = Array.from(new Uint8Array(buffer))
      .map(function (b) { return b.toString(16).padStart(2, '0'); })
      .join('');
    return upperChk && upperChk.checked ? hex.toUpperCase() : hex;
  }

  function updateCompare(primary) {
    if (!compareEl) return;
    const expected = compareEl.value.trim();
    if (!expected) return;
    if (expected.toLowerCase() === primary.toLowerCase()) {
      TOOLJIVA_UI.setStatus(statusEl, 'success', 'MATCH — Computed digest matches expected checksum exactly.');
    } else {
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'MISMATCH — Computed digest does NOT match expected checksum.');
    }
  }

  async function compute() {
    if (typeof crypto === 'undefined' || !crypto.subtle) {
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Web Crypto API requires HTTPS or localhost in this browser.');
      return;
    }
    const bytes = activeFileBytes || new TextEncoder().encode(input.value);
    if (!activeFileBytes && TOOLJIVA_UI.checkTextSize && !TOOLJIVA_UI.checkTextSize(input.value, 5000000, statusEl)) return;
    const seq = ++runSeq;
    try {
      const selected = algoSel.value;
      const primary = await digestBytesHex(selected, bytes);
      if (seq !== runSeq) return;
      output.textContent = primary;

      const algos = ['SHA-256', 'SHA-384', 'SHA-512', 'MD5', 'SHA-1'];
      const results = await Promise.all(algos.map(async function (a) {
        return { algo: a, hex: await digestBytesHex(a, bytes) };
      }));
      if (seq !== runSeq) return;
      allOut.innerHTML = results.map(function (r) {
        return '<div class="stat-card" data-copy-hash="' + r.hex + '" style="text-align:left;cursor:pointer;" title="Click to copy ' + r.algo + ' digest">' +
          '<div class="stat-label" style="display:flex;justify-content:space-between;"><span>' + r.algo + '</span><span style="color:var(--color-primary);font-size:0.72rem;">Click to copy</span></div>' +
          '<div class="font-mono" style="font-size:0.78rem;word-break:break-all;margin-top:4px;color:var(--color-text);">' + r.hex + '</div></div>';
      }).join('');
      const srcNote = activeFileBytes ? 'file "' + activeFileName + '" (' + bytes.length.toLocaleString() + ' B)' : 'text';
      TOOLJIVA_UI.setStatus(statusEl, 'success', 'Computed hashes for ' + srcNote + ' locally.');
      updateCompare(primary);
    } catch (err) {
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Hash error: ' + err.message);
    }
  }

  allOut.addEventListener('click', function (e) {
    const card = e.target && e.target.closest ? e.target.closest('[data-copy-hash]') : null;
    if (card) TOOLJIVA_UI.copyText(card.getAttribute('data-copy-hash'), 'Digest copied');
  });

  if (fileInput) {
    fileInput.addEventListener('change', function () {
      const f = fileInput.files && fileInput.files[0];
      if (!f) return;
      if (TOOLJIVA_UI.checkFileSize && !TOOLJIVA_UI.checkFileSize(f, 100, statusEl)) return;
      const reader = new FileReader();
      reader.onerror = function () { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Could not read the selected file.'); };
      reader.onload = function (e) {
        activeFileBytes = new Uint8Array(e.target.result);
        activeFileName = f.name;
        compute();
      };
      reader.readAsArrayBuffer(f);
    });
  }

  document.getElementById('btn-hash').addEventListener('click', function () { activeFileBytes = null; compute(); });
  algoSel.addEventListener('change', compute);
  if (upperChk) upperChk.addEventListener('change', compute);
  if (hmacKeyEl) hmacKeyEl.addEventListener('input', compute);
  if (compareEl) compareEl.addEventListener('input', compute);
  const debouncedCompute = TOOLJIVA_UI.debounce ? TOOLJIVA_UI.debounce(compute, 180) : compute;
  input.addEventListener('input', function () {
    activeFileBytes = null;
    activeFileName = '';
    if (input.value.length > 4000) debouncedCompute();
    else compute();
  });
  document.getElementById('btn-sample').addEventListener('click', function () { activeFileBytes = null; input.value = 'ToolJiva Web Crypto Checksum'; compute(); });
  document.getElementById('btn-copy').addEventListener('click', function () { TOOLJIVA_UI.copyText(output.textContent, 'Hash copied'); });
  document.getElementById('btn-clear').addEventListener('click', function () {
    activeFileBytes = null; activeFileName = '';
    if (fileInput) fileInput.value = '';
    input.value = ''; compute();
  });
  compute();
})();
