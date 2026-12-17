document.addEventListener('DOMContentLoaded', function () { setTimeout(function () {
  const kind = document.body.dataset.tjKind, slug = document.body.dataset.toolSlug;
  const ws = document.querySelector('.tool-workspace');
  if (!kind || !ws) return;
  const UI = window.TOOLJIVA_UI;
  const say = m => UI && UI.showToast(m);
  const el = (tag, props) => Object.assign(document.createElement(tag), props);
  const button = (text, fn) => { const b = el('button', { type: 'button', className: 'btn btn-secondary btn-sm', textContent: text }); b.onclick = fn; return b; };

  const tips = {
    code: 'Ctrl+Enter runs the tool. Tab indents; press Esc then Tab to leave the editor.',
    text: 'Ctrl+Enter runs the tool.',
    image: 'Drop an image, browse, or paste one with Ctrl+V.',
    generator: 'Press R for a new result.',
    security: 'Your input is processed in this browser.',
    convert: 'Press Enter to update the result.',
    seo: 'Fill in the fields, then copy the generated code.'
  };
  const bar = el('div', { className: 'tj-bar' }), actions = el('div');
  bar.append(el('span', { textContent: tips[kind] }), actions);
  ws.prepend(bar);

  /* Remember option choices (never typed text or passwords) */
  let sel = 'select[id],input[type=checkbox][id],input[type=radio][id],input[type=range][id]';
  if (kind === 'generator') sel += ',input[type=number][id]';
  const opts = [...ws.querySelectorAll(sel)], key = 'tj-opts-' + slug;
  const isToggle = o => o.type === 'checkbox' || o.type === 'radio';
  const read = o => isToggle(o) ? o.checked : o.value;
  const write = (o, v) => {
    if (v === undefined || read(o) === v) return;
    if (o.tagName === 'SELECT' && ![...o.options].some(x => x.value === v)) return;
    if (isToggle(o)) o.checked = v; else o.value = v;
    ['input', 'change'].forEach(t => o.dispatchEvent(new Event(t, { bubbles: true })));
  };
  if (opts.length) {
    const defaults = opts.map(read);
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(key)) || {}; } catch (e) {}
    opts.forEach(o => write(o, saved[o.id]));
    ws.addEventListener('change', () => {
      try { localStorage.setItem(key, JSON.stringify(Object.fromEntries(opts.map(o => [o.id, read(o)])))); } catch (e) {}
    });
    actions.append(button('Reset options', () => {
      opts.forEach((o, i) => write(o, defaults[i]));
      try { localStorage.removeItem(key); } catch (e) {}
      say('Options reset');
    }));
  }

  /* Chain steps: move the output back into the input */
  const areas = ws.querySelectorAll('textarea');
  const out = ws.querySelector('.tool-panes > .tool-pane:last-child pre.tool-output-box');
  const skip = ['jwt-decoder', 'regex-tester', 'markdown-previewer', 'meta-tag-generator', 'open-graph-preview', 'sitemap-xml-generator'];
  if ((kind === 'code' || kind === 'text') && areas.length === 1 && out && !skip.includes(slug)) {
    const initial = out.textContent;
    actions.append(button('Use output as input', () => {
      const shown = [...out.parentElement.closest('.tool-pane').querySelectorAll('pre.tool-output-box')].find(p => p.offsetParent) || out;
      const text = shown.textContent;
      if (!text.trim() || text === initial) return say('Run the tool first');
      const t = areas[0];
      t.focus(); t.select();
      if (!document.execCommand('insertText', false, text)) t.value = text;
      t.dispatchEvent(new Event('input', { bubbles: true }));
    }));
  }

  if (kind === 'code') areas.forEach(t => {
    let esc = false;
    t.addEventListener('keydown', e => {
      if (e.key === 'Escape') { esc = true; return; }
      if (e.key === 'Tab' && !e.shiftKey && !esc && !t.readOnly && t.selectionStart === t.selectionEnd) {
        e.preventDefault();
        t.setRangeText('  ', t.selectionStart, t.selectionEnd, 'end');
        t.dispatchEvent(new Event('input', { bubbles: true }));
      }
      esc = false;
    });
  });

  const file = ws.querySelector('input[type=file]');
  if (kind === 'image' && file) document.addEventListener('paste', e => {
    const found = [...e.clipboardData.files].filter(f => f.type.startsWith('image/'));
    if (!found.length) return;
    e.preventDefault();
    const dt = new DataTransfer();
    (file.multiple ? found : found.slice(0, 1)).forEach(f => dt.items.add(f));
    file.files = dt.files;
    file.dispatchEvent(new Event('change', { bubbles: true }));
  });

  if (kind === 'generator') document.addEventListener('keydown', e => {
    const go = document.getElementById('btn-generate');
    if (go && e.key.toLowerCase() === 'r' && !e.ctrlKey && !e.metaKey && !e.altKey && !e.target.closest('input,textarea,select')) go.click();
  });
  if (kind === 'convert') ws.addEventListener('keydown', e => {
    const go = ws.querySelector('.btn-primary');
    if (go && e.key === 'Enter' && !e.ctrlKey && !e.metaKey && e.target.matches('input')) go.click();
  });

  /* Earlier results, held in memory only and gone when the page closes */
  const result = ws.querySelector('#pw-output,#uuid-output,#st-output,#rs-output');
  if (result) {
    const box = el('div', { className: 'tj-history', hidden: true }), list = el('ul');
    box.append(el('strong', { textContent: 'Earlier results (cleared when you leave)' }), list);
    (ws.querySelector('.tool-body') || ws).append(box);
    let current = result.textContent.trim(), timer;
    new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(() => {
      const next = result.textContent.trim();
      if (next === current) return;
      const old = current; current = next;
      if (!old || /\b(click|press|will appear)\b/i.test(old)) return;
      const li = el('li');
      li.append(el('code', { textContent: old }), button('Copy', () => UI && UI.copyText(old, 'Copied')));
      list.prepend(li); box.hidden = false;
      if (list.children.length > 5) list.lastChild.remove();
    }, 700); }).observe(result, { childList: true, characterData: true, subtree: true });
  }
}, 0); });

