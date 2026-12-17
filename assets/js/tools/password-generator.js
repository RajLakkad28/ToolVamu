(function () {
  const lengthInput = document.getElementById('pw-length');
  const lengthVal = document.getElementById('pw-length-val');
  const upperChk = document.getElementById('pw-upper');
  const lowerChk = document.getElementById('pw-lower');
  const numsChk = document.getElementById('pw-numbers');
  const symsChk = document.getElementById('pw-symbols');
  const ambigChk = document.getElementById('pw-no-ambig');
  const countSel = document.getElementById('pw-count');
  const modeCharsBtn = document.getElementById('pw-mode-chars');
  const modeWordsBtn = document.getElementById('pw-mode-words');
  const charsPanel = document.getElementById('pw-chars-panel');
  const wordsPanel = document.getElementById('pw-words-panel');
  const wordCountInput = document.getElementById('pw-word-count');
  const wordCountVal = document.getElementById('pw-word-count-val');
  const wordSepSel = document.getElementById('pw-word-sep');
  const wordCapChk = document.getElementById('pw-word-cap');
  const wordNumChk = document.getElementById('pw-word-num');
  const output = document.getElementById('pw-output');
  const entropyEl = document.getElementById('pw-entropy');
  const strengthEl = document.getElementById('pw-strength');
  const statusEl = document.getElementById('tool-status');

  let mode = 'chars';

  const SETS = {
    upper: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
    lower: 'abcdefghijklmnopqrstuvwxyz',
    nums: '0123456789',
    syms: '!@#$%^&*()-_=+[]{}:;,.?'
  };

  const WORDS = [
    'amber','anchor','apple','arch','arrow','atlas','audio','badge','baker','bamboo','beacon','berry','birch','blade',
    'bloom','breeze','brick','bridge','bright','brook','cabin','cactus','canyon','carbon','castle','cedar','cello','chalk',
    'charm','cherry','cipher','citrus','cliff','clock','cloud','clover','cobalt','coffee','comet','compass','copper','coral',
    'cosmos','cotton','crane','creek','crown','crystal','cyber','cypress','daisy','dawn','delta','desert','diamond','dolphin',
    'dragon','dream','drift','eagle','earth','echo','eclipse','emerald','engine','epoch','falcon','feather','fern','fiber',
    'field','filter','fjord','flame','flint','floral','forest','fossil','frost','galaxy','garden','garnet','geyser','glacier',
    'glass','glimmer','globe','granite','grape','gravel','harbor','harvest','hazel','heart','helium','heron','horizon','indigo',
    'island','ivory','jacket','jade','jasmine','juniper','kayak','kernel','kettle','kiosk','knight','lagoon','lantern','lapis',
    'laurel','lemon','liberty','lichen','lilac','linen','lotus','lunar','magnet','mango','maple','marble','meadow','melon'
  ];

  // Exact unbiased rejection sampling using 2^32 upper bound
  function randomIndex(max) {
    const arr = new Uint32Array(1);
    const limit = 0x100000000 - (0x100000000 % max);
    let val;
    do {
      crypto.getRandomValues(arr);
      val = arr[0];
    } while (val >= limit);
    return val % max;
  }

  function setMode(nextMode) {
    mode = nextMode;
    if (modeCharsBtn && modeWordsBtn) {
      modeCharsBtn.classList.toggle('active', mode === 'chars');
      modeCharsBtn.setAttribute('aria-selected', mode === 'chars' ? 'true' : 'false');
      modeWordsBtn.classList.toggle('active', mode === 'words');
      modeWordsBtn.setAttribute('aria-selected', mode === 'words' ? 'true' : 'false');
    }
    if (charsPanel) charsPanel.style.display = mode === 'chars' ? 'block' : 'none';
    if (wordsPanel) wordsPanel.style.display = mode === 'words' ? 'block' : 'none';
    generate();
  }

  function makeCharPassword(len, filteredSets, pool) {
    const chars = [];
    for (let i = 0; i < filteredSets.length && chars.length < len; i++) {
      const s = filteredSets[i];
      chars.push(s[randomIndex(s.length)]);
    }
    while (chars.length < len) chars.push(pool[randomIndex(pool.length)]);
    for (let i = chars.length - 1; i > 0; i--) {
      const j = randomIndex(i + 1);
      const tmp = chars[i]; chars[i] = chars[j]; chars[j] = tmp;
    }
    return chars.join('');
  }

  function makePassphrase() {
    const wc = wordCountInput ? Math.max(3, Math.min(10, parseInt(wordCountInput.value, 10) || 5)) : 5;
    if (wordCountVal) wordCountVal.textContent = wc + ' words';
    const sep = wordSepSel ? wordSepSel.value : '-';
    const doCap = wordCapChk && wordCapChk.checked;
    const addNum = wordNumChk && wordNumChk.checked;
    const picked = [];
    for (let i = 0; i < wc; i++) {
      let w = WORDS[randomIndex(WORDS.length)];
      if (doCap) w = w.charAt(0).toUpperCase() + w.slice(1);
      picked.push(w);
    }
    if (addNum) {
      const idx = randomIndex(picked.length);
      picked[idx] = picked[idx] + String(randomIndex(100)).padStart(2, '0');
    }
    return { text: picked.join(sep), words: wc, addNum: addNum };
  }

  function generate() {
    const qty = countSel ? Math.max(1, Math.min(20, parseInt(countSel.value, 10) || 1)) : 1;

    if (mode === 'words') {
      const items = [];
      let sampleInfo = null;
      for (let i = 0; i < qty; i++) {
        sampleInfo = makePassphrase();
        items.push(sampleInfo.text);
      }
      output.style.textAlign = qty > 1 ? 'left' : 'center';
      output.style.justifyContent = qty > 1 ? 'flex-start' : 'center';
      output.style.fontSize = qty > 1 ? '1rem' : '1.25rem';
      output.textContent = items.join('\n');
      const entropy = Math.round(sampleInfo.words * Math.log2(WORDS.length) + (sampleInfo.addNum ? Math.log2(100) : 0));
      entropyEl.textContent = entropy + ' bits';
      strengthEl.textContent = entropy >= 100 ? 'Very Strong' : entropy >= 75 ? 'Strong' : entropy >= 50 ? 'Moderate' : 'Weak';
      TOOLJIVA_UI.setStatus(statusEl, 'success', 'Generated ' + qty + ' memorable Diceware passphrase' + (qty > 1 ? 's' : '') + ' via CSPRNG.');
      return;
    }

    const activeSets = [];
    if (upperChk.checked) activeSets.push(SETS.upper);
    if (lowerChk.checked) activeSets.push(SETS.lower);
    if (numsChk.checked) activeSets.push(SETS.nums);
    if (symsChk.checked) activeSets.push(SETS.syms);

    const noAmbig = ambigChk && ambigChk.checked;
    const filteredSets = activeSets.map(function (s) {
      return noAmbig ? s.replace(/[0Ol1I]/g, '') : s;
    }).filter(Boolean);

    const pool = filteredSets.join('');
    if (!pool) {
      output.textContent = '';
      entropyEl.textContent = '0 bits';
      strengthEl.textContent = '—';
      TOOLJIVA_UI.setStatus(statusEl, 'error', 'Select at least one character set.');
      return;
    }

    const len = Math.max(8, Math.min(64, parseInt(lengthInput.value, 10) || 16));
    lengthInput.value = len;
    lengthVal.textContent = String(len);

    const results = [];
    for (let k = 0; k < qty; k++) results.push(makeCharPassword(len, filteredSets, pool));
    output.style.textAlign = qty > 1 ? 'left' : 'center';
    output.style.justifyContent = qty > 1 ? 'flex-start' : 'center';
    output.style.fontSize = qty > 1 ? '1rem' : '1.3rem';
    output.textContent = results.join('\n');

    const entropy = Math.round(len * Math.log2(pool.length));
    entropyEl.textContent = entropy + ' bits';
    strengthEl.textContent = entropy >= 100 ? 'Very Strong' : entropy >= 75 ? 'Strong' : entropy >= 50 ? 'Moderate' : 'Weak';
    TOOLJIVA_UI.setStatus(statusEl, 'success', 'Generated ' + qty + ' password' + (qty > 1 ? 's' : '') + ' via rejection-sampled CSPRNG.');
  }

  if (modeCharsBtn) modeCharsBtn.addEventListener('click', function () { setMode('chars'); });
  if (modeWordsBtn) modeWordsBtn.addEventListener('click', function () { setMode('words'); });
  lengthInput.addEventListener('input', generate);
  if (wordCountInput) wordCountInput.addEventListener('input', generate);
  [upperChk, lowerChk, numsChk, symsChk, ambigChk, countSel, wordSepSel, wordCapChk, wordNumChk].forEach(function (c) {
    if (c) c.addEventListener('change', generate);
  });
  document.getElementById('btn-generate').addEventListener('click', generate);
  document.getElementById('btn-copy').addEventListener('click', function () { TOOLJIVA_UI.copyText(output.textContent, 'Password copied'); });
  generate();
})();
