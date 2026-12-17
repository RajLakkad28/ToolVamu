/**
 * ToolJiva — Local Favorites & Recent Tools Helper
 */
window.TOOLJIVA_FAVORITES = (function () {
  const FAV_KEY = 'tooljiva-favorites';
  const RECENT_KEY = 'tooljiva-recent-tools';

  function readList(key) {
    try {
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function writeList(key, list) {
    try {
      localStorage.setItem(key, JSON.stringify(list));
    } catch (_) {}
  }

  return {
    getFavorites: function () { return readList(FAV_KEY); },
    toggleFavorite: function (slug) {
      const list = readList(FAV_KEY);
      const idx = list.indexOf(slug);
      if (idx === -1) list.unshift(slug);
      else list.splice(idx, 1);
      writeList(FAV_KEY, list.slice(0, 30));
      return idx === -1;
    },
    isFavorite: function (slug) { return readList(FAV_KEY).includes(slug); },
    recordRecent: function (slug) {
      if (!slug) return;
      const list = readList(RECENT_KEY).filter(function (s) { return s !== slug; });
      list.unshift(slug);
      writeList(RECENT_KEY, list.slice(0, 8));
    },
    getRecent: function () { return readList(RECENT_KEY); }
  };
})();
