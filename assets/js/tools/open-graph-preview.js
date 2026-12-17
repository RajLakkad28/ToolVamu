(function () {
  const titleEl = document.getElementById('og-title');
  const descEl = document.getElementById('og-desc');
  const urlEl = document.getElementById('og-url');
  const siteEl = document.getElementById('og-site');
  const imgEl = document.getElementById('og-img');
  const typeEl = document.getElementById('og-type');
  const localeEl = document.getElementById('og-locale');
  const twCardEl = document.getElementById('og-tw-card');
  const twSiteEl = document.getElementById('og-tw-site');
  const titleLen = document.getElementById('og-title-len');
  const descLen = document.getElementById('og-desc-len');
  const cardWrap = document.getElementById('og-card-wrap');
  const prevImg = document.getElementById('og-prev-img');
  const prevDomain = document.getElementById('og-prev-domain');
  const prevTitle = document.getElementById('og-prev-title');
  const prevDesc = document.getElementById('og-prev-desc');
  const platFb = document.getElementById('og-plat-fb');
  const platX = document.getElementById('og-plat-x');
  const platSlack = document.getElementById('og-plat-slack');
  let platform = 'fb';

  function applyPlatformStyle() {
    if (!cardWrap) return;
    [platFb, platX, platSlack].forEach(function (btn) {
      if (!btn) return;
      const active = (btn === platFb && platform === 'fb') || (btn === platX && platform === 'x') || (btn === platSlack && platform === 'slack');
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });
    cardWrap.style.borderRadius = platform === 'x' ? '14px' : platform === 'slack' ? '6px' : 'var(--radius-md)';
    cardWrap.style.borderLeft = platform === 'slack' ? '4px solid var(--color-primary)' : '1px solid var(--color-border)';
  }

  function update() {
    const t = titleEl.value.trim();
    const d = descEl.value.trim();
    if (titleLen) titleLen.textContent = t.length + ' / 60';
    if (descLen) descLen.textContent = d.length + ' / 160';
    prevTitle.textContent = t || 'Your Page Title Appears Here';
    prevDesc.textContent = d || 'Add a compelling description to preview how your shared link will look on social media.';
    let domainText = 'EXAMPLE.COM';
    try {
      const parsed = new URL(urlEl.value.trim());
      domainText = parsed.hostname;
    } catch (_) {}
    const siteName = siteEl ? siteEl.value.trim() : '';
    prevDomain.textContent = platform === 'fb' ? domainText.toUpperCase() : (siteName ? siteName + ' · ' + domainText : domainText);
    const imgUrl = imgEl.value.trim();
    const twCard = twCardEl ? twCardEl.value : 'summary_large_image';
    if (imgUrl && /^https?:\/\//i.test(imgUrl)) {
      prevImg.onerror = function () { prevImg.style.display = 'none'; };
      prevImg.src = imgUrl;
      prevImg.style.display = 'block';
      prevImg.style.maxHeight = (platform === 'x' && twCard === 'summary') ? '120px' : '220px';
    } else {
      prevImg.style.display = 'none';
    }
    applyPlatformStyle();
  }

  [titleEl, descEl, urlEl, siteEl, imgEl, typeEl, localeEl, twCardEl, twSiteEl].forEach(function (el) {
    if (!el) return;
    el.addEventListener('input', update);
    el.addEventListener('change', update);
  });
  if (platFb) platFb.addEventListener('click', function () { platform = 'fb'; update(); });
  if (platX) platX.addEventListener('click', function () { platform = 'x'; update(); });
  if (platSlack) platSlack.addEventListener('click', function () { platform = 'slack'; update(); });
  document.getElementById('btn-sample').addEventListener('click', function () {
    titleEl.value = 'ToolJiva — Powerful Online Tools. Made Simple.';
    descEl.value = '50 fast, free, privacy-first online tools for developers, writers, SEO, and everyday tasks.';
    urlEl.value = 'https://tooljiva.com/';
    if (siteEl) siteEl.value = 'ToolJiva';
    imgEl.value = 'https://tooljiva.com/assets/images/og-default.svg';
    if (typeEl) typeEl.value = 'website';
    if (localeEl) localeEl.value = 'en_US';
    if (twCardEl) twCardEl.value = 'summary_large_image';
    if (twSiteEl) twSiteEl.value = '@tooljiva';
    update();
  });
  const copyBtn = document.getElementById('btn-copy-og');
  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      const esc = function (s) { return String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); };
      const ogType = typeEl ? typeEl.value : 'website';
      const ogLocale = localeEl ? localeEl.value.trim() : '';
      const twCard = twCardEl ? twCardEl.value : (imgEl.value.trim() ? 'summary_large_image' : 'summary');
      const twSite = twSiteEl ? twSiteEl.value.trim() : '';
      const lines = ['<meta property="og:type" content="' + esc(ogType) + '">'];
      if (ogLocale) lines.push('<meta property="og:locale" content="' + esc(ogLocale) + '">');
      if (siteEl && siteEl.value.trim()) lines.push('<meta property="og:site_name" content="' + esc(siteEl.value.trim()) + '">');
      if (titleEl.value.trim()) lines.push('<meta property="og:title" content="' + esc(titleEl.value.trim()) + '">');
      if (descEl.value.trim()) lines.push('<meta property="og:description" content="' + esc(descEl.value.trim()) + '">');
      if (urlEl.value.trim() && /^https?:\/\//i.test(urlEl.value.trim())) lines.push('<meta property="og:url" content="' + esc(urlEl.value.trim()) + '">');
      if (imgEl.value.trim() && /^https?:\/\//i.test(imgEl.value.trim())) lines.push('<meta property="og:image" content="' + esc(imgEl.value.trim()) + '">');
      lines.push('<meta name="twitter:card" content="' + esc(twCard) + '">');
      if (twSite) lines.push('<meta name="twitter:site" content="' + esc(twSite.startsWith('@') ? twSite : '@' + twSite) + '">');
      if (titleEl.value.trim()) lines.push('<meta name="twitter:title" content="' + esc(titleEl.value.trim()) + '">');
      if (descEl.value.trim()) lines.push('<meta name="twitter:description" content="' + esc(descEl.value.trim()) + '">');
      if (imgEl.value.trim() && /^https?:\/\//i.test(imgEl.value.trim())) lines.push('<meta name="twitter:image" content="' + esc(imgEl.value.trim()) + '">');
      TOOLJIVA_UI.copyText(lines.join('\n'), 'OG & Twitter Card tags copied');
    });
  }
  update();
})();
