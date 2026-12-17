(function () {
  const input = document.getElementById('case-input');
  const lineModeChk = document.getElementById('case-line-mode');
  const undoBtn = document.getElementById('btn-undo');
  const statusEl = document.getElementById('tool-status');

  const MINOR_WORDS = new Set(['a','an','and','as','at','but','by','for','if','in','nor','of','on','or','per','so','the','to','up','via','vs','yet']);
  let undoStack = [];

  function wordsOf(str) {
    return str
      .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
      .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
      .replace(/[_\-./]+/g, ' ')
      .replace(/['’]/g, '')
      .trim()
      .split(/\s+/)
      .filter(Boolean);
  }

  function toApTitleCase(s) {
    const tokens = s.toLowerCase().split(/(\s+)/);
    const wordIndices = [];
    for (let i = 0; i < tokens.length; i++) {
      if (tokens[i] && !/^\s+$/.test(tokens[i])) wordIndices.push(i);
    }
    const lastWordPos = wordIndices.length ? wordIndices[wordIndices.length - 1] : -1;
    let firstWordSeen = false;
    return tokens.map(function (tok, idx) {
      if (!tok || /^\s+$/.test(tok)) return tok;
      const bare = tok.replace(/^[^a-z0-9]+|[^a-z0-9]+$/gi, '');
      const isEdge = !firstWordSeen || idx === lastWordPos;
      firstWordSeen = true;
      if (!isEdge && MINOR_WORDS.has(bare)) return tok;
      return tok.replace(/(^[^a-zA-Z]*)([a-zA-Z])/, function (_, pre, ch) { return pre + ch.toUpperCase(); });
    }).join('');
  }

  const transforms = {
    upper: function (s) { return s.toUpperCase(); },
    lower: function (s) { return s.toLowerCase(); },
    sentence: function (s) {
      return s.toLowerCase().replace(/(^\s*|[.!?]\s+|\n\s*)([a-z])/g, function (_, pre, c) { return pre + c.toUpperCase(); });
    },
    title: toApTitleCase,
    camel: function (s) {
      return wordsOf(s).map(function (part, i) { const l = part.toLowerCase(); return i === 0 ? l : l.charAt(0).toUpperCase() + l.slice(1); }).join('');
    },
    pascal: function (s) {
      return wordsOf(s).map(function (part) { const l = part.toLowerCase(); return l.charAt(0).toUpperCase() + l.slice(1); }).join('');
    },
    snake: function (s) { return wordsOf(s).map(function (p) { return p.toLowerCase(); }).join('_'); },
    kebab: function (s) { return wordsOf(s).map(function (p) { return p.toLowerCase(); }).join('-'); },
    constant: function (s) { return wordsOf(s).map(function (p) { return p.toUpperCase(); }).join('_'); },
    dot: function (s) { return wordsOf(s).map(function (p) { return p.toLowerCase(); }).join('.'); },
    path: function (s) { return wordsOf(s).map(function (p) { return p.toLowerCase(); }).join('/'); },
    alternating: function (s) {
      let toggle = false;
      return Array.from(s).map(function (ch) {
        if (!/[a-zA-Z]/.test(ch)) return ch;
        toggle = !toggle;
        return toggle ? ch.toLowerCase() : ch.toUpperCase();
      }).join('');
    },
    inverse: function (s) {
      return Array.from(s).map(function (ch) {
        const up = ch.toUpperCase(), lo = ch.toLowerCase();
        return ch === up ? lo : up;
      }).join('');
    }
  };

  function syncUndoBtn() {
    if (undoBtn) undoBtn.disabled = undoStack.length === 0;
  }

  document.querySelectorAll('[data-case]').forEach(function (btn) {
    btn.addEventListener('click', function () {
      const mode = btn.getAttribute('data-case');
      if (!input.value.trim()) {
        TOOLJIVA_UI.setStatus(statusEl, 'error', 'Enter text before converting.');
        return;
      }
      if (TOOLJIVA_UI.checkTextSize && !TOOLJIVA_UI.checkTextSize(input.value, 2000000, statusEl)) return;
      if (transforms[mode]) {
        undoStack.push(input.value);
        if (undoStack.length > 20) undoStack.shift();
        syncUndoBtn();
        const perLine = lineModeChk && lineModeChk.checked;
        input.value = perLine
          ? input.value.split(/\r?\n/).map(function (l) { return l.trim() ? transforms[mode](l) : l; }).join('\n')
          : transforms[mode](input.value);
        input.dispatchEvent(new Event('input'));
        TOOLJIVA_UI.setStatus(statusEl, 'success', 'Converted to ' + btn.textContent.trim() + (perLine ? ' (line-by-line).' : '.'));
      }
    });
  });

  if (undoBtn) {
    undoBtn.addEventListener('click', function () {
      if (!undoStack.length) return;
      input.value = undoStack.pop();
      syncUndoBtn();
      input.dispatchEvent(new Event('input'));
      TOOLJIVA_UI.setStatus(statusEl, 'success', 'Reverted to previous text.');
    });
  }

  document.getElementById('btn-sample').addEventListener('click', function () {
    input.value = "welcome to tooljiva's XMLHttpRequest & online developer utilities";
    input.dispatchEvent(new Event('input'));
  });
  document.getElementById('btn-copy').addEventListener('click', function () { TOOLJIVA_UI.copyText(input.value, 'Converted text copied'); });
  document.getElementById('btn-clear').addEventListener('click', function () {
    undoStack = [];
    syncUndoBtn();
    input.value = '';
    TOOLJIVA_UI.setStatus(statusEl, '', '');
    input.dispatchEvent(new Event('input'));
  });
})();
