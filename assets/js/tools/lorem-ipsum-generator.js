(function () {
  const typeSel = document.getElementById('lorem-type');
  const countInput = document.getElementById('lorem-count');
  const startChk = document.getElementById('lorem-start');
  const htmlChk = document.getElementById('lorem-html');
  const output = document.getElementById('lorem-output');
  const statusEl = document.getElementById('tool-status');
  const statsEl = document.getElementById('lorem-stats');

  const WORDS = [
    'lorem', 'ipsum', 'dolor', 'sit', 'amet', 'consectetur', 'adipiscing', 'elit', 'sed', 'do',
    'eiusmod', 'tempor', 'incididunt', 'ut', 'labore', 'et', 'dolore', 'magna', 'aliqua', 'enim',
    'ad', 'minim', 'veniam', 'quis', 'nostrud', 'exercitation', 'ullamco', 'laboris', 'nisi',
    'aliquip', 'ex', 'ea', 'commodo', 'consequat', 'duis', 'aute', 'irure', 'in', 'reprehenderit',
    'voluptate', 'velit', 'esse', 'cillum', 'fugiat', 'nulla', 'pariatur', 'excepteur', 'sint',
    'occaecat', 'cupidatat', 'non', 'proident', 'sunt', 'culpa', 'qui', 'officia', 'deserunt',
    'mollit', 'anim', 'id', 'est', 'laborum', 'vitae', 'pulvinar', 'sapien', 'pellentesque',
    'habitant', 'morbi', 'tristique', 'senectus', 'netus', 'malesuada', 'fames', 'turpis', 'egestas'
  ];

  function randInt(max) {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const buf = new Uint32Array(1);
      const limit = 0x100000000 - (0x100000000 % max);
      let v;
      do { crypto.getRandomValues(buf); v = buf[0]; } while (v >= limit);
      return v % max;
    }
    return Math.floor(Math.random() * max);
  }

  function pickWord(prev) {
    let w = WORDS[randInt(WORDS.length)];
    let guard = 0;
    while (w === prev && guard++ < 5) w = WORDS[randInt(WORDS.length)];
    return w;
  }

  function makeSentence(wordCount) {
    const w = [];
    let prev = '';
    for (let i = 0; i < wordCount; i++) {
      const next = pickWord(prev);
      w.push(next);
      prev = next;
    }
    w[0] = w[0].charAt(0).toUpperCase() + w[0].slice(1);
    if (wordCount >= 11) {
      const commaIdx = 4 + randInt(Math.max(1, wordCount - 8));
      w[commaIdx] = w[commaIdx] + ',';
    }
    return w.join(' ') + '.';
  }

  function makeParagraph(first) {
    const sCount = 4 + randInt(3);
    const sentences = [];
    for (let i = 0; i < sCount; i++) {
      sentences.push(i === 0 && first
        ? 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.'
        : makeSentence(9 + randInt(8)));
    }
    return sentences.join(' ');
  }

  function generate() {
    let count = Math.max(1, Math.min(200, parseInt(countInput.value, 10) || 3));
    countInput.value = count;
    const type = typeSel.value;
    const asHtml = htmlChk && htmlChk.checked;
    let result = '';

    if (type === 'paragraphs') {
      const list = [];
      for (let i = 0; i < count; i++) list.push(makeParagraph(i === 0 && startChk.checked));
      result = asHtml ? list.map(function (p) { return '<p>' + p + '</p>'; }).join('\n') : list.join('\n\n');
    } else if (type === 'sentences') {
      const list = [];
      for (let i = 0; i < count; i++) {
        list.push(i === 0 && startChk.checked
          ? 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.'
          : makeSentence(8 + randInt(10)));
      }
      result = asHtml ? '<p>' + list.join(' ') + '</p>' : list.join(' ');
    } else if (type === 'lists') {
      const list = [];
      for (let i = 0; i < count; i++) {
        list.push(i === 0 && startChk.checked
          ? 'Lorem ipsum dolor sit amet, consectetur adipiscing elit.'
          : makeSentence(6 + randInt(7)));
      }
      result = asHtml
        ? '<ul>\n' + list.map(function (item) { return '  <li>' + item + '</li>'; }).join('\n') + '\n</ul>'
        : list.map(function (item) { return '• ' + item; }).join('\n');
    } else {
      const list = [];
      let prev = '';
      if (startChk.checked) {
        list.push('Lorem', 'ipsum', 'dolor', 'sit', 'amet');
        prev = 'amet';
      }
      while (list.length < count) {
        const w = pickWord(prev);
        list.push(w);
        prev = w;
      }
      result = list.slice(0, count).join(' ');
    }

    output.textContent = result;
    const wordTotal = result.replace(/<[^>]+>/g, ' ').replace(/•/g, ' ').trim().split(/\s+/).filter(Boolean).length;
    if (statsEl) {
      statsEl.innerHTML =
        '<div class="stat-card"><div class="stat-value">' + wordTotal.toLocaleString() + '</div><div class="stat-label">Words</div></div>' +
        '<div class="stat-card"><div class="stat-value">' + result.length.toLocaleString() + '</div><div class="stat-label">Characters</div></div>' +
        '<div class="stat-card"><div class="stat-value">' + Math.max(1, Math.ceil(wordTotal / 225)) + ' min</div><div class="stat-label">Est. Reading Time</div></div>';
    }
    TOOLJIVA_UI.setStatus(statusEl, 'success', 'Generated ' + count + ' ' + type + (asHtml ? ' (formatted with HTML tags).' : '.'));
  }

  document.getElementById('btn-generate').addEventListener('click', generate);
  document.getElementById('btn-copy').addEventListener('click', function () { TOOLJIVA_UI.copyText(output.textContent, 'Placeholder text copied'); });
  document.getElementById('btn-download').addEventListener('click', function () { TOOLJIVA_UI.downloadFile(htmlChk && htmlChk.checked ? 'lorem-ipsum.html' : 'lorem-ipsum.txt', output.textContent); });
  document.getElementById('btn-clear').addEventListener('click', function () {
    output.textContent = '';
    if (statsEl) statsEl.innerHTML = '';
    TOOLJIVA_UI.setStatus(statusEl, '', '');
  });
  document.querySelectorAll('[data-lorem-preset]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const parts = btn.getAttribute('data-lorem-preset').split(':');
      typeSel.value = parts[0];
      countInput.value = parts[1];
      startChk.checked = parts[2] === '1';
      if (htmlChk) htmlChk.checked = parts[3] === '1';
      generate();
    });
  });
  [typeSel, startChk, htmlChk].forEach(function (el) {
    if (el) el.addEventListener('change', generate);
  });
  generate();
})();
