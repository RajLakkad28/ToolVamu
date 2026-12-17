/**
 * ToolJiva — Centralized Google AdSense Configuration
 * Keep `enabled: false` until AdSense approval is granted and real IDs are set.
 * Never place ads inside interactive tool workspaces, inputs, outputs, or near primary buttons.
 */
window.TOOLJIVA_ADS = {
  enabled: false,
  publisherId: 'ca-pub-XXXXXXXXXXXXXXXX',
  slots: {
    belowIntro: '',
    afterTool: '',
    inContent: '',
    pageBottom: ''
  },
  showPlaceholders: false
};

(function () {
  function isValidPublisherId(id) {
    return typeof id === 'string' && /^ca-pub-\d{16}$/.test(id.trim());
  }

  function isValidSlotId(id) {
    return typeof id === 'string' && /^\d{8,15}$/.test(id.trim()) && !/^100000000\d$/.test(id.trim());
  }

  function loadAdSenseScript(publisherId) {
    if (document.querySelector('script[data-tooljiva-adsense], script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]')) {
      return;
    }
    const s = document.createElement('script');
    s.async = true;
    s.crossOrigin = 'anonymous';
    s.src = 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + encodeURIComponent(publisherId);
    s.setAttribute('data-tooljiva-adsense', '1');
    document.head.appendChild(s);
  }

  document.addEventListener('DOMContentLoaded', function () {
    const cfg = window.TOOLJIVA_ADS;
    const slots = document.querySelectorAll('[data-ad-slot]');
    if (!cfg || !slots.length) return;

    const active = Boolean(cfg.enabled) && isValidPublisherId(cfg.publisherId);
    if (active) {
      loadAdSenseScript(cfg.publisherId.trim());
    }

    slots.forEach(function (el) {
      // Never render ads inside interactive tool workspaces
      if (el.closest('.tool-workspace')) {
        el.classList.add('ad-hidden');
        return;
      }
      const slotKey = el.getAttribute('data-ad-slot');
      const slotId = cfg.slots && cfg.slots[slotKey];
      if (!active || !isValidSlotId(slotId)) {
        if (!cfg.showPlaceholders) {
          el.classList.add('ad-hidden');
        }
        return;
      }

      el.classList.remove('ad-hidden');
      el.style.minHeight = slotKey === 'inContent' ? '250px' : '90px';
      el.innerHTML =
        '<ins class="adsbygoogle" style="display:block;min-height:' + (slotKey === 'inContent' ? '250px' : '90px') + '"' +
        ' data-ad-client="' + cfg.publisherId.trim() + '"' +
        ' data-ad-slot="' + slotId.trim() + '"' +
        ' data-ad-format="auto" data-full-width-responsive="true"></ins>';
      try {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
      } catch (_) {}
    });
  });
})();
