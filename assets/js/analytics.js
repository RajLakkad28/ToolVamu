/**
 * ToolJiva — Privacy-Friendly Google Analytics 4 Wrapper
 * Keep `enabled: false` until a real GA4 Measurement ID is configured.
 * NEVER sends user-entered text, passwords, tokens, uploaded filenames, or file contents.
 */
window.TOOLJIVA_ANALYTICS = {
  enabled: false,
  gaMeasurementId: 'G-XXXXXXXXXX',
  _initialized: false,

  isValidMeasurementId: function (id) {
    return typeof id === 'string' && /^G-[A-Z0-9]{6,16}$/i.test(id.trim()) && !/X{4,}/i.test(id);
  },

  init: function () {
    if (this._initialized) return false;
    if (!this.enabled || !this.isValidMeasurementId(this.gaMeasurementId)) return false;
    if (document.querySelector('script[data-tooljiva-ga], script[src*="googletagmanager.com/gtag/js"]')) {
      this._initialized = true;
      return false;
    }

    const id = this.gaMeasurementId.trim();
    window.dataLayer = window.dataLayer || [];
    if (typeof window.gtag !== 'function') {
      window.gtag = function () { window.dataLayer.push(arguments); };
    }
    window.gtag('js', new Date());
    window.gtag('config', id, { anonymize_ip: true, allow_google_signals: false });

    const s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(id);
    s.setAttribute('data-tooljiva-ga', '1');
    document.head.appendChild(s);

    this._initialized = true;
    return true;
  },

  trackEvent: function (eventName, params) {
    if (!this.enabled || !this.isValidMeasurementId(this.gaMeasurementId) || typeof window.gtag !== 'function') return;
    const safeName = String(eventName || '').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 40);
    if (!safeName) return;
    const safeParams = {};
    if (params && typeof params === 'object') {
      if (params.tool_slug) safeParams.tool_slug = String(params.tool_slug).replace(/[^a-z0-9-]/gi, '').slice(0, 64);
      if (params.action) safeParams.action = String(params.action).replace(/[^a-z0-9_-]/gi, '').slice(0, 32);
      if (params.category) safeParams.category = String(params.category).replace(/[^a-z0-9 &\-\/]/gi, '').slice(0, 40);
    }
    window.gtag('event', safeName, safeParams);
  }
};

document.addEventListener('DOMContentLoaded', function () {
  if (window.TOOLJIVA_ANALYTICS) window.TOOLJIVA_ANALYTICS.init();
});
