(function () {
  const input = document.getElementById('he-input');
  const output = document.getElementById('he-output');
  const modeSel = document.getElementById('he-mode');
  const statusEl = document.getElementById('tool-status');

  const ENCODE_MAP = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const NAMED_DECODE = {
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", '#39': "'", nbsp: '\u00A0',
    copy: '\u00A9', reg: '\u00AE', trade: '\u2122', euro: '\u20AC', pound: '\u00A3',
    yen: '\u00A5', cent: '\u00A2', sect: '\u00A7', deg: '\u00B0', plusmn: '\u00B1',
    times: '\u00D7', divide: '\u00F7', mdash: '\u2014', ndash: '\u2013', lsquo: '\u2018',
    rsquo: '\u2019', ldquo: '\u201C', rdquo: '\u201D', hellip: '\u2026', bull: '\u2022',
    larr: '\u2190', uarr: '\u2191', rarr: '\u2192', darr: '\u2193', harr: '\u2194',
    middot: '\u00B7', laquo: '\u00AB', raquo: '\u00BB', frac12: '\u00BD', frac14: '\u00BC', frac34: '\u00BE'
  };

  function encodeEntities(str) {
    const mode = modeSel ? modeSel.value : 'minimal';
    if (mode === 'decimal') {
      return Array.from(str).map(function (c) { return '&#' + c.codePointAt(0) + ';'; }).join('');
    }
    if (mode === 'hex') {
      return Array.from(str).map(function (c) { return '&#x' + c.codePointAt(0).toString(16).toUpperCase() + ';'; }).join('');
    }
    if (mode === 'non-ascii') {
      return Array.from(str).map(function (c) {
        if (ENCODE_MAP[c]) return ENCODE_MAP[c];
        const cp = c.codePointAt(0);
        return cp > 127 ? '&#' + cp + ';' : c;
      }).join('');
    }
    return str.replace(/[&<>"']/g, function (c) { return ENCODE_MAP[c]; });
  }

  // Pure-JS deterministic WHATWG-safe HTML entity decoder (named + &#dec; + &#xhex;, zero DOM side-effects)
  function decodeEntities(str) {
    return str.replace(/&(?:#([0-9]{1,7})|#x([0-9a-fA-F]{1,6})|([a-zA-Z][a-zA-Z0-9]{1,31}));/g, function (full, dec, hex, name) {
      if (dec || hex) {
        const cp = dec ? parseInt(dec, 10) : parseInt(hex, 16);
        if (cp === 0 || cp > 0x10FFFF || (cp >= 0xD800 && cp <= 0xDFFF)) return '\uFFFD';
        return String.fromCodePoint(cp);
      }
      const key = name.toLowerCase();
      return Object.prototype.hasOwnProperty.call(NAMED_DECODE, key) ? NAMED_DECODE[key] : full;
    });
  }

  document.getElementById('btn-encode').addEventListener('click', function () {
    if (!input.value) {
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Enter HTML or text to encode.');
      return;
    }
    if (TOOLJIVA_UI.checkTextSize && !TOOLJIVA_UI.checkTextSize(input.value, 2000000, statusEl)) return;
    output.textContent = encodeEntities(input.value);
    TOOLJIVA_UI.setStatus(statusEl, 'success', 'Encoded special characters into HTML entities.');
  });

  document.getElementById('btn-decode').addEventListener('click', function () {
    if (!input.value) {
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Enter HTML entities to decode.');
      return;
    }
    if (TOOLJIVA_UI.checkTextSize && !TOOLJIVA_UI.checkTextSize(input.value, 2000000, statusEl)) return;
    output.textContent = decodeEntities(input.value);
    TOOLJIVA_UI.setStatus(statusEl, 'success', 'Decoded HTML named, decimal, and hex entities safely.');
  });

  document.getElementById('btn-sample').addEventListener('click', function () {
    input.value = '<div class="card">5 < 10 & "ToolJiva" is \'fast\' — © 2026</div>';
    output.textContent = encodeEntities(input.value);
    TOOLJIVA_UI.setStatus(statusEl, 'success', 'Encoded sample HTML markup.');
  });
  document.getElementById('btn-copy').addEventListener('click', function () { TOOLJIVA_UI.copyText(output.textContent, 'Result copied'); });
  const swapBtn = document.getElementById('btn-swap');
  if (swapBtn) {
    swapBtn.addEventListener('click', function () {
      const tmp = input.value; input.value = output.textContent; output.textContent = tmp;
      input.dispatchEvent(new Event('input'));
    });
  }
  document.getElementById('btn-clear').addEventListener('click', function () { input.value = ''; output.textContent = ''; TOOLJIVA_UI.setStatus(statusEl, '', ''); input.dispatchEvent(new Event('input')); });
  if (modeSel) modeSel.addEventListener('change', function () { if (input.value) document.getElementById('btn-encode').click(); });
  input.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') document.getElementById('btn-encode').click(); });
})();
