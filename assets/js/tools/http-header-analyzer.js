(function () {
  const input = document.getElementById('hh-input');
  const outEl = document.getElementById('hh-output');
  const btnCopyJson = document.getElementById('btn-copy-json');
  const statusEl = document.getElementById('tool-status');
  let lastAuditJson = '';

  const VALID_REFERRER_POLICIES = new Set([
    'no-referrer',
    'no-referrer-when-downgrade',
    'origin',
    'origin-when-cross-origin',
    'same-origin',
    'strict-origin',
    'strict-origin-when-cross-origin',
    'unsafe-url'
  ]);
  const STRONG_REFERRER_POLICIES = new Set([
    'no-referrer',
    'same-origin',
    'strict-origin',
    'strict-origin-when-cross-origin'
  ]);
  const VALUELESS_CSP_DIRECTIVES = new Set([
    'upgrade-insecure-requests',
    'block-all-mixed-content',
    'sandbox'
  ]);
  const CSP_DIRECTIVES = new Set([
    'default-src', 'script-src', 'script-src-elem', 'script-src-attr',
    'style-src', 'style-src-elem', 'style-src-attr', 'img-src', 'connect-src',
    'font-src', 'object-src', 'media-src', 'frame-src', 'sandbox',
    'report-uri', 'report-to', 'child-src', 'form-action', 'frame-ancestors',
    'plugin-types', 'base-uri', 'worker-src', 'manifest-src',
    'upgrade-insecure-requests', 'block-all-mixed-content'
  ]);

  const SECURITY_CHECKS = [
    {
      name: 'strict-transport-security',
      check: function (v) {
        const m = v.match(/(?:^|;\s*)max-age\s*=\s*(\d+)\b/i);
        if (!m) return { status: 'invalid', points: 0, note: 'Invalid: missing max-age directive' };
        const age = parseInt(m[1], 10);
        if (age <= 0) return { status: 'invalid', points: 0, note: 'Invalid: max-age=0 disables HSTS' };
        if (age >= 31536000) return { status: 'strong', points: 1, note: 'Strong (max-age >= 1 year)' };
        return { status: 'weak', points: 0.5, note: 'Weak max-age (< 1 year / 31536000s)' };
      }
    },
    {
      name: 'content-security-policy',
      check: function (v) {
        const directives = v.split(';').map(function (d) { return d.trim(); }).filter(Boolean);
        if (!directives.length) return { status: 'invalid', points: 0, note: 'Invalid syntax: empty policy' };
        let hasDefaultOrScript = false;
        let hasUnsafeScheme = false;
        for (let i = 0; i < directives.length; i++) {
          const tokens = directives[i].split(/\s+/);
          const name = tokens[0].toLowerCase();
          if (!CSP_DIRECTIVES.has(name)) {
            return { status: 'invalid', points: 0, note: 'Invalid syntax: unrecognized directive "' + name + '"' };
          }
          if (tokens.length < 2 && !VALUELESS_CSP_DIRECTIVES.has(name)) {
            return { status: 'invalid', points: 0, note: 'Invalid syntax: directive "' + name + '" is missing a value' };
          }
          if (name === 'default-src' || name === 'script-src' || name === 'script-src-elem') {
            hasDefaultOrScript = true;
          }
          for (let j = 1; j < tokens.length; j++) {
            const tok = tokens[j];
            if (/^['"]$/.test(tok) || (tok.startsWith("'") && !tok.endsWith("'")) || (!tok.startsWith("'") && tok.endsWith("'"))) {
              return { status: 'invalid', points: 0, note: 'Invalid syntax: malformed source token "' + tok + '" in ' + name };
            }
            if ((name === 'default-src' || name === 'script-src' || name === 'script-src-elem' || name === 'object-src') && /^(data:|blob:|https?:)$/i.test(tok)) {
              hasUnsafeScheme = true;
            }
          }
        }
        if (/['"]unsafe-inline['"]|['"]unsafe-eval['"]|(?:^|\s)\*(?:\s|;|$)|\bhttp:/i.test(v) || hasUnsafeScheme) {
          return { status: 'weak', points: 0.5, note: 'Syntax valid, but potentially unsafe: avoid *, http:, data:, or unsafe-inline/unsafe-eval' };
        }
        if (!hasDefaultOrScript) {
          return { status: 'weak', points: 0.5, note: 'Syntax valid (partial policy): add default-src or script-src to restrict script execution' };
        }
        return { status: 'strong', points: 1, note: 'Syntax valid & baseline directives present (verify nonces/hashes for your app)' };
      }
    },
    {
      name: 'x-content-type-options',
      check: function (v) {
        return v.trim().toLowerCase() === 'nosniff'
          ? { status: 'strong', points: 1, note: 'nosniff active' }
          : { status: 'invalid', points: 0, note: 'Invalid: value must be "nosniff"' };
      }
    },
    {
      name: 'x-frame-options',
      check: function (v) {
        const val = v.trim().toUpperCase();
        if (val === 'DENY' || val === 'SAMEORIGIN') {
          return { status: 'strong', points: 1, note: 'Clickjacking guard active' };
        }
        if (/^ALLOW-FROM\s+https?:\/\//i.test(val)) {
          return { status: 'weak', points: 0.5, note: 'Deprecated ALLOW-FROM; prefer DENY or SAMEORIGIN' };
        }
        return { status: 'invalid', points: 0, note: 'Invalid: must be DENY or SAMEORIGIN' };
      }
    },
    {
      name: 'referrer-policy',
      check: function (v) {
        const tokens = v.split(',').map(function (t) { return t.trim().toLowerCase(); }).filter(Boolean);
        if (!tokens.length) return { status: 'invalid', points: 0, note: 'Invalid: empty Referrer-Policy' };
        for (let i = 0; i < tokens.length; i++) {
          if (!VALID_REFERRER_POLICIES.has(tokens[i])) {
            return { status: 'invalid', points: 0, note: 'Invalid Referrer-Policy value: "' + tokens[i] + '"' };
          }
        }
        const effective = tokens[tokens.length - 1];
        if (STRONG_REFERRER_POLICIES.has(effective)) {
          return { status: 'strong', points: 1, note: 'Strong privacy policy (' + effective + ')' };
        }
        return { status: 'weak', points: 0.5, note: 'Weak policy (' + effective + '): may leak referrer URL' };
      }
    },
    {
      name: 'permissions-policy',
      check: function (v) {
        const parts = v.split(',').map(function (p) { return p.trim(); }).filter(Boolean);
        if (!parts.length) return { status: 'invalid', points: 0, note: 'Invalid: empty Permissions-Policy' };
        let hasWildcard = false;
        for (let i = 0; i < parts.length; i++) {
          const m = parts[i].match(/^([a-z][a-z0-9-]*)\s*=\s*(\([^)]*\)|\*)$/i);
          if (!m) {
            return { status: 'invalid', points: 0, note: 'Invalid syntax near "' + parts[i].slice(0, 32) + '"; use feature=() or feature=(self)' };
          }
          if (m[2] === '*') hasWildcard = true;
        }
        if (hasWildcard) {
          return { status: 'weak', points: 0.5, note: 'Weak: wildcard (*) allows all origins' };
        }
        return { status: 'strong', points: 1, note: 'Valid Permissions-Policy restrictions' };
      }
    }
  ];

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }

  function analyze() {
    if (TOOLJIVA_UI.checkTextSize && !TOOLJIVA_UI.checkTextSize(input.value, 200000, statusEl)) return;
    const lines = input.value.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    if (!lines.length) {
      outEl.innerHTML = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Paste raw HTTP response headers to analyze.');
      return;
    }
    let statusLine = '';
    const found = Object.create(null);
    lines.forEach(function (line, idx) {
      if (idx === 0 && /^HTTP\/\d(?:\.\d)?\s+\d{3}/i.test(line)) {
        statusLine = line;
        return;
      }
      const colon = line.indexOf(':');
      if (colon > 0) {
        const k = line.slice(0, colon).trim().toLowerCase();
        const v = line.slice(colon + 1).trim();
        if (found[k]) found[k] = Array.isArray(found[k]) ? found[k].concat(v) : [found[k], v];
        else found[k] = v;
      }
    });
    const headerKeys = Object.keys(found);
    if (!headerKeys.length) {
      outEl.innerHTML = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'No valid "Header-Name: value" lines found.');
      return;
    }

    let score = 0;
    const checkResults = [];
    const rowsHtml = SECURITY_CHECKS.map(function (spec) {
      const rawVal = found[spec.name];
      const joined = Array.isArray(rawVal) ? rawVal.join('; ') : rawVal;
      let status = 'missing';
      let badgeHtml = '<span class="badge badge-soon">Missing</span>';
      let note = 'Not present';
      let points = 0;
      if (joined !== undefined && joined !== '') {
        const audit = spec.check(joined);
        status = audit.status;
        points = audit.points;
        note = audit.note;
        score += points;
        if (status === 'strong') {
          badgeHtml = '<span class="badge badge-live">Strong</span>';
        } else if (status === 'weak') {
          badgeHtml = '<span class="badge badge-category">Weak</span>';
        } else {
          badgeHtml = '<span class="badge badge-soon" style="background:rgba(239,68,68,0.12);color:var(--color-error);">Invalid</span>';
        }
      }
      checkResults.push({ header: spec.name, status: status, points: points, note: note, value: joined || null });
      return '<tr><td class="font-mono">' + esc(spec.name) + '</td><td>' + badgeHtml + '</td><td style="font-size:0.8rem;">' + esc(note) + '</td><td class="font-mono" style="font-size:0.8rem;word-break:break-all;">' + (joined ? esc(joined) : '—') + '</td></tr>';
    }).join('');

    const maxScore = SECURITY_CHECKS.length;
    const grade = score >= 6 ? 'A+' : score >= 5 ? 'A' : score >= 4 ? 'B' : score >= 3 ? 'C' : score >= 1 ? 'D' : 'F';
    const gradeColor = score >= 5 ? 'var(--color-success)' : score >= 3 ? 'var(--color-warning)' : 'var(--color-error)';
    const cacheHeaders = ['cache-control', 'content-encoding', 'etag', 'vary', 'access-control-allow-origin'];
    const perfRows = cacheHeaders.map(function (h) {
      const val = found[h];
      const joined = Array.isArray(val) ? val.join('; ') : val;
      return '<tr><td class="font-mono">' + esc(h) + '</td><td>' + (joined ? '<span class="badge badge-live">Set</span>' : '<span class="badge">Unset</span>') + '</td><td class="font-mono" style="font-size:0.8rem;word-break:break-all;">' + (joined ? esc(joined) : '—') + '</td></tr>';
    }).join('');
    const allRows = headerKeys.map(function (k) {
      const v = Array.isArray(found[k]) ? found[k].join('; ') : found[k];
      return '<tr><td class="font-mono">' + esc(k) + '</td><td class="font-mono" style="font-size:0.8rem;word-break:break-all;">' + esc(v) + '</td></tr>';
    }).join('');
    lastAuditJson = JSON.stringify({ status: statusLine || null, grade: grade, score: score + '/' + maxScore, checks: checkResults, headers: found }, null, 2);

    const fixDefaults = {
      'strict-transport-security': 'Strict-Transport-Security: max-age=31536000; includeSubDomains; preload',
      'content-security-policy': "Content-Security-Policy: default-src 'self'; object-src 'none'; base-uri 'self'",
      'x-content-type-options': 'X-Content-Type-Options: nosniff',
      'x-frame-options': 'X-Frame-Options: SAMEORIGIN',
      'referrer-policy': 'Referrer-Policy: strict-origin-when-cross-origin',
      'permissions-policy': 'Permissions-Policy: camera=(), microphone=(), geolocation=()'
    };
    const missingFixes = checkResults.filter(function (r) { return r.status !== 'strong'; }).map(function (r) { return '  ' + fixDefaults[r.header]; });
    const fixText = missingFixes.length ? '/*\n' + missingFixes.join('\n') : '';

    outEl.innerHTML =
      (statusLine ? '<div class="font-mono" style="margin-bottom:var(--space-3);font-size:0.84rem;color:var(--color-text-secondary);">Status: <strong>' + esc(statusLine) + '</strong></div>' : '') +
      '<div class="tool-stats-grid" style="grid-template-columns:repeat(3,minmax(0,1fr));margin-bottom:var(--space-4);">' +
      '<div class="stat-card"><div class="stat-value" style="color:' + gradeColor + ';">' + grade + '</div><div class="stat-label">Header Score Grade</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + headerKeys.length + '</div><div class="stat-label">Unique Headers</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + score + ' / ' + maxScore + '</div><div class="stat-label">Baseline Checks</div></div>' +
      '</div>' +
      '<p style="margin:0 0 var(--space-3);font-size:0.8rem;color:var(--color-text-muted);">Note: This score reflects syntax and baseline checks for 6 common response headers only—it is not a complete application security assessment.</p>' +
      '<div class="data-table-wrap" style="margin-bottom:var(--space-4);"><table class="data-table"><thead><tr><th>Security Header</th><th>Status</th><th>Audit Note</th><th>Value</th></tr></thead><tbody>' +
      rowsHtml + '</tbody></table></div>' +
      (fixText ? '<div class="sub-panel" style="margin-bottom:var(--space-4);"><div class="tool-label" style="margin-bottom:8px;"><span>Recommended _headers Fix for Missing, Weak, or Invalid Directives</span><button class="btn btn-secondary btn-sm" data-copy-fix="1" type="button" style="padding:3px 9px;font-size:0.78rem;">Copy Fix</button></div><pre class="tool-output-box" style="min-height:auto;">' + esc(fixText) + '</pre></div>' : '') +
      '<div class="data-table-wrap" style="margin-bottom:var(--space-4);"><table class="data-table"><thead><tr><th>Caching / CORS / Compression</th><th>Status</th><th>Value</th></tr></thead><tbody>' +
      perfRows + '</tbody></table></div>' +
      '<div class="data-table-wrap"><table class="data-table"><thead><tr><th>All Parsed Headers (' + headerKeys.length + ')</th><th>Value</th></tr></thead><tbody>' +
      allRows + '</tbody></table></div>';
    lastFixText = fixText;
    TOOLJIVA_UI.setStatus(statusEl, 'success', 'Analyzed ' + headerKeys.length + ' header(s) including security, caching, and CORS checks.');
  }

  let lastFixText = '';
  outEl.addEventListener('click', function (e) {
    const btn = e.target && e.target.closest ? e.target.closest('[data-copy-fix]') : null;
    if (btn && lastFixText) TOOLJIVA_UI.copyText(lastFixText, '_headers fix copied');
  });

  document.getElementById('btn-analyze').addEventListener('click', analyze);
  if (btnCopyJson) btnCopyJson.addEventListener('click', function () { TOOLJIVA_UI.copyText(lastAuditJson, 'Header audit JSON copied'); });
  document.getElementById('btn-sample').addEventListener('click', function () {
    input.value = 'HTTP/2 200\nContent-Type: text/html; charset=utf-8\nCache-Control: public, max-age=3600\nContent-Encoding: br\nStrict-Transport-Security: max-age=31536000; includeSubDomains\nContent-Security-Policy: default-src \'self\'\nX-Content-Type-Options: nosniff\nX-Frame-Options: SAMEORIGIN\nReferrer-Policy: strict-origin-when-cross-origin';
    analyze();
  });
  document.getElementById('btn-clear').addEventListener('click', function () { input.value = ''; outEl.innerHTML = ''; lastAuditJson = ''; TOOLJIVA_UI.setStatus(statusEl, '', ''); });
})();