/* Tool-specific layer: one-click presets, limit meters, live helpers */
document.addEventListener('DOMContentLoaded', () => setTimeout(() => {
  const slug = document.body.dataset.toolSlug, ws = document.querySelector('.tool-workspace');
  if (!slug || !ws) return;
  const $ = id => document.getElementById(id);
  const el = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls || '', textContent: text || '' });
  const fire = n => ['input', 'change'].forEach(t => n.dispatchEvent(new Event(t, { bubbles: true })));
  const set = (id, v) => { const n = $(id); if (!n) return; if (typeof v === 'boolean') n.checked = v; else n.value = v; fire(n); };
  const pw = (n, sym, al = true) => ({ 'pw-length': n, 'pw-upper': al, 'pw-lower': al, 'pw-numbers': true, 'pw-symbols': sym });
  const size = (w, h) => ({ 'ir-lock': false, 'ir-width': w, 'ir-height': h });
  const P = {
    'password-generator': { 'PIN': pw(6, false, false), 'Website login': pw(16, true), 'Wi-Fi': pw(20, false), 'Maximum': pw(32, true) },
    'image-compressor': { 'Under 100 KB': { 'ic-target-kb': 100 }, 'Under 500 KB': { 'ic-target-kb': 500 }, 'Web width 1600px': { 'ic-maxwidth': 1600 } },
    'image-resizer': { 'Instagram post': size(1080, 1080), 'Story': size(1080, 1920), 'YouTube thumbnail': size(1280, 720), 'Link preview': size(1200, 630) },
    'cron-expression-generator': { 'Every 5 minutes': { 'cron-raw': '*/5 * * * *' }, 'Daily midnight': { 'cron-raw': '0 0 * * *' }, 'Weekdays 9 AM': { 'cron-raw': '0 9 * * 1-5' }, 'Monthly': { 'cron-raw': '0 0 1 * *' } },
    'regex-tester': { 'Email': { 'regex-pattern': '[\\w.+-]+@[\\w-]+\\.[\\w.]+' }, 'URL': { 'regex-pattern': 'https?:\\/\\/[^\\s]+' }, 'Date YYYY-MM-DD': { 'regex-pattern': '\\d{4}-\\d{2}-\\d{2}' } },
    'robots-txt-generator': { 'Allow everything': { 'rb-disallow': '', 'rb-allow': '/' }, 'Hide admin': { 'rb-disallow': '/admin/', 'rb-allow': '/' }, 'Block everything': { 'rb-disallow': '/', 'rb-allow': '' } },
    'uuid-generator': { '1 ID': { 'uuid-count': 1 }, '10 IDs': { 'uuid-count': 10 }, '100 IDs': { 'uuid-count': 100 } },
    'random-string-generator': { '8 chars': { 'rs-len': 8 }, '16 chars': { 'rs-len': 16 }, '64 chars': { 'rs-len': 64 } },
    'secure-token-generator': { '128-bit': { 'st-bytes': 16 }, '256-bit': { 'st-bytes': 32 }, '512-bit': { 'st-bytes': 64 } },
    'lorem-ipsum-generator': { 'Short': { 'lorem-count': 2 }, 'Page': { 'lorem-count': 5 }, 'Long': { 'lorem-count': 12 } },
    'file-size-converter': { '25': { 'fs-val': 25 }, '100': { 'fs-val': 100 }, '700': { 'fs-val': 700 } }
  };
  const top = el('div', 'tj-pro');
  if (P[slug]) Object.entries(P[slug]).forEach(([name, values]) => {
    const b = el('button', 'tj-chip', name); b.type = 'button';
    b.onclick = () => {
      Object.entries(values).forEach(([id, v]) => set(id, v));
      top.querySelectorAll('.tj-chip').forEach(c => c.setAttribute('aria-pressed', c === b));
      if (/generator/.test(slug)) $('btn-generate')?.click();
    };
    top.append(b);
  });

  const area = ws.querySelector('textarea:not([readonly])');
  if (area && navigator.clipboard?.readText) {
    const b = el('button', 'tj-chip', 'Paste from clipboard'); b.type = 'button';
    b.onclick = async () => {
      try { area.value = await navigator.clipboard.readText(); fire(area); }
      catch (e) { window.TOOLJIVA_UI?.showToast('Press Ctrl+V to paste'); area.focus(); }
    };
    top.append(b);
  }
  if (top.children.length) (ws.querySelector('.tj-bar') || ws.firstElementChild).after(top);

  const meter = (label, max, read) => {
    const row = el('div', 'tj-meter'), name = el('span', '', label), bar = el('progress'), num = el('b');
    bar.max = max; row.append(name, bar, num);
    return { row, update() { const v = read(); bar.value = Math.min(v, max); num.textContent = v + ' / ' + max; row.classList.toggle('over', v > max); } };
  };
  const len = id => () => [...($(id)?.value || '')].length;
  const text = { 'word-counter': 'wc-input', 'character-counter': 'cc-input' }[slug];
  const limits = text ? [['X post', 280, text], ['SMS', 160, text], ['Meta description', 155, text], ['Instagram caption', 2200, text], ['LinkedIn post', 3000, text]]
    : slug === 'open-graph-preview' ? [['Title', 60, 'og-title'], ['Description', 155, 'og-desc']] : [];
  if (limits.length) {
    const box = el('div', 'tj-meters'), all = limits.map(([l, m, id]) => meter(l, m, len(id)));
    all.forEach(m => box.append(m.row));
    (ws.querySelector('.tool-body') || ws).append(box);
    const run = () => all.forEach(m => m.update());
    ['input', 'change', 'click'].forEach(t => ws.addEventListener(t, () => setTimeout(run)));
    run();
  }

}, 30));

