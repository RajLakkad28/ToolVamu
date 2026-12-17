(function () {
  const input = document.getElementById('sm-urls');
  const baseEl = document.getElementById('sm-base');
  const btnPrepend = document.getElementById('btn-prepend-base');
  const freqSel = document.getElementById('sm-freq');
  const prioInput = document.getElementById('sm-prio');
  const dateInput = document.getElementById('sm-date');
  const output = document.getElementById('sm-output');
  const statsEl = document.getElementById('sm-stats');
  const statusEl = document.getElementById('tool-status');

  dateInput.value = new Date().toISOString().slice(0, 10);

  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  }

  function isValidHttpUrl(str) {
    try {
      const u = new URL(str);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch (_) {
      return false;
    }
  }

  function generate() {
    if (TOOLJIVA_UI.checkTextSize && !TOOLJIVA_UI.checkTextSize(input.value, 5000000, statusEl)) return;
    const rawLines = input.value.split(/\r?\n/).map(function (u) { return u.trim(); }).filter(Boolean);
    const urls = rawLines.filter(isValidHttpUrl);
    const skipped = rawLines.length - urls.length;
    if (!urls.length) {
      output.textContent = '';
      if (statsEl) statsEl.innerHTML = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Enter at least one valid URL starting with https:// or http://.');
      return;
    }
    const prioRaw = parseFloat(prioInput.value);
    const prioVal = Number.isFinite(prioRaw) ? Math.max(0, Math.min(1, prioRaw)).toFixed(1) : '';
    const uniqueAll = Array.from(new Set(urls));
    const dupes = urls.length - uniqueAll.length;
    const overSpec = uniqueAll.length > 50000;
    const unique = uniqueAll.slice(0, 50000);
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(dateInput.value) ? dateInput.value : '';

    const lines = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">'];
    unique.forEach(function (u) {
      lines.push('  <url>');
      lines.push('    <loc>' + esc(u) + '</loc>');
      if (validDate) lines.push('    <lastmod>' + validDate + '</lastmod>');
      if (freqSel.value) lines.push('    <changefreq>' + esc(freqSel.value) + '</changefreq>');
      if (prioVal) lines.push('    <priority>' + prioVal + '</priority>');
      lines.push('  </url>');
    });
    lines.push('</urlset>');
    output.textContent = lines.join('\n');
    if (statsEl) {
      statsEl.innerHTML =
        '<div class="stat-card"><div class="stat-value">' + unique.length.toLocaleString() + '</div><div class="stat-label">Valid URLs</div></div>' +
        '<div class="stat-card"><div class="stat-value">' + dupes.toLocaleString() + '</div><div class="stat-label">Dupes Removed</div></div>' +
        '<div class="stat-card"><div class="stat-value">' + new Blob([output.textContent]).size.toLocaleString() + ' B</div><div class="stat-label">XML Size</div></div>';
    }
    const extras = [];
    if (dupes) extras.push(dupes + ' duplicate(s) removed');
    if (skipped) extras.push(skipped + ' invalid URL(s) skipped');
    if (overSpec) extras.push('capped at 50,000 Sitemap spec max');
    TOOLJIVA_UI.setStatus(statusEl, 'success', 'Generated sitemaps.org XML with ' + unique.length + ' URL' + (unique.length === 1 ? '' : 's') + (extras.length ? ' (' + extras.join(', ') + ').' : '.'));
  }

  if (btnPrepend && baseEl) {
    btnPrepend.addEventListener('click', function () {
      const base = baseEl.value.trim().replace(/\/+$/, '');
      if (!/^https?:\/\//i.test(base)) {
        TOOLJIVA_UI.setStatus(statusEl, 'error', 'Enter a valid Domain Helper starting with https:// first.');
        return;
      }
      const next = input.value.split(/\r?\n/).map(function (line) {
        const s = line.trim();
        if (!s) return '';
        if (/^https?:\/\//i.test(s)) return s;
        return base + (s.startsWith('/') ? s : '/' + s);
      }).filter(Boolean).join('\n');
      input.value = next;
      generate();
    });
  }
  document.getElementById('btn-generate').addEventListener('click', generate);
  document.getElementById('btn-sample').addEventListener('click', function () {
    input.value = 'https://tooljiva.com/\nhttps://tooljiva.com/tools/\nhttps://tooljiva.com/tools/json-formatter\nhttps://tooljiva.com/blog/';
    generate();
  });
  document.getElementById('btn-copy').addEventListener('click', function () { TOOLJIVA_UI.copyText(output.textContent, 'Sitemap XML copied'); });
  document.getElementById('btn-download').addEventListener('click', function () { TOOLJIVA_UI.downloadFile('sitemap.xml', output.textContent, 'application/xml'); });
})();
