(function () {
  const titleEl = document.getElementById('mt-title');
  const descEl = document.getElementById('mt-desc');
  const urlEl = document.getElementById('mt-url');
  const imageEl = document.getElementById('mt-image');
  const siteEl = document.getElementById('mt-site');
  const robotsEl = document.getElementById('mt-robots');
  const authorEl = document.getElementById('mt-author');
  const twitterEl = document.getElementById('mt-twitter');
  const themeEl = document.getElementById('mt-theme');
  const schemaEl = document.getElementById('mt-schema');
  const titleCount = document.getElementById('mt-title-count');
  const descCount = document.getElementById('mt-desc-count');
  const titleBar = document.getElementById('mt-title-bar');
  const descBar = document.getElementById('mt-desc-bar');
  const serpCard = document.getElementById('mt-serp-card');
  const btnDesktop = document.getElementById('serp-desktop');
  const btnMobile = document.getElementById('serp-mobile');
  const output = document.getElementById('mt-output');

  function escAttr(str) {
    return String(str).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  // Average Google SERP pixel width heuristic (~580px container at Arial 20px)
  function estimateSerpTitlePx(str) {
    let px = 0;
    for (let i = 0; i < str.length; i++) {
      const c = str[i];
      if (/[ilIjtfr.,:;!|']/.test(c)) px += 4.8;
      else if (/[MWm@]/.test(c)) px += 14.5;
      else if (/[A-Z]/.test(c)) px += 11.2;
      else if (c === ' ') px += 5.0;
      else px += 9.2;
    }
    return Math.round(px);
  }

  function setSerpMode(mobile) {
    if (serpCard) serpCard.classList.toggle('is-mobile', mobile);
    if (btnDesktop && btnMobile) {
      btnDesktop.classList.toggle('active', !mobile);
      btnDesktop.setAttribute('aria-selected', mobile ? 'false' : 'true');
      btnMobile.classList.toggle('active', mobile);
      btnMobile.setAttribute('aria-selected', mobile ? 'true' : 'false');
    }
  }

  function generate() {
    const t = titleEl.value.trim();
    const d = descEl.value.trim();
    const u = urlEl.value.trim();
    const img = imageEl.value.trim();
    const site = siteEl.value.trim();
    const robots = robotsEl.value;
    const author = authorEl ? authorEl.value.trim() : '';
    const twitter = twitterEl ? twitterEl.value.trim() : '';
    const theme = themeEl ? themeEl.value.trim() : '';

    const titlePx = estimateSerpTitlePx(t);
    const tOver = t.length > 60 || titlePx > 580;
    titleCount.textContent = t.length + ' / 60 chars (~' + titlePx + ' / 580 px)';
    titleCount.style.color = tOver ? 'var(--color-error)' : t.length >= 45 ? 'var(--color-success)' : 'var(--color-text-secondary)';
    if (titleBar) {
      titleBar.style.width = Math.min(100, Math.round((titlePx / 580) * 100)) + '%';
      titleBar.style.background = tOver ? 'var(--color-error)' : t.length >= 45 ? 'var(--color-success)' : 'var(--color-primary)';
    }
    const dOver = d.length > 160;
    descCount.textContent = d.length + ' / 160 chars';
    descCount.style.color = dOver ? 'var(--color-error)' : d.length >= 120 ? 'var(--color-success)' : 'var(--color-text-secondary)';
    if (descBar) {
      descBar.style.width = Math.min(100, Math.round((d.length / 160) * 100)) + '%';
      descBar.style.background = dOver ? 'var(--color-error)' : d.length >= 120 ? 'var(--color-success)' : 'var(--color-primary)';
    }

    const serpTitle = document.getElementById('mt-serp-title');
    const serpUrl = document.getElementById('mt-serp-url');
    const serpDesc = document.getElementById('mt-serp-desc');
    if (serpTitle) serpTitle.textContent = t || 'Your Page Title Appears Here';
    if (serpUrl) serpUrl.textContent = u || 'https://example.com/your-page';
    if (serpDesc) serpDesc.textContent = d || 'Your concise meta description snippet appears here in Google search results.';

    const lines = [];
    if (t) lines.push('<title>' + escAttr(t) + '</title>');
    if (d) lines.push('<meta name="description" content="' + escAttr(d) + '">');
    if (author) lines.push('<meta name="author" content="' + escAttr(author) + '">');
    if (robots) lines.push('<meta name="robots" content="' + escAttr(robots) + '">');
    if (theme && /^#[0-9a-fA-F]{3,8}$/.test(theme)) lines.push('<meta name="theme-color" content="' + escAttr(theme) + '">');
    if (u && /^https?:\/\//i.test(u)) lines.push('<link rel="canonical" href="' + escAttr(u) + '">');
    lines.push('');
    lines.push('<!-- Open Graph / Social -->');
    lines.push('<meta property="og:type" content="website">');
    if (site) lines.push('<meta property="og:site_name" content="' + escAttr(site) + '">');
    if (t) lines.push('<meta property="og:title" content="' + escAttr(t) + '">');
    if (d) lines.push('<meta property="og:description" content="' + escAttr(d) + '">');
    if (u && /^https?:\/\//i.test(u)) lines.push('<meta property="og:url" content="' + escAttr(u) + '">');
    if (img && /^https?:\/\//i.test(img)) lines.push('<meta property="og:image" content="' + escAttr(img) + '">');
    lines.push('');
    lines.push('<!-- Twitter Card -->');
    lines.push('<meta name="twitter:card" content="' + (img ? 'summary_large_image' : 'summary') + '">');
    if (twitter) lines.push('<meta name="twitter:site" content="' + escAttr(twitter.startsWith('@') ? twitter : '@' + twitter) + '">');
    if (t) lines.push('<meta name="twitter:title" content="' + escAttr(t) + '">');
    if (d) lines.push('<meta name="twitter:description" content="' + escAttr(d) + '">');
    if (img && /^https?:\/\//i.test(img)) lines.push('<meta name="twitter:image" content="' + escAttr(img) + '">');

    const schemaType = schemaEl ? schemaEl.value : 'none';
    if (schemaType && schemaType !== 'none') {
      const ld = { '@context': 'https://schema.org', '@type': schemaType };
      if (schemaType === 'Article') {
        if (t) ld.headline = t;
        if (d) ld.description = d;
        if (u && /^https?:\/\//i.test(u)) ld.mainEntityOfPage = u;
        if (img && /^https?:\/\//i.test(img)) ld.image = img;
        if (author) ld.author = { '@type': 'Person', name: author };
        if (site) ld.publisher = { '@type': 'Organization', name: site };
      } else {
        if (t) ld.name = t;
        if (d) ld.description = d;
        if (u && /^https?:\/\//i.test(u)) ld.url = u;
        if (img && /^https?:\/\//i.test(img)) ld.image = img;
        if (schemaType === 'SoftwareApplication') {
          ld.applicationCategory = 'UtilityApplication';
          ld.operatingSystem = 'Any';
        }
      }
      const safeJson = JSON.stringify(ld, null, 2).replace(/<\//g, '<\\/');
      lines.push('');
      lines.push('<!-- Schema.org JSON-LD -->');
      lines.push('<script type="application/ld+json">');
      lines.push(safeJson);
      lines.push('<\/script>');
    }

    output.textContent = lines.join('\n');
  }

  [titleEl, descEl, urlEl, imageEl, siteEl, robotsEl, authorEl, twitterEl, themeEl, schemaEl].forEach(function (el) {
    if (!el) return;
    el.addEventListener('input', generate);
    el.addEventListener('change', generate);
  });
  if (btnDesktop) btnDesktop.addEventListener('click', function () { setSerpMode(false); });
  if (btnMobile) btnMobile.addEventListener('click', function () { setSerpMode(true); });

  document.getElementById('btn-copy').addEventListener('click', function () { TOOLJIVA_UI.copyText(output.textContent, 'Meta tags copied'); });
  document.getElementById('btn-download').addEventListener('click', function () { TOOLJIVA_UI.downloadFile('meta-tags.html', output.textContent, 'text/html'); });
  document.getElementById('btn-sample').addEventListener('click', function () {
    titleEl.value = 'Free JSON Formatter & Validator | ToolJiva';
    descEl.value = 'Format, validate, and beautify JSON payloads instantly in your browser with zero uploads and clear syntax error feedback.';
    urlEl.value = 'https://tooljiva.com/tools/json-formatter';
    imageEl.value = 'https://tooljiva.com/assets/images/og-default.svg';
    siteEl.value = 'ToolJiva';
    if (authorEl) authorEl.value = 'ToolJiva Editorial';
    if (twitterEl) twitterEl.value = '@tooljiva';
    generate();
  });
  generate();
})();