/* Ease of use: undo clear, send to next tool, run as you type, mobile action bar */
document.addEventListener('DOMContentLoaded', () => setTimeout(() => {
  const slug = document.body.dataset.toolSlug, kind = document.body.dataset.tjKind, ws = document.querySelector('.tool-workspace');
  if (!slug || !ws) return;
  const mk = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls || '', textContent: text || '' });
  const btn = (text, fn, cls = 'tj-chip') => { const b = mk('button', cls, text); b.type = 'button'; b.onclick = fn; return b; };
  const fire = n => n.dispatchEvent(new Event('input', { bubbles: true }));
  const toast = m => window.TOOLJIVA_UI?.showToast(m);
  const fields = [...ws.querySelectorAll('textarea:not([readonly])')];
  const primary = ws.querySelector('.btn-primary'), copy = ws.querySelector('[id^="btn-copy"]');
  const out = () => [...ws.querySelectorAll('.tool-output-box, textarea[readonly]')].find(n => n.offsetParent);
  const read = n => n.value ?? n.textContent;
  const initial = out() ? read(out()) : null;
  const row = mk('div', 'tj-pro');

  const clear = document.getElementById('btn-clear');
  if (clear && fields.length) {
    let saved = [];
    const undo = btn('Undo clear', () => { saved.forEach(([f, v]) => { f.value = v; fire(f); }); undo.hidden = true; });
    undo.hidden = true;
    clear.addEventListener('click', () => {
      const now = fields.filter(f => f.value).map(f => [f, f.value]);
      if (now.length) { saved = now; undo.hidden = false; }
    }, true);
    row.append(undo);
  }

  const NEXT = {
    'json-formatter': ['json-minifier', 'base64-encoder'], 'json-minifier': ['json-formatter'],
    'base64-encoder': ['json-formatter', 'url-encoder'], 'url-encoder': ['url-parser', 'base64-encoder'],
    'remove-extra-spaces': ['remove-duplicate-lines', 'word-counter'], 'remove-duplicate-lines': ['text-sorter', 'word-counter'],
    'text-sorter': ['remove-duplicate-lines'], 'word-counter': ['case-converter'],
    'case-converter': ['word-counter', 'slug-generator'], 'find-and-replace': ['case-converter', 'word-counter']
  };
  (NEXT[slug] || []).forEach(to => row.append(btn('Send to ' + to.replace(/-/g, ' '), () => {
    const o = out(), text = o ? read(o) : fields[0]?.value;
    if (!text?.trim() || text === initial) return toast('Run the tool first');
    try { sessionStorage.setItem('tj-send', JSON.stringify({ to, text })); location.href = '/tools/' + to; }
    catch (e) { toast('Could not send. Use Copy instead.'); }
  })));
  try {
    const sent = JSON.parse(sessionStorage.getItem('tj-send'));
    if (sent && sent.to === slug && fields[0]) { sessionStorage.removeItem('tj-send'); fields[0].value = sent.text; fire(fields[0]); }
  } catch (e) {}

  if ((kind === 'code' || kind === 'text') && fields.length && /^btn-(format|encode|decode|minify|sort|dedup|clean|parse|compare|replace)$/.test(primary?.id)) {
    const box = mk('input'), label = mk('label', 'tj-chip');
    box.type = 'checkbox';
    label.append(box, ' Run as I type');
    let timer;
    ws.addEventListener('input', e => {
      if (!box.checked || !fields.includes(e.target)) return;
      clearTimeout(timer);
      timer = setTimeout(() => { const n = e.target.value.length; if (n && n < 100000) primary.click(); }, 700);
    });
    row.append(label);
  }
  if (row.children.length) (ws.querySelector('.tj-bar') || ws.firstElementChild).after(row);

  if (primary) {
    const dock = mk('div', 'tj-dock');
    dock.append(btn(primary.textContent.trim(), () => {
      primary.click();
      setTimeout(() => ws.querySelector('[id$="-output"],[id$="-out"],#qr-wrap,.tool-output-box')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 250);
    }, 'btn btn-primary'));
    if (copy) dock.append(btn('Copy result', () => copy.click(), 'btn btn-secondary'));
    ws.append(dock);
  }
}, 60));

