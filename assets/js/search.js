/**
 * ToolJiva — Global Search (Hero Dropdown + Ctrl/Cmd+K Modal)
 */
(function () {
  function getCategoryName(slug) {
    const cat = (window.TOOLJIVA_CATEGORIES || []).find(function (c) { return c.slug === slug; });
    return cat ? cat.shortName : slug;
  }

  function toolHref(tool) {
    return tool.live ? '/tools/' + tool.slug : '/tools/?q=' + encodeURIComponent(tool.name);
  }

  function searchTools(query) {
    const q = (query || '').trim().toLowerCase();
    const list = window.TOOLJIVA_TOOLS || [];
    if (!q) {
      return list.filter(function (t) { return t.live; }).slice(0, 8);
    }
    return list
      .filter(function (t) {
        return (
          t.name.toLowerCase().includes(q) ||
          t.description.toLowerCase().includes(q) ||
          t.category.toLowerCase().includes(q) ||
          (t.keywords || []).some(function (k) { return k.toLowerCase().includes(q); })
        );
      })
      .sort(function (a, b) {
        if (a.live !== b.live) return a.live ? -1 : 1;
        const aStarts = a.name.toLowerCase().startsWith(q) ? 1 : 0;
        const bStarts = b.name.toLowerCase().startsWith(q) ? 1 : 0;
        return bStarts - aStarts;
      })
      .slice(0, 10);
  }

  function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function renderResults(container, results, query) {
    if (!results.length) {
      container.innerHTML =
        '<div style="padding:18px;text-align:center;color:var(--color-text-secondary);font-size:0.9rem;">No tools matched "' +
        escapeHtml(query) + '". Try searching for JSON, Base64, JWT, Regex, or Password.</div>';
      return;
    }
    container.innerHTML = results.map(function (t) {
      const badge = t.live
        ? '<span class="badge badge-live">Live</span>'
        : '<span class="badge badge-soon">Planned</span>';
      return (
        '<a class="search-result-row" href="' + toolHref(t) + '">' +
        '<div><strong>' + escapeHtml(t.name) + '</strong>' +
        '<div class="search-result-meta">' + escapeHtml(getCategoryName(t.category)) + ' · ' + escapeHtml(t.description.slice(0, 68)) + (t.description.length > 68 ? '…' : '') + '</div></div>' +
        badge + '</a>'
      );
    }).join('');
  }

  document.addEventListener('DOMContentLoaded', function () {
    // 1. Hero inline search
    const heroInput = document.getElementById('hero-search-input');
    const heroResults = document.getElementById('hero-search-results');
    if (heroInput && heroResults) {
      heroInput.addEventListener('input', function () {
        const val = heroInput.value;
        if (!val.trim()) {
          heroResults.classList.remove('open');
          heroResults.innerHTML = '';
          return;
        }
        renderResults(heroResults, searchTools(val), val);
        heroResults.classList.add('open');
      });
      heroInput.addEventListener('focus', function () {
        if (heroInput.value.trim()) {
          renderResults(heroResults, searchTools(heroInput.value), heroInput.value);
          heroResults.classList.add('open');
        }
      });
      document.addEventListener('click', function (e) {
        if (!heroInput.contains(e.target) && !heroResults.contains(e.target)) {
          heroResults.classList.remove('open');
        }
      });
    }

    // 2. Global search modal (Ctrl/Cmd + K)
    const modalBackdrop = document.getElementById('search-modal-backdrop');
    const modalInput = document.getElementById('search-modal-input');
    const modalList = document.getElementById('search-modal-list');
    const triggers = document.querySelectorAll('[data-open-search]');

    function openModal() {
      if (!modalBackdrop || !modalInput || !modalList) return;
      modalBackdrop.classList.add('open');
      renderResults(modalList, searchTools(''), '');
      setTimeout(function () { modalInput.focus(); }, 30);
    }

    function closeModal() {
      if (!modalBackdrop) return;
      modalBackdrop.classList.remove('open');
    }

    triggers.forEach(function (btn) {
      btn.addEventListener('click', openModal);
    });

    if (modalBackdrop && modalInput && modalList) {
      modalInput.addEventListener('input', function () {
        renderResults(modalList, searchTools(modalInput.value), modalInput.value);
      });
      modalBackdrop.addEventListener('click', function (e) {
        if (e.target === modalBackdrop) closeModal();
      });
      document.addEventListener('keydown', function (e) {
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
          e.preventDefault();
          openModal();
        } else if (e.key === 'Escape' && modalBackdrop.classList.contains('open')) {
          closeModal();
        }
      });
    }
  });
})();
