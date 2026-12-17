(function () {
  const uaEl = document.getElementById('rb-ua');
  const accessSel = document.getElementById('rb-access');
  const disallowEl = document.getElementById('rb-disallow');
  const allowEl = document.getElementById('rb-allow');
  const sitemapEl = document.getElementById('rb-sitemap');
  const delayEl = document.getElementById('rb-delay');
  const output = document.getElementById('rb-output');

  function cleanSingleLine(val) {
    return String(val || '').replace(/[\r\n]+/g, ' ').trim();
  }

  function normPath(p) {
    const s = cleanSingleLine(p);
    if (!s) return '';
    return s.startsWith('/') || s.startsWith('*') ? s : '/' + s;
  }

  function generate() {
    const ua = cleanSingleLine(uaEl.value) || '*';
    const lines = ['User-agent: ' + ua];
    if (accessSel.value === 'disallow-all') {
      lines.push('Disallow: /');
    } else {
      const alw = Array.from(new Set(allowEl.value.split('\n').map(normPath).filter(Boolean)));
      const dis = Array.from(new Set(disallowEl.value.split('\n').map(normPath).filter(Boolean)));
      alw.forEach(function (p) { lines.push('Allow: ' + p); });
      if (dis.length) {
        dis.forEach(function (p) { lines.push('Disallow: ' + p); });
      } else if (!alw.length) {
        lines.push('Disallow:');
      }
    }
    if (delayEl.value) {
      const delay = Math.max(0, Math.min(3600, parseInt(delayEl.value, 10) || 0));
      if (delay > 0) lines.push('Crawl-delay: ' + delay);
    }
    if (aiExtraBlock) {
      lines.push('', aiExtraBlock);
    }
    const sm = cleanSingleLine(sitemapEl.value);
    if (sm && /^https?:\/\//i.test(sm)) {
      lines.push('');
      lines.push('Sitemap: ' + sm);
    }
    output.textContent = lines.join('\n') + '\n';
  }

  let aiExtraBlock = '';

  [uaEl, accessSel, disallowEl, allowEl, sitemapEl, delayEl].forEach(function (el) {
    el.addEventListener('input', function () { aiExtraBlock = ''; generate(); });
    el.addEventListener('change', generate);
  });
  document.querySelectorAll('[data-rb-ua]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      uaEl.value = btn.getAttribute('data-rb-ua');
      aiExtraBlock = '';
      generate();
    });
  });
  document.querySelectorAll('[data-rb-preset]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const p = btn.getAttribute('data-rb-preset');
      uaEl.value = '*';
      delayEl.value = '';
      aiExtraBlock = '';
      if (p === 'allow') { accessSel.value = 'allow'; disallowEl.value = ''; allowEl.value = ''; }
      else if (p === 'private') { accessSel.value = 'allow'; disallowEl.value = '/admin/\n/private/\n/api/'; allowEl.value = ''; }
      else if (p === 'staging') { accessSel.value = 'disallow-all'; disallowEl.value = ''; allowEl.value = ''; }
      else if (p === 'wp') { accessSel.value = 'allow'; disallowEl.value = '/wp-admin/'; allowEl.value = '/wp-admin/admin-ajax.php'; }
      else if (p === 'block-ai') {
        accessSel.value = 'allow'; disallowEl.value = '/admin/'; allowEl.value = '';
        aiExtraBlock = 'User-agent: GPTBot\nDisallow: /\n\nUser-agent: CCBot\nDisallow: /\n\nUser-agent: Google-Extended\nDisallow: /\n\nUser-agent: ClaudeBot\nDisallow: /';
      }
      generate();
    });
  });

  document.getElementById('btn-copy').addEventListener('click', function () { TOOLJIVA_UI.copyText(output.textContent, 'robots.txt copied'); });
  document.getElementById('btn-download').addEventListener('click', function () { TOOLJIVA_UI.downloadFile('robots.txt', output.textContent); });
  generate();
})();
