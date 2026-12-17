(function () {
  const input = document.getElementById('wc-input');
  const fileInput = document.getElementById('wc-file');
  const wordsEl = document.getElementById('wc-words');
  const charsEl = document.getElementById('wc-chars');
  const charsNoSpaceEl = document.getElementById('wc-chars-nospace');
  const sentencesEl = document.getElementById('wc-sentences');
  const paragraphsEl = document.getElementById('wc-paragraphs');
  const readEl = document.getElementById('wc-read');
  const speakEl = document.getElementById('wc-speak');
  const uniqueEl = document.getElementById('wc-unique');
  const readabilityEl = document.getElementById('wc-readability');
  const avgSentEl = document.getElementById('wc-avg-sent');
  const linesEl = document.getElementById('wc-lines');
  const longestEl = document.getElementById('wc-longest');
  const kwEl = document.getElementById('wc-keywords');

  const STOP = new Set(['the','and','for','that','this','with','you','are','from','have','your','not','but','can','will','all','was','more','has','into','its','our','out','they','them','about','when','also','use','been','just','what','which','their','there','than','then','who','how','why','where','only','very','each','some','such','more']);

  const wordSeg = (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function')
    ? new Intl.Segmenter('en', { granularity: 'word' })
    : null;
  const sentSeg = (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function')
    ? new Intl.Segmenter('en', { granularity: 'sentence' })
    : null;

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function extractWords(text) {
    if (wordSeg && text.length <= 250000) {
      const list = [];
      for (const seg of wordSeg.segment(text)) {
        if (seg.isWordLike) list.push(seg.segment);
      }
      return list;
    }
    return text.match(/[\p{L}\p{N}]+(?:['’\-][\p{L}\p{N}]+)*/gu) || [];
  }

  function countSentences(text) {
    const trimmed = text.trim();
    if (!trimmed) return 0;
    if (sentSeg && trimmed.length <= 250000) {
      let n = 0;
      for (const seg of sentSeg.segment(trimmed)) {
        if (seg.segment.trim().length > 0) n++;
      }
      return n;
    }
    // Decimal & abbreviation aware fallback (avoids splitting 3.14 or e.g.)
    return trimmed.replace(/(\d)\.(\d)/g, '$1_$2').split(/[.!?]+(?=\s|$)/).filter(function (s) { return s.trim().length > 0; }).length;
  }

  function countSyllables(word) {
    const clean = word.toLowerCase().replace(/[^a-z]/g, '');
    if (!clean) return 0;
    if (clean.length <= 3) return 1;
    const trimmed = clean.replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, '').replace(/^y/, '');
    const groups = trimmed.match(/[aeiouy]{1,2}/g);
    return groups ? Math.max(1, groups.length) : 1;
  }

  function update() {
    const text = input.value;
    if (text.length > 5000000) {
      wordsEl.textContent = 'Too large';
      return;
    }
    const wordList = text.trim() ? extractWords(text) : [];
    const words = wordList.length;
    const chars = text.length;
    const charsNoSpace = text.replace(/\s/g, '').length;
    const sentences = countSentences(text);
    const paragraphs = text.trim() ? text.trim().split(/\n\s*\n/).filter(function (p) { return p.trim().length > 0; }).length : 0;
    const lines = text ? text.split(/\r?\n/).length : 0;
    const readMins = words ? Math.max(1, Math.ceil(words / 225)) : 0;
    const speakMins = words ? Math.max(1, Math.ceil(words / 130)) : 0;

    const cleanWords = wordList.map(function (w) { return w.toLowerCase(); });
    const uniqueCount = new Set(cleanWords).size;
    let longest = '';
    let syllables = 0;
    for (let i = 0; i < wordList.length; i++) {
      if (wordList[i].length > longest.length) longest = wordList[i];
      if (i < 50000) syllables += countSyllables(wordList[i]);
    }
    if (words > 50000) syllables = Math.round(syllables * (words / 50000));

    wordsEl.textContent = words.toLocaleString();
    charsEl.textContent = chars.toLocaleString();
    charsNoSpaceEl.textContent = charsNoSpace.toLocaleString();
    sentencesEl.textContent = sentences.toLocaleString();
    paragraphsEl.textContent = paragraphs.toLocaleString();
    readEl.textContent = readMins + ' min';
    if (speakEl) speakEl.textContent = speakMins + ' min';
    if (uniqueEl) uniqueEl.textContent = uniqueCount.toLocaleString();
    if (linesEl) linesEl.textContent = lines.toLocaleString();
    if (avgSentEl) avgSentEl.textContent = sentences ? (words / sentences).toFixed(1) : '0';
    if (longestEl) longestEl.textContent = longest || '—';
    if (readabilityEl) {
      if (!words || !sentences) {
        readabilityEl.textContent = '—';
      } else {
        const rawFlesch = 206.835 - 1.015 * (words / sentences) - 84.6 * (syllables / words);
        const flesch = Math.max(0, Math.min(100, Math.round(rawFlesch)));
        const band = flesch >= 70 ? 'Easy' : flesch >= 50 ? 'Standard' : flesch >= 30 ? 'Difficult' : 'Academic';
        readabilityEl.textContent = flesch + ' (' + band + ')';
      }
    }

    if (kwEl) {
      const freq = Object.create(null);
      cleanWords.forEach(function (w) {
        if (w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w)) freq[w] = (freq[w] || 0) + 1;
      });
      const top = Object.entries(freq).sort(function (a, b) { return b[1] - a[1]; }).slice(0, 5);
      kwEl.innerHTML = top.length
        ? '<span style="font-size:0.8rem;font-weight:600;color:var(--color-text-secondary);margin-right:6px;">Top Keywords:</span>' +
          top.map(function (pair) { return '<span class="chip">' + esc(pair[0]) + ' <strong>(' + pair[1] + ')</strong></span>'; }).join('')
        : '';
    }
  }

  const debouncedUpdate = TOOLJIVA_UI.debounce ? TOOLJIVA_UI.debounce(update, 150) : update;
  input.addEventListener('input', function () {
    if (input.value.length > 4000) debouncedUpdate();
    else update();
  });
  document.getElementById('btn-sample').addEventListener('click', function () {
    input.value = 'Good writing is clear, concise, and helpful. When you count words (like API v2.1 or tooljiva.com metrics) and characters in real time, you can trim unnecessary fluff and hit exact targets.\n\nEverything in ToolJiva runs locally inside your browser, so drafts stay completely private.';
    input.dispatchEvent(new Event('input'));
    update();
  });
  document.getElementById('btn-copy').addEventListener('click', function () { TOOLJIVA_UI.copyText(input.value, 'Text copied'); });
  document.getElementById('btn-download').addEventListener('click', function () { TOOLJIVA_UI.downloadFile('draft.txt', input.value); });
  document.getElementById('btn-clear').addEventListener('click', function () { input.value = ''; update(); input.dispatchEvent(new Event('input')); });
  if (fileInput) {
    fileInput.addEventListener('change', function () {
      const f = fileInput.files && fileInput.files[0];
      if (!f) return;
      if (TOOLJIVA_UI.checkFileSize && !TOOLJIVA_UI.checkFileSize(f, 5)) return;
      const reader = new FileReader();
      reader.onerror = function () { if (wordsEl) wordsEl.textContent = 'Read error'; };
      reader.onload = function (e) { input.value = e.target.result; update(); input.dispatchEvent(new Event('input')); };
      reader.readAsText(f);
    });
  }
  update();
})();
