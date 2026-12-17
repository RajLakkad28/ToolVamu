(function () {
  const input = document.getElementById('html-input');
  const fileInput = document.getElementById('html-file');
  const output = document.getElementById('html-output');
  const previewFrame = document.getElementById('html-preview');
  const tabCode = document.getElementById('tab-code');
  const tabPreview = document.getElementById('tab-preview');
  const indentSel = document.getElementById('html-indent');
  const stripCommentsChk = document.getElementById('html-strip-comments');
  const statusEl = document.getElementById('tool-status');
  const statsEl = document.getElementById('html-stats');

  let lastText = '';
  let activeTab = 'code';

  const SAMPLE = '<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8"><title>ToolJiva</title></head><body><section class="hero" data-hint="a > b"><!-- Main hero --><div class="container"><h1>Hello ToolJiva</h1><p>Fast, free browser tools.</p><img src="logo.png" alt="Logo"><br><pre>  line 1\n    line 2</pre><script>if (1 < 2 && 3 > 1) console.log("ok");</script></div></section></body></html>';
  const VOID_TAGS = new Set(['area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr']);
  const RAW_TAGS = new Set(['script', 'style']);
  const PRE_TAGS = new Set(['pre', 'textarea']);

  function esc(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // O(n) single-pass quote-aware tag & attribute highlighter (zero marker collisions)
  function highlightTag(tag) {
    const out = ['<span class="json-key">', esc(tag[0])];
    let i = 1;
    const len = tag.length;
    if (tag[1] === '/' || tag[1] === '!') { out.push(esc(tag[1])); i++; }
    while (i < len && !/[\s/>]/.test(tag[i])) { out.push(esc(tag[i])); i++; }
    out.push('</span>');
    while (i < len) {
      if (/\s/.test(tag[i])) {
        let j = i;
        while (j < len && /\s/.test(tag[j])) j++;
        out.push(esc(tag.slice(i, j)));
        i = j;
      } else if (tag[i] === '/' || tag[i] === '>') {
        out.push('<span class="json-key">', esc(tag.slice(i)), '</span>');
        break;
      } else {
        let j = i;
        while (j < len && !/[\s=/>]/.test(tag[j])) j++;
        const attrName = tag.slice(i, j);
        let k = j;
        while (k < len && /\s/.test(tag[k])) k++;
        if (tag[k] === '=') {
          let v = k + 1;
          while (v < len && /\s/.test(tag[v])) v++;
          if (tag[v] === '"' || tag[v] === "'") {
            const q = tag[v];
            let end = v + 1;
            while (end < len && tag[end] !== q) end++;
            if (end < len) end++;
            out.push('<span class="json-num">', esc(attrName), '</span>', esc(tag.slice(j, v)), '<span class="json-str">', esc(tag.slice(v, end)), '</span>');
            i = end;
            continue;
          }
        }
        out.push('<span class="json-num">', esc(attrName), '</span>');
        i = j;
      }
    }
    return out.join('');
  }

  function highlightHtml(html) {
    const out = [];
    let i = 0;
    const len = html.length;
    while (i < len) {
      if (html.startsWith('<!--', i)) {
        const end = html.indexOf('-->', i + 4);
        const stop = end === -1 ? len : end + 3;
        out.push('<span class="json-null">', esc(html.slice(i, stop)), '</span>');
        i = stop;
      } else if (html[i] === '<') {
        let end = i + 1;
        let q = '';
        while (end < len) {
          const c = html[end];
          if (q) { if (c === q) q = ''; }
          else if (c === '"' || c === "'") q = c;
          else if (c === '>') { end++; break; }
          end++;
        }
        out.push(highlightTag(html.slice(i, end)));
        i = end;
      } else {
        const next = html.indexOf('<', i);
        const stop = next === -1 ? len : next;
        out.push(esc(html.slice(i, stop)));
        i = stop;
      }
    }
    return out.join('');
  }

  // Quote-aware HTML5 Lexer preserving <script>, <style>, <pre>, and <textarea> content intact
  function tokenizeHtml(src) {
    const tokens = [];
    let i = 0;
    const len = src.length;
    while (i < len) {
      if (src.startsWith('<!--', i)) {
        const end = src.indexOf('-->', i + 4);
        const stop = end === -1 ? len : end + 3;
        tokens.push({ type: 'comment', text: src.slice(i, stop) });
        i = stop;
      } else if (src[i] === '<') {
        let end = i + 1;
        let q = '';
        while (end < len) {
          const c = src[end];
          if (q) { if (c === q) q = ''; }
          else if (c === '"' || c === "'") q = c;
          else if (c === '>') { end++; break; }
          end++;
        }
        const tag = src.slice(i, end);
        i = end;
        if (/^<!/i.test(tag)) {
          tokens.push({ type: 'doctype', text: tag });
          continue;
        }
        if (/^<\//.test(tag)) {
          const cm = tag.match(/^<\/\s*([a-zA-Z0-9-]+)/);
          tokens.push({ type: 'close', tag: cm ? cm[1].toLowerCase() : '', text: tag });
          continue;
        }
        const om = tag.match(/^<\s*([a-zA-Z0-9-]+)/);
        const tagName = om ? om[1].toLowerCase() : '';
        const isSelf = /\/>$/.test(tag) || VOID_TAGS.has(tagName);
        tokens.push({ type: 'open', tag: tagName, self: isSelf, text: tag });

        // Read until matching closing tag for raw/preformatted blocks
        if (!isSelf && (RAW_TAGS.has(tagName) || PRE_TAGS.has(tagName))) {
          const closePattern = new RegExp('<\\/\\s*' + tagName + '\\s*>', 'i');
          const rest = src.slice(i);
          const m = closePattern.exec(rest);
          if (m) {
            const inner = rest.slice(0, m.index);
            if (inner) tokens.push({ type: 'raw', tag: tagName, text: inner });
            tokens.push({ type: 'close', tag: tagName, text: rest.slice(m.index, m.index + m[0].length) });
            i += m.index + m[0].length;
          } else {
            if (rest) tokens.push({ type: 'raw', tag: tagName, text: rest });
            i = len;
          }
        }
      } else {
        const next = src.indexOf('<', i);
        const stop = next === -1 ? len : next;
        tokens.push({ type: 'text', text: src.slice(i, stop) });
        i = stop;
      }
    }
    return tokens;
  }

  function formatHtml(raw, indentUnit, stripComments) {
    const tokens = tokenizeHtml(raw);
    const out = [];
    let depth = 0;

    for (let idx = 0; idx < tokens.length; idx++) {
      const tok = tokens[idx];
      if (tok.type === 'comment') {
        if (!stripComments) out.push(indentUnit.repeat(depth) + tok.text.trim());
      } else if (tok.type === 'doctype') {
        out.push(tok.text.trim());
      } else if (tok.type === 'open') {
        // Keep short leaf <h1>Text</h1> inline cleanly on a single line
        const nxt1 = tokens[idx + 1];
        const nxt2 = tokens[idx + 2];
        if (!tok.self && nxt1 && nxt1.type === 'text' && nxt2 && nxt2.type === 'close' && nxt2.tag === tok.tag) {
          const inlineText = nxt1.text.replace(/\s+/g, ' ').trim();
          if (inlineText.length <= 90) {
            out.push(indentUnit.repeat(depth) + tok.text.trim() + inlineText + nxt2.text.trim());
            idx += 2;
            continue;
          }
        }
        // Keep <pre>/<textarea> compact when single raw line or preserve inner newlines faithfully
        if (!tok.self && PRE_TAGS.has(tok.tag) && nxt1 && nxt1.type === 'raw' && nxt2 && nxt2.type === 'close' && nxt2.tag === tok.tag) {
          out.push(indentUnit.repeat(depth) + tok.text.trim() + nxt1.text + nxt2.text.trim());
          idx += 2;
          continue;
        }
        out.push(indentUnit.repeat(depth) + tok.text.trim());
        if (!tok.self) depth++;
      } else if (tok.type === 'close') {
        depth = Math.max(0, depth - 1);
        out.push(indentUnit.repeat(depth) + tok.text.trim());
      } else if (tok.type === 'raw') {
        const cleaned = tok.text.replace(/^\r?\n/, '').replace(/\r?\n[ \t]*$/, '');
        if (cleaned.trim()) {
          cleaned.split(/\r?\n/).forEach(function (line) {
            out.push(indentUnit.repeat(depth) + line);
          });
        }
      } else if (tok.type === 'text') {
        const t = tok.text.replace(/\s+/g, ' ').trim();
        if (t) out.push(indentUnit.repeat(depth) + t);
      }
    }
    return out.join('\n');
  }

  function minifyHtml(raw, stripComments) {
    const tokens = tokenizeHtml(raw);
    const out = [];
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (tok.type === 'comment') {
        if (!stripComments) out.push(tok.text.trim());
      } else if (tok.type === 'raw') {
        // Preserve <pre>/<textarea>/<script> raw body intact during minification!
        out.push(tok.text);
      } else if (tok.type === 'text') {
        const collapsed = tok.text.replace(/\s+/g, ' ');
        if (collapsed === ' ') {
          const prev = tokens[i - 1], next = tokens[i + 1];
          // Keep single space only if adjacent text or inline anchor/span needs separation
          if (prev && next && !/^<\/?(html|head|body|div|section|article|header|footer|main|nav|ul|ol|li|p|h[1-6]|table|thead|tbody|tr|td|th)\b/i.test(next.text)) {
            out.push(' ');
          }
        } else {
          out.push(collapsed.trim());
        }
      } else {
        out.push(tok.text.trim());
      }
    }
    return out.join('').trim();
  }

  function setHtmlTab(tab) {
    activeTab = tab;
    if (tabCode && tabPreview) {
      tabCode.classList.toggle('active', tab === 'code');
      tabCode.setAttribute('aria-selected', tab === 'code' ? 'true' : 'false');
      tabPreview.classList.toggle('active', tab === 'preview');
      tabPreview.setAttribute('aria-selected', tab === 'preview' ? 'true' : 'false');
    }
    if (output) output.style.display = tab === 'code' ? '' : 'none';
    if (previewFrame) previewFrame.style.display = tab === 'preview' ? 'block' : 'none';
  }

  function updatePreview(rawHtml) {
    if (!previewFrame) return;
    const baseStyle = '<style>body{font-family:system-ui,-apple-system,sans-serif;padding:16px;margin:0;color:#111827;line-height:1.5;background:#fff}img{max-width:100%;height:auto}</style>';
    previewFrame.srcdoc = /<html[\s>]/i.test(rawHtml) ? rawHtml : baseStyle + rawHtml;
  }

  function updateStats(raw, outText, isMin) {
    if (!statsEl) return;
    const r = new Blob([raw]).size;
    const o = new Blob([outText]).size;
    const lines = outText ? outText.split('\n').length : 0;
    const openTags = (raw.match(/<[a-zA-Z][^>]*>/g) || []).length;
    const pct = r > 0 ? (((r - o) / r) * 100).toFixed(1) : '0.0';
    statsEl.innerHTML =
      '<div class="stat-card"><div class="stat-value">' + lines + '</div><div class="stat-label">Lines</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + openTags + '</div><div class="stat-label">Tags</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + r.toLocaleString() + ' B</div><div class="stat-label">Input Size</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + o.toLocaleString() + ' B</div><div class="stat-label">' + (isMin ? 'Output (-' + Math.max(0, parseFloat(pct)).toFixed(1) + '%)' : 'Output Size') + '</div></div>';
  }

  function run(minify) {
    const raw = input.value.replace(/^\uFEFF/, '').trim();
    if (!raw) {
      output.innerHTML = ''; lastText = '';
      if (previewFrame) previewFrame.srcdoc = '';
      if (statsEl) statsEl.innerHTML = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Paste HTML markup or drop an .html file first.');
      return;
    }
    if (TOOLJIVA_UI.checkTextSize && !TOOLJIVA_UI.checkTextSize(raw, 3000000, statusEl)) return;
    const strip = stripCommentsChk && stripCommentsChk.checked;
    const unit = indentSel.value === 'tab' ? '\t' : ' '.repeat(parseInt(indentSel.value, 10) || 2);
    const out = minify ? minifyHtml(raw, strip) : formatHtml(raw, unit, strip);
    lastText = out;
    output.innerHTML = out.length <= 150000 ? highlightHtml(out) : esc(out);
    updatePreview(out);
    updateStats(raw, out, minify);
    TOOLJIVA_UI.setStatus(statusEl, 'success', minify ? 'HTML minified safely (pre/script blocks preserved).' : 'HTML formatted with quote-aware lexer & syntax highlighting.');
  }

  if (tabCode) tabCode.addEventListener('click', function () { setHtmlTab('code'); });
  if (tabPreview) tabPreview.addEventListener('click', function () {
    setHtmlTab('preview');
    if (lastText) updatePreview(lastText);
    else if (input.value.trim()) updatePreview(input.value);
  });
  document.getElementById('btn-format').addEventListener('click', function () { run(false); });
  document.getElementById('btn-minify').addEventListener('click', function () { run(true); });
  document.getElementById('btn-sample').addEventListener('click', function () { input.value = SAMPLE; input.dispatchEvent(new Event('input')); run(false); });
  document.getElementById('btn-copy').addEventListener('click', function () { TOOLJIVA_UI.copyText(lastText, 'HTML copied'); });
  document.getElementById('btn-download').addEventListener('click', function () { TOOLJIVA_UI.downloadFile('formatted.html', lastText, 'text/html'); });
  document.getElementById('btn-clear').addEventListener('click', function () {
    input.value = ''; output.innerHTML = ''; lastText = '';
    if (previewFrame) previewFrame.srcdoc = '';
    if (statsEl) statsEl.innerHTML = '';
    setHtmlTab('code');
    TOOLJIVA_UI.setStatus(statusEl, '', '');
    input.dispatchEvent(new Event('input'));
  });
  if (fileInput) {
    fileInput.addEventListener('change', function () {
      const f = fileInput.files && fileInput.files[0];
      if (!f) return;
      if (TOOLJIVA_UI.checkFileSize && !TOOLJIVA_UI.checkFileSize(f, 5, statusEl)) return;
      const reader = new FileReader();
      reader.onerror = function () { TOOLJIVA_UI.setStatus(statusEl, 'error', 'Could not read the selected file.'); };
      reader.onload = function (e) { input.value = e.target.result; input.dispatchEvent(new Event('input')); run(false); };
      reader.readAsText(f);
    });
  }
  indentSel.addEventListener('change', function () { if (input.value.trim()) run(false); });
  input.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') run(false); });
})();
