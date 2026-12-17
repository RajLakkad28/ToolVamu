(function () {
  const input = document.getElementById('jwt-input');
  const headerOut = document.getElementById('jwt-header');
  const payloadOut = document.getElementById('jwt-payload');
  const sigOut = document.getElementById('jwt-signature');
  const sigBadge = document.getElementById('jwt-sig-badge');
  const secretEl = document.getElementById('jwt-secret');
  const secretB64Chk = document.getElementById('jwt-secret-b64');
  const verifyBtn = document.getElementById('btn-verify-sig');
  const claimsEl = document.getElementById('jwt-claims');
  const statusEl = document.getElementById('tool-status');

  let lastHeaderText = '';
  let lastPayloadText = '';
  let lastAlg = '';
  let lastParts = [];

  const SAMPLE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkFsZXggUmV5ZXMiLCJyb2xlIjoiZGV2ZWxvcGVyIiwiaWF0IjoxNzY1ODY1NjAwLCJleHAiOjE4OTM0NTYwMDB9.demo-signature-not-verified';

  function esc(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function highlightJson(jsonText) {
    const parts = [];
    let i = 0;
    const len = jsonText.length;
    while (i < len) {
      const ch = jsonText[i];
      if (ch === '"') {
        let j = i + 1;
        while (j < len) {
          if (jsonText[j] === '\\') { j += 2; continue; }
          if (jsonText[j] === '"') { j++; break; }
          j++;
        }
        const tok = jsonText.slice(i, j);
        let k = j;
        while (k < len && (jsonText[k] === ' ' || jsonText[k] === '\t')) k++;
        parts.push('<span class="', jsonText[k] === ':' ? 'json-key' : 'json-str', '">', esc(tok), '</span>');
        i = j;
      } else if (ch === 't' && jsonText.startsWith('true', i)) { parts.push('<span class="json-bool">true</span>'); i += 4; }
      else if (ch === 'f' && jsonText.startsWith('false', i)) { parts.push('<span class="json-bool">false</span>'); i += 5; }
      else if (ch === 'n' && jsonText.startsWith('null', i)) { parts.push('<span class="json-null">null</span>'); i += 4; }
      else if (ch === '-' || (ch >= '0' && ch <= '9')) {
        let j = i;
        if (jsonText[j] === '-') j++;
        let digits = 0;
        while (j < len && jsonText[j] >= '0' && jsonText[j] <= '9') { j++; digits++; }
        if (digits > 0 && jsonText[j] === '.' && j + 1 < len && jsonText[j + 1] >= '0' && jsonText[j + 1] <= '9') {
          j++;
          while (j < len && jsonText[j] >= '0' && jsonText[j] <= '9') j++;
        }
        if (digits > 0 && (jsonText[j] === 'e' || jsonText[j] === 'E')) {
          let e = j + 1;
          if (jsonText[e] === '+' || jsonText[e] === '-') e++;
          let expDigits = 0;
          while (e < len && jsonText[e] >= '0' && jsonText[e] <= '9') { e++; expDigits++; }
          if (expDigits > 0) j = e;
        }
        if (digits > 0) { parts.push('<span class="json-num">', jsonText.slice(i, j), '</span>'); i = j; }
        else { parts.push(esc(ch)); i++; }
      } else { parts.push(esc(ch)); i++; }
    }
    return parts.join('');
  }

  function relativeTime(ms) {
    const diff = Math.round((ms - Date.now()) / 1000);
    const abs = Math.abs(diff);
    const unit = abs >= 86400 ? [Math.round(abs / 86400), 'day'] : abs >= 3600 ? [Math.round(abs / 3600), 'hour'] : [Math.max(1, Math.round(abs / 60)), 'minute'];
    const label = unit[0] + ' ' + unit[1] + (unit[0] === 1 ? '' : 's');
    return diff >= 0 ? 'in ' + label : label + ' ago';
  }

  function b64UrlToBytes(str) {
    const clean = str.replace(/\s+/g, '').replace(/-/g, '+').replace(/_/g, '/');
    if (clean.length % 4 === 1 || !/^[A-Za-z0-9+/]*={0,2}$/.test(clean)) {
      throw new Error('Malformed Base64URL segment.');
    }
    const padded = clean.length % 4 ? clean + '='.repeat(4 - (clean.length % 4)) : clean;
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function base64UrlDecode(str) {
    return new TextDecoder('utf-8').decode(b64UrlToBytes(str));
  }

  function setSigBadge(kind, label) {
    if (!sigBadge) return;
    sigBadge.className = 'badge ' + (kind === 'valid' ? 'badge-live' : kind === 'invalid' ? 'badge-category' : 'badge-soon');
    if (kind === 'invalid') { sigBadge.style.background = 'var(--color-error-soft)'; sigBadge.style.color = 'var(--color-error)'; }
    else { sigBadge.style.background = ''; sigBadge.style.color = ''; }
    sigBadge.textContent = label;
  }

  async function verifySignature() {
    if (lastParts.length !== 3) {
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Decode a valid 3-part JWS token before verifying signature.');
      return;
    }
    const algMap = { HS256: 'SHA-256', HS384: 'SHA-384', HS512: 'SHA-512' };
    const hashName = algMap[lastAlg];
    if (!hashName) {
      setSigBadge('soon', 'Alg ' + (lastAlg || 'unknown') + ' (HS256/384/512 only)');
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Local HMAC verifier supports HS256, HS384, and HS512 (token uses ' + (lastAlg || 'unknown') + ').');
      return;
    }
    const secret = secretEl ? secretEl.value : '';
    if (!secret) {
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Enter your HMAC secret to verify locally.');
      return;
    }
    if (typeof crypto === 'undefined' || !crypto.subtle) {
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Web Crypto API unavailable for local signature verification.');
      return;
    }
    try {
      const keyBytes = (secretB64Chk && secretB64Chk.checked) ? b64UrlToBytes(secret) : new TextEncoder().encode(secret);
      const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: hashName }, false, ['verify']);
      const signingInput = new TextEncoder().encode(lastParts[0] + '.' + lastParts[1]);
      const sigBytes = b64UrlToBytes(lastParts[2]);
      const ok = await crypto.subtle.verify('HMAC', key, sigBytes, signingInput);
      setSigBadge(ok ? 'valid' : 'invalid', ok ? 'Signature Verified ✓' : 'Invalid Signature ✕');
      TOOLJIVA_UI.setStatus(statusEl, ok ? 'success' : 'error', ok ? ('Signature verified locally with ' + lastAlg + '.') : ('Invalid ' + lastAlg + ' signature for the provided secret.'));
    } catch (err) {
      setSigBadge('invalid', 'Verification Failed');
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Signature check failed: ' + err.message);
    }
  }

  function decodeJwt() {
    const token = input.value.trim().replace(/^Bearer\s+/i, '');
    setSigBadge('soon', 'Unverified');
    if (!token) {
      headerOut.innerHTML = ''; payloadOut.innerHTML = ''; sigOut.textContent = ''; claimsEl.innerHTML = '';
      lastHeaderText = ''; lastPayloadText = ''; lastAlg = ''; lastParts = [];
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Paste a JWT token to decode.');
      return;
    }
    if (TOOLJIVA_UI.checkTextSize && !TOOLJIVA_UI.checkTextSize(token, 65536, statusEl)) return;
    const parts = token.split('.');
    lastParts = parts;
    if (parts.length === 5) {
      try {
        const hdr = JSON.parse(base64UrlDecode(parts[0]));
        lastHeaderText = JSON.stringify(hdr, null, 2);
        lastPayloadText = '';
        lastAlg = hdr.alg || '';
        headerOut.innerHTML = highlightJson(lastHeaderText);
        payloadOut.textContent = '(Encrypted JWE ciphertext — payload cannot be decoded without decryption key)';
        sigOut.textContent = parts[4] || '(empty auth tag)';
        claimsEl.innerHTML = hdr.alg ? '<div class="stat-card"><div class="stat-label">JWE Key Alg</div><div style="font-weight:600;margin-top:4px;">' + esc(hdr.alg) + (hdr.enc ? ' / ' + esc(hdr.enc) : '') + '</div></div>' : '';
        TOOLJIVA_UI.setStatus(statusEl, 'success', 'JWE encrypted token detected (5 segments). Protected header decoded locally.');
        return;
      } catch (err) {
        TOOLJIVA_UI.setStatus(statusEl, 'error', 'Could not decode JWE header: ' + err.message);
        return;
      }
    }
    if (parts.length !== 3) {
      headerOut.innerHTML = ''; payloadOut.innerHTML = ''; sigOut.textContent = ''; claimsEl.innerHTML = '';
      lastHeaderText = ''; lastPayloadText = ''; lastAlg = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Invalid JWT format. Expected 3 dot-separated JWS segments (header.payload.signature).');
      return;
    }
    try {
      const header = JSON.parse(base64UrlDecode(parts[0]));
      const payload = JSON.parse(base64UrlDecode(parts[1]));
      lastHeaderText = JSON.stringify(header, null, 2);
      lastPayloadText = JSON.stringify(payload, null, 2);
      lastAlg = header && header.alg ? String(header.alg) : '';
      headerOut.innerHTML = highlightJson(lastHeaderText);
      payloadOut.innerHTML = highlightJson(lastPayloadText);
      sigOut.textContent = parts[2] || '(empty signature)';

      const rows = [];
      if (header && header.alg) rows.push(['Algorithm (alg)', String(header.alg), header.alg === 'none' ? 'color:var(--color-error)' : '']);
      if (payload && payload.iss) rows.push(['Issuer (iss)', String(payload.iss), '']);
      if (payload && payload.sub) rows.push(['Subject (sub)', String(payload.sub), '']);
      if (payload && payload.aud) rows.push(['Audience (aud)', Array.isArray(payload.aud) ? payload.aud.join(', ') : String(payload.aud), '']);
      if (payload && typeof payload.iat === 'number') rows.push(['Issued At (iat)', new Date(payload.iat * 1000).toUTCString() + ' (' + relativeTime(payload.iat * 1000) + ')', '']);
      if (payload && typeof payload.nbf === 'number') {
        const nbfMs = payload.nbf * 1000;
        const notReady = nbfMs > Date.now();
        rows.push(['Not Before (nbf)', new Date(nbfMs).toUTCString() + (notReady ? ' · Active ' + relativeTime(nbfMs) : ' · Valid'), notReady ? 'color:var(--color-warning)' : '']);
      }
      if (payload && typeof payload.exp === 'number') {
        const expMs = payload.exp * 1000;
        const expired = expMs < Date.now();
        rows.push(['Expires (exp)', new Date(expMs).toUTCString() + ' · ' + (expired ? 'Expired ' : 'Active, expires ') + relativeTime(expMs), expired ? 'color:var(--color-error)' : 'color:var(--color-success)']);
      }
      if (payload && payload.jti) rows.push(['JWT ID (jti)', String(payload.jti), '']);

      claimsEl.innerHTML = rows.map(function (r) {
        return '<div class="stat-card"><div class="stat-label">' + esc(r[0]) + '</div><div style="font-size:0.88rem;font-weight:600;margin-top:4px;word-break:break-word;' + r[2] + '">' + esc(r[1]) + '</div></div>';
      }).join('');

      if (secretEl && secretEl.value && /^HS(256|384|512)$/.test(lastAlg)) {
        verifySignature();
      } else {
        TOOLJIVA_UI.setStatus(statusEl, header && header.alg === 'none' ? 'error' : 'success', header && header.alg === 'none' ? 'Warning: alg="none" unsigned JWT decoded locally.' : 'JWT decoded locally. Enter HMAC secret below to verify HS256/384/512 signatures.');
      }
    } catch (err) {
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Could not decode JWT JSON: ' + err.message);
    }
  }

  document.getElementById('btn-decode').addEventListener('click', decodeJwt);
  if (verifyBtn) verifyBtn.addEventListener('click', verifySignature);
  document.getElementById('btn-sample').addEventListener('click', function () { input.value = SAMPLE; input.dispatchEvent(new Event('input')); decodeJwt(); });
  document.getElementById('btn-copy-header').addEventListener('click', function () { TOOLJIVA_UI.copyText(lastHeaderText, 'JWT header copied'); });
  document.getElementById('btn-copy-payload').addEventListener('click', function () { TOOLJIVA_UI.copyText(lastPayloadText, 'JWT payload copied'); });
  document.getElementById('btn-clear').addEventListener('click', function () {
    input.value = ''; if (secretEl) secretEl.value = '';
    headerOut.innerHTML = ''; payloadOut.innerHTML = ''; sigOut.textContent = ''; claimsEl.innerHTML = '';
    lastHeaderText = ''; lastPayloadText = ''; lastAlg = ''; lastParts = [];
    setSigBadge('soon', 'Unverified');
    TOOLJIVA_UI.setStatus(statusEl, '', '');
    input.dispatchEvent(new Event('input'));
  });
  input.addEventListener('input', function () {
    const parts = input.value.trim().split('.');
    if (parts.length === 3 || parts.length === 5) decodeJwt();
  });
})();