/* Per-tool extras */
document.addEventListener('DOMContentLoaded', () => setTimeout(() => {
  const slug = document.body.dataset.toolSlug, ws = document.querySelector('.tool-workspace');
  if (!slug || !ws) return;
  const $ = id => document.getElementById(id);
  const mk = (tag, props) => Object.assign(document.createElement(tag), props);
  const box = mk('div', { className: 'tj-pro' }), body = ws.querySelector('.tool-body') || ws;
  const chip = (text, fn, into = box) => { const b = mk('button', { type: 'button', className: 'tj-chip', textContent: text }); b.onclick = fn; into.append(b); return b; };
  const note = () => { const p = mk('span', { className: 'tj-note' }); p.setAttribute('role', 'status'); box.append(p); return p; };
  const fire = (n, t = 'input') => n.dispatchEvent(new Event(t, { bubbles: true }));
  const set = (id, v) => { const n = $(id); if (n) { n.value = v; fire(n); fire(n, 'change'); } };
  const copy = t => window.TOOLJIVA_UI?.copyText(t, 'Copied');
  const sets = list => list.forEach(([name, values]) => chip(name, () => Object.entries(values).forEach(([i, v]) => set(i, v))));
  const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const unit = (c, f, t) => ({ 'uc-cat': c, 'uc-from': f, 'uc-to': t });
  const X = {
    'image-cropper': () => sets([['Profile photo', { 'crop-ratio': '1:1' }], ['Instagram portrait', { 'crop-ratio': '4:5' }], ['Story or Reel', { 'crop-ratio': '9:16' }], ['YouTube', { 'crop-ratio': '16:9' }]]),
    'image-format-converter': () => sets([['Smaller for web', { 'ifc-format': 'image/webp' }], ['Keep transparency', { 'ifc-format': 'image/png' }], ['Photo as JPG', { 'ifc-format': 'image/jpeg' }]]),
    'unit-converter': () => sets([['cm to inch', unit('length', 'cm', 'in')], ['kg to lb', unit('weight', 'kg', 'lb')], ['°C to °F', unit('temperature', 'C', 'F')]]),
    'date-difference-calculator': () => [7, 30, 90, 365].forEach(n => chip(`Next ${n} days`, () => { set('dd-start', day(0)); set('dd-end', day(n)); })),
    'time-zone-converter': () => ['09', '13', '18'].forEach(h => chip(`Today ${h}:00`, () => set('tz-input', `${day(0)}T${h}:00`))),
    'qr-code-generator': () => [['Website', 'https://yourwebsite.com'], ['Phone call', 'tel:+91XXXXXXXXXX'], ['WhatsApp chat', 'https://wa.me/91XXXXXXXXXX'], ['UPI payment', 'upi://pay?pa=yourname@bank&pn=Your%20Name&cu=INR']].forEach(([name, v]) => chip(name, () => {
      $('qr-tab-text')?.click(); set('qr-input', v);
      const t = $('qr-input'), m = v.match(/yourwebsite\.com|XXXXXXXXXX|yourname@bank/);
      t.focus(); t.setSelectionRange(m.index, m.index + m[0].length);
    })),
    'find-and-replace': () => [['Remove blank lines', '^\\s*\\n', ''], ['Single spaces', ' {2,}', ' '], ['Remove numbers', '\\d+', ''], ['Remove HTML tags', '<[^>]+>', '']].forEach(([name, find, rep]) => chip(name, () => {
      $('fr-regex').checked = true; $('fr-whole').checked = false; fire($('fr-regex'), 'change');
      set('fr-find', find); set('fr-replace', rep); $('btn-replace')?.click();
    })),
    'markdown-previewer': () => [['Bold', '**', '**'], ['Italic', '_', '_'], ['Heading', '## ', ''], ['Link', '[', '](https://)'], ['List', '- ', ''], ['Code', '`', '`']].forEach(([name, a, b]) => chip(name, () => {
      const t = $('md-input'), s = t.selectionStart, e = t.selectionEnd, sel = t.value.slice(s, e) || 'text';
      t.setRangeText(a + sel + b, s, e, 'end'); t.focus(); t.setSelectionRange(s + a.length, s + a.length + sel.length); fire(t);
    })),
    'html-formatter': () => {
      const frame = mk('iframe', { title: 'HTML preview', hidden: true, className: 'tj-frame' });
      frame.setAttribute('sandbox', ''); body.append(frame);
      const b = chip('Show preview', () => {
        frame.hidden = !frame.hidden; b.textContent = frame.hidden ? 'Show preview' : 'Hide preview';
        frame.srcdoc = `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:">` + $('html-input').value;
      });
    },
    'css-formatter': () => {
      const row = mk('div', { className: 'tj-pro' }); body.append(row);
      const show = () => {
        row.replaceChildren();
        new Set($('css-input').value.match(/#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3})\b|(?:rgb|hsl)a?\([^)]*\)/gi)).forEach(c => { chip(c, () => copy(c), row).style.borderLeft = `18px solid ${c}`; });
      };
      ws.addEventListener('input', show); ws.addEventListener('click', e => { if (!row.contains(e.target)) setTimeout(show); }); show();
    },
    'html-entity-encoder': () => [['©', '&copy;'], ['®', '&reg;'], ['™', '&trade;'], ['₹', '&#8377;'], ['€', '&euro;'], ['°', '&deg;'], ['→', '&rarr;'], ['Space', '&nbsp;']].forEach(([c, code]) => chip(`${c} ${code}`, () => copy(code))),
    'password-strength-checker': () => chip('Make a strong password', () => { location.href = '/tools/password-generator'; }),
    'url-parser': () => {
      let p;
      chip('Remove tracking tags', () => {
        try {
          const u = new URL($('up-input').value.trim()), bad = [...u.searchParams.keys()].filter(k => /^(utm_|fbclid|gclid|msclkid|igshid|mc_)/i.test(k));
          bad.forEach(k => u.searchParams.delete(k)); set('up-input', u.href); $('btn-parse')?.click();
          p.textContent = bad.length ? `Removed ${bad.length}` : 'No tracking tags found';
        } catch (e) { p.textContent = 'Enter a full URL first'; }
      });
      p = note();
    },
    'json-formatter': () => {
      let p;
      chip('Find my error', () => {
        const t = $('json-input');
        try { JSON.parse(t.value); p.textContent = 'JSON is valid'; } catch (e) {
          const pos = e.message.match(/position (\d+)/);
          if (!pos) { p.textContent = e.message; return; }
          const i = +pos[1], line = t.value.slice(0, i).split('\n').length;
          t.focus(); t.setSelectionRange(i, i + 1); t.scrollTop = (line - 4) * parseFloat(getComputedStyle(t).lineHeight);
          p.textContent = `Problem on line ${line}`;
        }
      });
      p = note();
    },
    'text-reverser': () => { const p = note(), i = $('rev-input'); i.addEventListener('input', () => { const s = i.value.toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''); p.textContent = s.length > 2 && s === [...s].reverse().join('') ? 'This is a palindrome' : ''; }); },
    'base64-encoder': () => { const p = note(), i = $('b64-input'); i.addEventListener('input', () => { const s = i.value.trim(); p.textContent = s.length > 11 && s.length % 4 === 0 && /^[A-Za-z0-9+/]+={0,2}$/.test(s) ? 'This looks like Base64. Try Decode.' : ''; }); },
    'sitemap-xml-generator': () => chip('Remove duplicate URLs', () => set('sm-urls', [...new Set($('sm-urls').value.split('\n').map(s => s.trim()).filter(Boolean))].join('\n')))
  };
  X[slug]?.();
  if (box.children.length) (ws.querySelector('.tj-bar') || ws.firstElementChild).after(box);
}, 90));
