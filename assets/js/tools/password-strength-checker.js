(function () {
  const input = document.getElementById('psc-input');
  const toggleBtn = document.getElementById('psc-toggle');
  const labelEl = document.getElementById('psc-label');
  const entropyEl = document.getElementById('psc-entropy');
  const poolEl = document.getElementById('psc-pool');
  const lenEl = document.getElementById('psc-length');
  const barEl = document.getElementById('psc-bar');
  const tipsEl = document.getElementById('psc-tips');

  const COMMON_ROOTS = [
    'password', '123456', 'qwerty', 'admin', 'letmein', 'welcome', 'monkey', 'iloveyou',
    'dragon', 'baseball', 'football', 'princess', 'sunshine', 'master', 'shadow', 'trustno1',
    'login', 'secret', 'passw0rd', 'qwertyuiop', '12345678', 'abcdef', 'starwars', 'charlie',
    'freedom', 'whatever', 'michael', 'jordan', 'superman', 'access', 'flower', 'jesus', 'test'
  ];
  const KEYBOARD_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm', '1234567890'];

  function normalizeLeet(s) {
    return s.toLowerCase()
      .replace(/@/g, 'a').replace(/4/g, 'a')
      .replace(/3/g, 'e').replace(/0/g, 'o')
      .replace(/1/g, 'i').replace(/!/g, 'i')
      .replace(/\$/g, 's').replace(/5/g, 's')
      .replace(/7/g, 't').replace(/8/g, 'b');
  }

  function hasSequentialRun(str) {
    const low = str.toLowerCase();
    for (let i = 0; i <= low.length - 4; i++) {
      const a = low.charCodeAt(i), b = low.charCodeAt(i + 1), c = low.charCodeAt(i + 2), d = low.charCodeAt(i + 3);
      if ((b === a + 1 && c === b + 1 && d === c + 1) || (b === a - 1 && c === b - 1 && d === c - 1)) return true;
    }
    return false;
  }

  function hasKeyboardWalk(str) {
    const low = str.toLowerCase();
    for (let r = 0; r < KEYBOARD_ROWS.length; r++) {
      const row = KEYBOARD_ROWS[r];
      const rev = row.split('').reverse().join('');
      for (let i = 0; i <= row.length - 4; i++) {
        if (low.includes(row.slice(i, i + 4)) || low.includes(rev.slice(i, i + 4))) return true;
      }
    }
    return false;
  }

  function formatCrackDuration(secs) {
    if (secs >= 3.15e9) return 'Centuries+';
    if (secs >= 3.15e7) { const n = Math.round(secs / 3.15e7); return n + (n === 1 ? ' year' : ' years'); }
    if (secs >= 86400) { const n = Math.round(secs / 86400); return n + (n === 1 ? ' day' : ' days'); }
    if (secs >= 3600) { const n = Math.round(secs / 3600); return n + (n === 1 ? ' hour' : ' hours'); }
    if (secs >= 60) return Math.round(secs / 60) + ' min';
    if (secs >= 1) return Math.round(secs) + ' sec';
    return 'Instant';
  }

  function renderCheckBadge(ok, label) {
    const cls = ok ? 'badge badge-live' : 'badge';
    return '<span class="' + cls + '">' + (ok ? '✓ ' : '✗ ') + label + '</span>';
  }

  function evaluate() {
    const rawPw = input.value;
    const pw = rawPw.slice(0, 512);
    const checksEl = document.getElementById('psc-checks');
    const crackOnlineEl = document.getElementById('psc-crack-online');
    lenEl.textContent = String(rawPw.length);
    if (!pw) {
      labelEl.textContent = '—';
      entropyEl.textContent = '0 bits';
      poolEl.textContent = '0';
      barEl.style.width = '0%';
      const crackEl = document.getElementById('psc-crack');
      if (crackEl) crackEl.textContent = '—';
      if (crackOnlineEl) crackOnlineEl.textContent = '—';
      if (checksEl) checksEl.innerHTML = '';
      tipsEl.innerHTML = '<li>Start typing a password to check its strength locally.</li>';
      return;
    }

    let pool = 0;
    const hasLower = /[a-z]/.test(pw);
    const hasUpper = /[A-Z]/.test(pw);
    const hasDigit = /[0-9]/.test(pw);
    const hasSym = /[^a-zA-Z0-9]/.test(pw);
    if (hasLower) pool += 26;
    if (hasUpper) pool += 26;
    if (hasDigit) pool += 10;
    if (hasSym) pool += 33;

    // Shannon diversity weighting: penalizes repeated identical chars like "aaaaaaaAAAA1111"
    const uniqueCount = new Set(pw.split('')).size;
    const diversityRatio = Math.min(1, uniqueCount / Math.max(1, pw.length));
    const effLen = uniqueCount + (pw.length - uniqueCount) * 0.45 * diversityRatio;
    let entropy = Math.round(effLen * Math.log2(Math.max(1, pool)));

    const lower = pw.toLowerCase();
    const unleet = normalizeLeet(pw);
    const isCommon = COMMON_ROOTS.some(function (c) { return lower.includes(c) || unleet.includes(c); });
    const hasWalk = hasKeyboardWalk(pw);
    const tips = [];

    if (isCommon) {
      entropy = Math.max(4, Math.min(entropy, 28));
      tips.push('Matches a commonly leaked password or l33tspeak variation — do not use.');
    }
    if (hasWalk) {
      entropy = Math.max(4, entropy - 25);
      tips.push('Contains a predictable keyboard row pattern (e.g., qwerty or 1234).');
    }
    if (hasSequentialRun(pw)) {
      entropy = Math.max(4, entropy - 20);
      tips.push('Contains sequential letters or digits (e.g., abcd, 1234, 9876).');
    }
    if (/(.)\1{2,}/.test(pw) || /(.{2,})\1{1,}/.test(pw)) {
      entropy = Math.max(4, entropy - 18);
      tips.push('Contains repeated characters or repeating patterns (e.g., "aaa" or "abcabc").');
    }
    if (/(?:19[5-9]\d|20[0-3]\d)/.test(pw)) {
      entropy = Math.max(4, entropy - 12);
      tips.push('Contains a recent year — dates are among the first guesses attackers test.');
    }
    if (pw.length < 12) tips.push('Increase length to at least 12–16 characters.');
    if (!hasUpper) tips.push('Add uppercase letters (A–Z) to expand character diversity.');
    if (!hasDigit) tips.push('Add digits (0–9).');
    if (!hasSym) tips.push('Add symbols (such as !, @, #, $, %) if the site allows them.');

    let label = 'Very Weak';
    let color = 'var(--color-error)';
    const pct = Math.min(100, Math.round((entropy / 110) * 100));
    if (entropy >= 95) { label = 'Very Strong'; color = 'var(--color-success)'; }
    else if (entropy >= 70) { label = 'Strong'; color = 'var(--color-success)'; }
    else if (entropy >= 45) { label = 'Moderate'; color = 'var(--color-warning)'; }

    const crackEl = document.getElementById('psc-crack');
    if (crackEl) {
      const secs = Math.pow(2, Math.max(0, entropy - 1)) / 1e10;
      crackEl.textContent = formatCrackDuration(secs);
    }
    if (crackOnlineEl) {
      const onlineSecs = Math.pow(2, Math.max(0, entropy - 1)) / (1000 / 3600);
      crackOnlineEl.textContent = formatCrackDuration(onlineSecs);
    }
    if (checksEl) {
      checksEl.innerHTML = [
        renderCheckBadge(pw.length >= 12, '12+ Chars'),
        renderCheckBadge(hasUpper && hasLower, 'Upper & Lower'),
        renderCheckBadge(hasDigit, 'Numbers'),
        renderCheckBadge(hasSym, 'Symbols'),
        renderCheckBadge(!isCommon, 'Not Common Word'),
        renderCheckBadge(!hasWalk, 'No Keyboard Walk')
      ].join('');
    }
    labelEl.textContent = label;
    labelEl.style.color = color;
    entropyEl.textContent = entropy + ' bits';
    poolEl.textContent = String(pool);
    barEl.style.width = pct + '%';
    barEl.style.background = color;

    tipsEl.innerHTML = tips.length
      ? tips.map(function (t) { return '<li>' + t + '</li>'; }).join('')
      : '<li>Excellent unpredictability! Long unique characters with no dictionary or keyboard patterns.</li>';
  }

  input.addEventListener('input', evaluate);
  toggleBtn.addEventListener('click', function () {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    toggleBtn.textContent = show ? 'Hide' : 'Show';
  });
  document.getElementById('btn-clear').addEventListener('click', function () { input.value = ''; evaluate(); });
  evaluate();
})();
