(function () {
  const input = document.getElementById('xml-input');
  const fileInput = document.getElementById('xml-file');
  const codeOut = document.getElementById('xml-output');
  const treeOut = document.getElementById('xml-tree-output');
  const jsonOut = document.getElementById('xml-json-output');
  const indentSel = document.getElementById('xml-indent');
  const statusEl = document.getElementById('tool-status');
  const statsEl = document.getElementById('xml-stats');
  const tabCode = document.getElementById('tab-code');
  const tabTree = document.getElementById('tab-tree');
  const tabJson = document.getElementById('tab-json');
  const treeActions = document.getElementById('tree-actions');

  let lastText = '';
  let lastJsonText = '';
  let lastDoc = null;
  let activeView = 'code';

  const SAMPLE = '<?xml version="1.0" encoding="UTF-8"?><catalog><!-- Featured Books --><book id="1" category="engineering"><title>Clean Code</title><author>Robert Martin</author><price currency="USD">32.50</price><notes><![CDATA[Keep <b>XML</b> valid & clean]]></notes></book><book id="2" category="architecture"><title>Refactoring</title><author>Martin Fowler</author><price currency="USD">41.00</price></book></catalog>';

  function esc(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function escXmlText(str) {
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function escXmlAttr(str) {
    return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function highlightTag(tag) {
    const out = ['<span class="json-key">', esc(tag.slice(0, 1))];
    let i = 1;
    const len = tag.length;
    if (tag[1] === '/' || tag[1] === '?' || tag[1] === '!') { out.push(esc(tag[1])); i++; }
    while (i < len && !/[\s/>?]/.test(tag[i])) { out.push(esc(tag[i])); i++; }
    out.push('</span>');
    while (i < len) {
      if (/\s/.test(tag[i])) {
        let j = i;
        while (j < len && /\s/.test(tag[j])) j++;
        out.push(esc(tag.slice(i, j)));
        i = j;
      } else if (tag[i] === '/' || tag[i] === '?' || tag[i] === '>') {
        out.push('<span class="json-key">', esc(tag.slice(i)), '</span>');
        break;
      } else {
        let j = i;
        while (j < len && !/[\s=/>?]/.test(tag[j])) j++;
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

  function highlightMarkup(xml) {
    const parts = [];
    let i = 0;
    const len = xml.length;
    while (i < len) {
      if (xml.startsWith('<![CDATA[', i)) {
        const end = xml.indexOf(']]>', i + 9);
        const stop = end === -1 ? len : end + 3;
        parts.push('<span class="json-bool">', esc(xml.slice(i, stop)), '</span>');
        i = stop;
      } else if (xml.startsWith('<!--', i)) {
        const end = xml.indexOf('-->', i + 4);
        const stop = end === -1 ? len : end + 3;
        parts.push('<span class="json-null">', esc(xml.slice(i, stop)), '</span>');
        i = stop;
      } else if (xml[i] === '<') {
        let end = i + 1;
        let q = '';
        while (end < len) {
          const c = xml[end];
          if (q) { if (c === q) q = ''; }
          else if (c === '"' || c === "'") q = c;
          else if (c === '>') { end++; break; }
          end++;
        }
        parts.push(highlightTag(xml.slice(i, end)));
        i = end;
      } else {
        const next = xml.indexOf('<', i);
        const stop = next === -1 ? len : next;
        parts.push(esc(xml.slice(i, stop)));
        i = stop;
      }
    }
    return parts.join('');
  }

  function parseXmlDoc(raw) {
    if (typeof DOMParser === 'function') {
      const parser = new DOMParser();
      const doc = parser.parseFromString(raw, 'application/xml');
      const errNode = doc.querySelector && doc.querySelector('parsererror');
      if (errNode) throw new Error(errNode.textContent.replace(/\s+/g, ' ').trim().slice(0, 200));
      return doc;
    }
    throw new Error('XML DOMParser unavailable in this environment.');
  }

  function xmlNodeToJson(node) {
    if (!node) return null;
    if (node.nodeType === 9) {
      const root = Array.from(node.childNodes || []).find(function (c) { return c.nodeType === 1; });
      if (!root) return {};
      const res = {};
      res[root.nodeName] = xmlNodeToJson(root);
      return res;
    }
    if (node.nodeType === 3 || node.nodeType === 4) return node.nodeValue.trim();
    if (node.nodeType !== 1) return null;
    const obj = {};
    if (node.attributes && node.attributes.length) {
      obj['@attributes'] = {};
      for (let i = 0; i < node.attributes.length; i++) {
        obj['@attributes'][node.attributes[i].name] = node.attributes[i].value;
      }
    }
    const children = Array.from(node.childNodes || []).filter(function (c) {
      return c.nodeType === 1 || ((c.nodeType === 3 || c.nodeType === 4) && c.nodeValue.trim() !== '');
    });
    if (!children.length) return Object.keys(obj).length ? obj : '';
    if (children.length === 1 && (children[0].nodeType === 3 || children[0].nodeType === 4)) {
      const txt = children[0].nodeValue.trim();
      if (!Object.keys(obj).length) return txt;
      obj['#text'] = txt;
      return obj;
    }
    children.forEach(function (child) {
      if (child.nodeType === 3 || child.nodeType === 4) {
        obj['#text'] = (obj['#text'] ? obj['#text'] + ' ' : '') + child.nodeValue.trim();
        return;
      }
      const val = xmlNodeToJson(child);
      if (Object.prototype.hasOwnProperty.call(obj, child.nodeName)) {
        if (!Array.isArray(obj[child.nodeName])) obj[child.nodeName] = [obj[child.nodeName]];
        obj[child.nodeName].push(val);
      } else {
        obj[child.nodeName] = val;
      }
    });
    return obj;
  }

  function serializeNode(node, indentUnit, depth, minify) {
    if (!node) return '';
    const pad = minify ? '' : indentUnit.repeat(depth);
    const nl = minify ? '' : '\n';

    if (node.nodeType === 9) {
      const out = [];
      const kids = Array.from(node.childNodes || []);
      for (let i = 0; i < kids.length; i++) {
        const s = serializeNode(kids[i], indentUnit, 0, minify);
        if (s) out.push(s);
      }
      return out.join(nl);
    }
    if (node.nodeType === 7) return pad + '<?' + node.target + (node.data ? ' ' + node.data : '') + '?>';
    if (node.nodeType === 8) return pad + '<!--' + node.nodeValue + '-->';
    if (node.nodeType === 4) return pad + '<![CDATA[' + node.nodeValue + ']]>';
    if (node.nodeType === 10) return pad + '<!DOCTYPE ' + node.name + '>';
    if (node.nodeType === 3) {
      const t = node.nodeValue.trim();
      return t ? pad + escXmlText(t) : '';
    }
    if (node.nodeType !== 1) return '';

    const attrs = Array.from(node.attributes || []).map(function (a) {
      return ' ' + a.name + '="' + escXmlAttr(a.value) + '"';
    }).join('');
    const open = '<' + node.nodeName + attrs;

    const kids = Array.from(node.childNodes || []).filter(function (c) {
      return c.nodeType !== 3 || c.nodeValue.trim() !== '';
    });

    if (!kids.length) return pad + open + ' />';
    if (kids.length === 1 && kids[0].nodeType === 3) {
      return pad + open + '>' + escXmlText(kids[0].nodeValue.trim()) + '</' + node.nodeName + '>';
    }
    if (kids.length === 1 && kids[0].nodeType === 4) {
      return pad + open + '><![CDATA[' + kids[0].nodeValue + ']]></' + node.nodeName + '>';
    }
    const inner = kids.map(function (c) { return serializeNode(c, indentUnit, depth + 1, minify); }).filter(Boolean).join(nl);
    return pad + open + '>' + nl + inner + nl + pad + '</' + node.nodeName + '>';
  }

  function extractDeclaration(raw) {
    const m = raw.match(/^\s*(<\?xml\b[^?]*\?>)/i);
    return m ? m[1] : '';
  }

  function buildDomTree(node, depth, state) {
    state = state || { count: 0, limit: 1500, truncated: false };
    if (state.count >= state.limit) {
      if (!state.truncated) {
        state.truncated = true;
        return '<div class="json-tree-leaf" style="color:var(--color-warning);">… Tree preview capped at 1,500 nodes for smooth UI (Code view has full XML).</div>';
      }
      return '';
    }
    state.count++;
    if (node.nodeType === 9) return Array.from(node.childNodes || []).map(function (c) { return buildDomTree(c, 0, state); }).join('');
    if (node.nodeType === 8) return '<div class="json-tree-leaf"><span class="json-null">&lt;!--' + esc(node.nodeValue) + '--&gt;</span></div>';
    if (node.nodeType === 4) return '<div class="json-tree-leaf"><span class="json-bool">&lt;![CDATA[' + esc(node.nodeValue) + ']]&gt;</span></div>';
    if (node.nodeType === 3) {
      const txt = node.nodeValue.trim();
      return txt ? '<div class="json-tree-leaf"><span class="json-str">' + esc(txt.length > 500 ? txt.slice(0, 500) + '…' : txt) + '</span></div>' : '';
    }
    if (node.nodeType !== 1) return '';
    const attrs = Array.from(node.attributes || []).map(function (a) {
      return ' <span class="json-num">' + esc(a.name) + '</span>=<span class="json-str">&quot;' + esc(a.value) + '&quot;</span>';
    }).join('');
    const children = Array.from(node.childNodes || []).filter(function (c) {
      return c.nodeType !== 3 || c.nodeValue.trim() !== '';
    });
    if (!children.length) return '<div class="json-tree-leaf"><span class="json-key">&lt;' + esc(node.nodeName) + '</span>' + attrs + '<span class="json-key"> /&gt;</span></div>';
    if (children.length === 1 && children[0].nodeType === 3) {
      return '<div class="json-tree-leaf"><span class="json-key">&lt;' + esc(node.nodeName) + '</span>' + attrs + '<span class="json-key">&gt;</span>' + esc(children[0].nodeValue.trim()) + '<span class="json-key">&lt;/' + esc(node.nodeName) + '&gt;</span></div>';
    }
    const openAttr = depth < 2 ? ' open' : '';
    return '<details' + openAttr + '><summary><span class="json-key">&lt;' + esc(node.nodeName) + '</span>' + attrs + '<span class="json-key">&gt;</span><span class="json-tree-count">' + children.length + '</span></summary>' +
      children.map(function (c) { return buildDomTree(c, depth + 1, state); }).join('') + '</details>';
  }

  function updateStats(doc, outText) {
    if (!statsEl) return;
    const elems = doc.getElementsByTagName('*');
    let attrCount = 0;
    let maxD = 0;
    for (let i = 0; i < elems.length; i++) {
      attrCount += elems[i].attributes.length;
      let d = 1, p = elems[i].parentNode;
      while (p && p.nodeType === 1) { d++; p = p.parentNode; }
      if (d > maxD) maxD = d;
    }
    statsEl.innerHTML =
      '<div class="stat-card"><div class="stat-value">' + elems.length + '</div><div class="stat-label">Elements</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + attrCount + '</div><div class="stat-label">Attributes</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + maxD + '</div><div class="stat-label">Max Depth</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + new Blob([outText]).size.toLocaleString() + ' B</div><div class="stat-label">Output Size</div></div>';
  }

  function setView(view) {
    activeView = view;
    tabCode.classList.toggle('active', view === 'code');
    tabTree.classList.toggle('active', view === 'tree');
    if (tabJson) tabJson.classList.toggle('active', view === 'json');
    codeOut.style.display = view === 'code' ? 'block' : 'none';
    treeOut.style.display = view === 'tree' ? 'block' : 'none';
    if (jsonOut) jsonOut.style.display = view === 'json' ? 'block' : 'none';
    if (treeActions) treeActions.style.display = view === 'tree' ? 'inline-flex' : 'none';
    if (lastDoc) {
      if (view === 'tree') treeOut.innerHTML = buildDomTree(lastDoc, 0);
      if (view === 'json' && jsonOut) jsonOut.textContent = lastJsonText;
    }
  }

  function run(minify) {
    const raw = input.value.replace(/^\uFEFF/, '').trim();
    if (!raw) {
      codeOut.innerHTML = ''; treeOut.innerHTML = ''; if (jsonOut) jsonOut.textContent = '';
      lastText = ''; lastJsonText = ''; lastDoc = null;
      if (statsEl) statsEl.innerHTML = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Paste XML input or drop an .xml/.svg file to format and validate.');
      return;
    }
    if (TOOLJIVA_UI.checkTextSize && !TOOLJIVA_UI.checkTextSize(raw, 5000000, statusEl)) return;
    try {
      const doc = parseXmlDoc(raw);
      const unit = indentSel.value === 'tab' ? '\t' : ' '.repeat(parseInt(indentSel.value, 10) || 2);
      const decl = extractDeclaration(raw);
      const body = serializeNode(doc, unit, 0, minify);
      const out = (decl && !body.startsWith('<?xml') ? decl + (minify ? '' : '\n') : '') + body;
      lastText = out;
      lastDoc = doc;
      lastJsonText = JSON.stringify(xmlNodeToJson(doc), null, 2);
      codeOut.innerHTML = out.length <= 150000 ? highlightMarkup(out) : esc(out);
      if (activeView === 'tree') treeOut.innerHTML = buildDomTree(doc, 0);
      if (activeView === 'json' && jsonOut) jsonOut.textContent = lastJsonText;
      updateStats(doc, out);
      TOOLJIVA_UI.setStatus(statusEl, 'success', minify ? 'Valid XML minified via DOM tree serialization.' : 'Valid XML formatted (switch to Tree or JSON tab anytime).');
    } catch (err) {
      codeOut.innerHTML = ''; treeOut.innerHTML = ''; if (jsonOut) jsonOut.textContent = '';
      lastText = ''; lastJsonText = ''; lastDoc = null;
      if (statsEl) statsEl.innerHTML = '<div class="stat-card"><div class="stat-value" style="color:var(--color-error)">Invalid</div><div class="stat-label">XML Status</div></div>';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'XML Error: ' + err.message);
    }
  }

  document.getElementById('btn-format').addEventListener('click', function () { run(false); });
  document.getElementById('btn-minify').addEventListener('click', function () { run(true); });
  document.getElementById('btn-sample').addEventListener('click', function () { input.value = SAMPLE; input.dispatchEvent(new Event('input')); run(false); });
  document.getElementById('btn-copy').addEventListener('click', function () {
    const txt = activeView === 'json' ? lastJsonText : lastText;
    TOOLJIVA_UI.copyText(txt, activeView === 'json' ? 'Converted JSON copied' : 'XML copied');
  });
  document.getElementById('btn-download').addEventListener('click', function () {
    const txt = activeView === 'json' ? lastJsonText : lastText;
    TOOLJIVA_UI.downloadFile(activeView === 'json' ? 'converted.json' : 'formatted.xml', txt, activeView === 'json' ? 'application/json' : 'application/xml');
  });
  document.getElementById('btn-clear').addEventListener('click', function () {
    input.value = ''; codeOut.innerHTML = ''; treeOut.innerHTML = ''; if (jsonOut) jsonOut.textContent = '';
    lastText = ''; lastJsonText = ''; lastDoc = null;
    if (statsEl) statsEl.innerHTML = '';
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
  tabCode.addEventListener('click', function () { setView('code'); });
  tabTree.addEventListener('click', function () { setView('tree'); });
  if (tabJson) tabJson.addEventListener('click', function () { setView('json'); });
  document.getElementById('btn-expand-all').addEventListener('click', function () { treeOut.querySelectorAll('details').forEach(function (d) { d.open = true; }); });
  document.getElementById('btn-collapse-all').addEventListener('click', function () { treeOut.querySelectorAll('details').forEach(function (d, i) { if (i > 0) d.open = false; }); });
  indentSel.addEventListener('change', function () { if (input.value.trim()) run(false); });
  input.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') run(false); });
})();
