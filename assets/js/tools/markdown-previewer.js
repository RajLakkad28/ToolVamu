(function () {
  const input = document.getElementById('md-input');
  const fileInput = document.getElementById('md-file');
  const preview = document.getElementById('md-preview');
  const tocEl = document.getElementById('md-toc');
  const tabPreview = document.getElementById('tab-md-preview');
  const tabToc = document.getElementById('tab-md-toc');
  const statsEl = document.getElementById('md-stats');

  const MAX_CHARS = 300000;

  function esc(str) {
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function safeHref(url) {
    const u = url.trim();
    if (/^(https?:\/\/|\/|#)/i.test(u)) return esc(u);
    return '#';
  }

  function renderInline(line) {
    const codeSpans = [];
    let s = line.replace(/`([^`\n]{1,500})`/g, function (_, code) {
      codeSpans.push('<code>' + code + '</code>');
      return '\u0001CODE_' + (codeSpans.length - 1) + '\u0001';
    });
    s = s.replace(/!\[([^\]\n]{0,200})\]\(([^)\s\n]{1,500})\)/g, function (_, alt, url) {
          return '<img src="' + safeHref(url) + '" alt="' + alt + '" style="max-width:100%;border-radius:6px;">';
        })
        .replace(/\[([^\]\n]{1,200})\]\(([^)\s\n]{1,500})\)/g, function (_, txt, url) {
          return '<a href="' + safeHref(url) + '" target="_blank" rel="noopener">' + txt + '</a>';
        })
        .replace(/\*\*([^*\n]{1,500})\*\*/g, '<strong>$1</strong>')
        .replace(/__([^_\n]{1,500})__/g, '<strong>$1</strong>')
        .replace(/\*([^*\n]{1,500})\*/g, '<em>$1</em>')
        .replace(/~~([^~\n]{1,500})~~/g, '<del>$1</del>');
    return s.replace(/\u0001CODE_(\d+)\u0001/g, function (_, idx) { return codeSpans[Number(idx)] || ''; });
  }

  function parseTable(lines) {
    if (lines.length < 2) return null;
    if (!/^\s*\|?[\s:|\-]+\|?[\s:|\-]*$/.test(lines[1]) || !lines[1].includes('-')) return null;
    function splitRow(row) {
      const trimmed = row.trim().replace(/^\|/, '').replace(/\|$/, '');
      return trimmed.split('|').map(function (c) { return c.trim(); });
    }
    const headers = splitRow(lines[0]);
    const rows = lines.slice(2).map(splitRow);
    return '<div class="data-table-wrap"><table class="data-table"><thead><tr>' +
      headers.map(function (h) { return '<th>' + renderInline(esc(h)) + '</th>'; }).join('') +
      '</tr></thead><tbody>' +
      rows.map(function (r) {
        return '<tr>' + headers.map(function (_, i) { return '<td>' + renderInline(esc(r[i] || '')) + '</td>'; }).join('') + '</tr>';
      }).join('') + '</tbody></table></div>';
  }

  function slugifyHeading(text, seen) {
    let base = text.toLowerCase().replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-') || 'section';
    let slug = base;
    let n = 2;
    while (seen[slug]) { slug = base + '-' + n++; }
    seen[slug] = true;
    return slug;
  }

  let lastHeadings = [];

  function renderMd(md) {
    lastHeadings = [];
    if (md.length > MAX_CHARS) {
      return '<p style="color:var(--color-error);">Document exceeds ' + MAX_CHARS.toLocaleString() + ' characters. Trim input to preview smoothly.</p>';
    }
    const rawLines = md.replace(/\r\n?/g, '\n').split('\n');
    const out = [];
    const seenSlugs = Object.create(null);
    let i = 0;

    while (i < rawLines.length) {
      const line = rawLines[i];
      const trimmed = line.trim();
      if (!trimmed) { i++; continue; }

      const fenceMatch = line.match(/^(`{3,}|~{3,})(.*)$/);
      if (fenceMatch) {
        const fence = fenceMatch[1][0].repeat(fenceMatch[1].length);
        const lang = fenceMatch[2].trim().split(/\s+/)[0];
        const buf = [];
        i++;
        while (i < rawLines.length && !rawLines[i].trim().startsWith(fence)) { buf.push(rawLines[i]); i++; }
        i++;
        const langAttr = lang ? ' data-lang="' + esc(lang) + '"' : '';
        out.push('<pre><code' + langAttr + '>' + esc(buf.join('\n')) + '</code></pre>');
        continue;
      }

      if (/^(?:---+|___+|\*\*\*+)$/.test(trimmed)) { out.push('<hr>'); i++; continue; }

      const hMatch = line.match(/^(#{1,6})\s+(.*)$/);
      if (hMatch) {
        const lvl = hMatch[1].length;
        const rawTitle = hMatch[2].trim();
        const slug = slugifyHeading(rawTitle, seenSlugs);
        lastHeadings.push({ level: lvl, text: rawTitle, id: slug });
        out.push('<h' + lvl + ' id="' + esc(slug) + '">' + renderInline(esc(rawTitle)) + '</h' + lvl + '>');
        i++; continue;
      }

      if (/^>\s?/.test(line)) {
        const qLines = [];
        while (i < rawLines.length && /^>\s?/.test(rawLines[i])) { qLines.push(renderInline(esc(rawLines[i].replace(/^>\s?/, '')))); i++; }
        out.push('<blockquote style="border-left:3px solid var(--color-primary);padding-left:12px;margin:8px 0;color:var(--color-text-secondary);">' + qLines.join('<br>') + '</blockquote>');
        continue;
      }

      if (line.includes('|') && i + 1 < rawLines.length && /^\s*\|?[\s:|\-]+\|?/.test(rawLines[i + 1]) && rawLines[i + 1].includes('-')) {
        const tLines = [];
        while (i < rawLines.length && rawLines[i].includes('|') && rawLines[i].trim()) { tLines.push(rawLines[i]); i++; }
        const tableHtml = parseTable(tLines);
        if (tableHtml) { out.push(tableHtml); continue; }
      }

      if (/^\s*[-*+]\s+/.test(line)) {
        const items = [];
        while (i < rawLines.length && /^\s*[-*+]\s+/.test(rawLines[i])) {
          const body = rawLines[i].replace(/^\s*[-*+]\s+/, '');
          const taskM = body.match(/^\[(x|X| )\]\s+(.*)$/);
          if (taskM) {
            const checked = taskM[1].toLowerCase() === 'x';
            items.push('<li style="list-style:none;"><input type="checkbox" disabled' + (checked ? ' checked' : '') + ' style="margin-right:6px;">' + renderInline(esc(taskM[2])) + '</li>');
          } else {
            items.push('<li>' + renderInline(esc(body)) + '</li>');
          }
          i++;
        }
        out.push('<ul>' + items.join('') + '</ul>');
        continue;
      }

      if (/^\s*\d+\.\s+/.test(line)) {
        const items = [];
        while (i < rawLines.length && /^\s*\d+\.\s+/.test(rawLines[i])) {
          items.push('<li>' + renderInline(esc(rawLines[i].replace(/^\s*\d+\.\s+/, ''))) + '</li>');
          i++;
        }
        out.push('<ol>' + items.join('') + '</ol>');
        continue;
      }

      const pLines = [];
      while (i < rawLines.length && rawLines[i].trim() && !/^(?:#{1,6}\s+|```|~~~|>\s?|[-*+]\s+|\d+\.\s+|---+|___+|\*\*\*+)/.test(rawLines[i].trim())) {
        pLines.push(renderInline(esc(rawLines[i])));
        i++;
      }
      out.push('<p>' + pLines.join('<br>') + '</p>');
    }
    return out.join('\n');
  }

  function updateStats(raw) {
    if (!statsEl) return;
    const trimmed = raw.trim();
    const words = trimmed ? trimmed.split(/\s+/).length : 0;
    const headings = (raw.match(/^#{1,6}\s+/gm) || []).length;
    const links = (raw.match(/\[[^\]]+\]\([^)]+\)/g) || []).length;
    const readMin = words ? Math.max(1, Math.ceil(words / 225)) : 0;
    statsEl.innerHTML =
      '<div class="stat-card"><div class="stat-value">' + words.toLocaleString() + '</div><div class="stat-label">Words</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + headings + '</div><div class="stat-label">Headings</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + links + '</div><div class="stat-label">Links</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + readMin + ' min</div><div class="stat-label">Est. Read Time</div></div>';
  }

  function renderToc() {
    if (!tocEl) return;
    if (!lastHeadings.length) {
      tocEl.innerHTML = '<div style="color:var(--color-text-muted);font-size:0.88rem;">Add Markdown headings (<code>#</code>, <code>##</code>, <code>###</code>) to generate a live Table of Contents.</div>';
      return;
    }
    tocEl.innerHTML = '<ul style="list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:6px;">' +
      lastHeadings.map(function (h) {
        const indent = (h.level - 1) * 16;
        return '<li style="padding-left:' + indent + 'px;font-size:0.88rem;">' +
          '<a href="#' + esc(h.id) + '" data-toc-id="' + esc(h.id) + '" style="color:var(--color-primary);text-decoration:none;font-weight:' + (h.level <= 2 ? '600' : '400') + ';">' +
          '<span style="color:var(--color-text-muted);margin-right:6px;font-family:var(--font-mono);font-size:0.75rem;">H' + h.level + '</span>' +
          esc(h.text) + '</a></li>';
      }).join('') + '</ul>';
  }

  function setMdTab(mode) {
    if (tabPreview && tabToc) {
      tabPreview.classList.toggle('active', mode === 'preview');
      tabPreview.setAttribute('aria-selected', mode === 'preview' ? 'true' : 'false');
      tabToc.classList.toggle('active', mode === 'toc');
      tabToc.setAttribute('aria-selected', mode === 'toc' ? 'true' : 'false');
    }
    if (preview) preview.style.display = mode === 'preview' ? '' : 'none';
    if (tocEl) tocEl.style.display = mode === 'toc' ? '' : 'none';
  }

  function update() {
    preview.innerHTML = renderMd(input.value);
    renderToc();
    updateStats(input.value);
  }
  const debouncedUpdate = TOOLJIVA_UI.debounce ? TOOLJIVA_UI.debounce(update, 140) : update;

  if (tabPreview) tabPreview.addEventListener('click', function () { setMdTab('preview'); });
  if (tabToc) tabToc.addEventListener('click', function () { setMdTab('toc'); });
  if (tocEl) {
    tocEl.addEventListener('click', function (e) {
      const link = e.target && e.target.closest ? e.target.closest('[data-toc-id]') : null;
      if (!link) return;
      e.preventDefault();
      const targetId = link.getAttribute('data-toc-id');
      setMdTab('preview');
      const targetEl = document.getElementById(targetId);
      if (targetEl && targetEl.scrollIntoView) targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  function insertSnippet(snippet) {
    const start = input.selectionStart || 0;
    const end = input.selectionEnd || 0;
    input.value = input.value.slice(0, start) + snippet + input.value.slice(end);
    input.focus();
    input.dispatchEvent(new Event('input'));
    update();
  }

  document.querySelectorAll('[data-md]').forEach(function (btn) {
    btn.addEventListener('click', function () { insertSnippet(btn.getAttribute('data-md')); });
  });

  if (fileInput) {
    fileInput.addEventListener('change', function () {
      const f = fileInput.files && fileInput.files[0];
      if (!f) return;
      if (TOOLJIVA_UI.checkFileSize && !TOOLJIVA_UI.checkFileSize(f, 5)) return;
      const reader = new FileReader();
      reader.onerror = function () { TOOLJIVA_UI.showToast('Could not read the selected Markdown file.'); };
      reader.onload = function (e) { input.value = e.target.result; input.dispatchEvent(new Event('input')); update(); };
      reader.readAsText(f);
    });
  }

  input.addEventListener('input', function () {
    if (input.value.length > 3000) debouncedUpdate();
    else update();
  });
  document.getElementById('btn-sample').addEventListener('click', function () {
    input.value = '# ToolJiva Markdown Preview\n\nWrite **bold**, *italic*, ~~strikethrough~~, and `*protected inline code*` cleanly.\n\n## Features\n\n- [x] Live side-by-side preview\n- [x] Safe HTML escaping & tables\n- [ ] Cloud sync *(never needed — local only)*\n\n| Feature | Status |\n|---|---|\n| Tables | Supported |\n| Task Lists | Supported |\n\n> Everything renders locally inside your browser.\n\n```js\nconst hello = "ToolJiva";\n```';
    input.dispatchEvent(new Event('input'));
    update();
  });
  document.getElementById('btn-copy-html').addEventListener('click', function () { TOOLJIVA_UI.copyText(preview.innerHTML, 'Rendered HTML copied'); });
  document.getElementById('btn-download').addEventListener('click', function () { TOOLJIVA_UI.downloadFile('document.md', input.value, 'text/markdown'); });
  document.getElementById('btn-download-html').addEventListener('click', function () { TOOLJIVA_UI.downloadFile('document.html', preview.innerHTML, 'text/html'); });
  document.getElementById('btn-clear').addEventListener('click', function () { input.value = ''; update(); input.dispatchEvent(new Event('input')); });
  update();
})();
