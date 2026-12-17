(function () {
  const input = document.getElementById('rev-input');
  const output = document.getElementById('rev-output');
  const statsEl = document.getElementById('rev-stats');
  const statusEl = document.getElementById('tool-status');
  const btnFlip = document.getElementById('btn-rev-flip');
  const btnSwap = document.getElementById('btn-swap');

  const FLIP_MAP = {
    a:'ɐ',b:'q',c:'ɔ',d:'p',e:'ǝ',f:'ɟ',g:'ƃ',h:'ɥ',i:'ᴉ',j:'ɾ',k:'ʞ',l:'l',m:'ɯ',
    n:'u',o:'o',p:'d',q:'b',r:'ɹ',s:'s',t:'ʇ',u:'n',v:'ʌ',w:'ʍ',x:'x',y:'ʎ',z:'z',
    A:'∀',B:'𐐒',C:'Ɔ',D:'ᗡ',E:'Ǝ',F:'Ⅎ',G:'⅁',H:'H',I:'I',J:'ſ',K:'⋊',L:'˥',M:'W',
    N:'N',O:'O',P:'Ԁ',Q:'Ό',R:'ᴚ',S:'S',T:'⊥',U:'∩',V:'Λ',W:'M',X:'X',Y:'⅄',Z:'Z',
    '0':'0','1':'Ɩ','2':'ᄅ','3':'Ɛ','4':'ㄣ','5':'ϛ','6':'9','7':'ㄥ','8':'8','9':'6',
    '.':'˙',',':'\'','\'':',','"':',,','?':'¿','!':'¡','(':')',')':'(','[':']',']':'[','{':'}','}':'{','<':'>','>':'<','&':'⅋','_':'‾'
  };

  const graphemeSeg = (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function')
    ? new Intl.Segmenter(undefined, { granularity: 'grapheme' })
    : null;

  // Grapheme-cluster safe string reversal (keeps emojis & combining accents intact!)
  function reverseGraphemes(str) {
    if (graphemeSeg && str.length <= 200000) {
      const clusters = [];
      for (const seg of graphemeSeg.segment(str)) clusters.push(seg.segment);
      return clusters.reverse().join('');
    }
    return Array.from(str).reverse().join('');
  }

  function flipUpsideDown(str) {
    return Array.from(str).map(function (c) { return FLIP_MAP[c] || c; }).reverse().join('');
  }

  function updateStats(raw) {
    if (!statsEl) return;
    if (!raw) { statsEl.innerHTML = ''; return; }
    const norm = raw.toLowerCase().replace(/[^a-z0-9]/g, '');
    const isPal = norm.length >= 2 && norm === Array.from(norm).reverse().join('');
    const words = raw.trim() ? raw.trim().split(/\s+/).length : 0;
    statsEl.innerHTML =
      '<div class="stat-card"><div class="stat-value">' + Array.from(raw).length.toLocaleString() + '</div><div class="stat-label">Characters</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + words.toLocaleString() + '</div><div class="stat-label">Words</div></div>' +
      '<div class="stat-card"><div class="stat-value">' + (isPal ? 'Yes' : 'No') + '</div><div class="stat-label">Alnum Palindrome</div></div>';
  }

  function run(mode) {
    if (!input.value) {
      if (statsEl) statsEl.innerHTML = '';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Enter text to reverse.');
      return;
    }
    if (TOOLJIVA_UI.checkTextSize && !TOOLJIVA_UI.checkTextSize(input.value, 2000000, statusEl)) return;
    if (mode === 'chars') output.textContent = reverseGraphemes(input.value);
    else if (mode === 'words') output.textContent = input.value.trim().split(/\s+/).reverse().join(' ');
    else if (mode === 'lines') output.textContent = input.value.split(/\r?\n/).reverse().join('\n');
    else if (mode === 'each-line') output.textContent = input.value.split(/\r?\n/).map(reverseGraphemes).join('\n');
    else if (mode === 'flip') output.textContent = flipUpsideDown(input.value);
    updateStats(input.value);
    TOOLJIVA_UI.setStatus(statusEl, 'success', 'Transformed (' + mode + ').');
  }

  document.getElementById('btn-rev-chars').addEventListener('click', function () { run('chars'); });
  document.getElementById('btn-rev-words').addEventListener('click', function () { run('words'); });
  document.getElementById('btn-rev-lines').addEventListener('click', function () { run('lines'); });
  document.getElementById('btn-rev-each').addEventListener('click', function () { run('each-line'); });
  if (btnFlip) btnFlip.addEventListener('click', function () { run('flip'); });
  if (btnSwap) btnSwap.addEventListener('click', function () {
    if (!output.textContent) return;
    input.value = output.textContent;
    input.dispatchEvent(new Event('input'));
    run('chars');
  });
  document.getElementById('btn-sample').addEventListener('click', function () { input.value = 'ToolJiva 🚀 makes café text tools fast'; input.dispatchEvent(new Event('input')); run('chars'); });
  document.getElementById('btn-copy').addEventListener('click', function () { TOOLJIVA_UI.copyText(output.textContent, 'Reversed text copied'); });
  document.getElementById('btn-download').addEventListener('click', function () { TOOLJIVA_UI.downloadFile('reversed.txt', output.textContent); });
  document.getElementById('btn-clear').addEventListener('click', function () { input.value = ''; output.textContent = ''; if (statsEl) statsEl.innerHTML = ''; TOOLJIVA_UI.setStatus(statusEl, '', ''); input.dispatchEvent(new Event('input')); });
  input.addEventListener('keydown', function (e) { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') run('chars'); });
})();
