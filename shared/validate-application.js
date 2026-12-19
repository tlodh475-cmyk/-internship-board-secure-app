/* Application form rules, shared by the browser (window.ApplyRules) and the server (require).
   One set of rules means the client and the server can never disagree. */
(function (root) {
  'use strict';

  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  /** Only http and https links are allowed. javascript:, data: and others are refused. */
  function isSafeUrl(text) {
    if (typeof text !== 'string') return false;
    const trimmed = text.trim();
    if (!trimmed) return false;
    try {
      const url = new URL(trimmed);
      return url.protocol === 'http:' || url.protocol === 'https:';
    } catch {
      return false;
    }
  }

  /**
   * input = { name, email, portfolio_url, message }
   * returns { ok: boolean, errors: { field: message }, clean: { trimmed values } }
   * Rules: name 2-80 characters after trimming; email must match EMAIL (max 254);
   * portfolio_url optional but must be safe when given; message optional, max 1000 characters.
   */
  function validateApplication(input) {
    const src = input && typeof input === 'object' && !Array.isArray(input) ? input : {};
    const errors = {};

    const name = typeof src.name === 'string' ? src.name.trim() : '';
    const email = typeof src.email === 'string' ? src.email.trim() : '';
    const portfolioUrl = typeof src.portfolio_url === 'string' ? src.portfolio_url.trim() : '';
    const message = typeof src.message === 'string' ? src.message.trim() : '';

    if (name.length < 2 || name.length > 80) {
      errors.name = 'Name must be 2 to 80 characters';
    }

    if (!email || email.length > 254 || !EMAIL.test(email)) {
      errors.email = 'Enter a valid email address (max 254 characters)';
    }

    if (src.portfolio_url !== undefined && src.portfolio_url !== null && portfolioUrl !== '') {
      if (typeof src.portfolio_url !== 'string' || portfolioUrl.length > 500 || !isSafeUrl(portfolioUrl)) {
        errors.portfolio_url = 'Enter a valid http:// or https:// URL';
      }
    } else if (src.portfolio_url !== undefined && src.portfolio_url !== null && typeof src.portfolio_url !== 'string') {
      errors.portfolio_url = 'Portfolio URL must be text';
    }

    if (src.message !== undefined && src.message !== null && message !== '') {
      if (typeof src.message !== 'string' || message.length > 1000) {
        errors.message = 'Message must be at most 1000 characters';
      }
    } else if (src.message !== undefined && src.message !== null && typeof src.message !== 'string') {
      errors.message = 'Message must be text';
    }

    return {
      ok: Object.keys(errors).length === 0,
      errors,
      clean: {
        name,
        email,
        portfolio_url: portfolioUrl || null,
        message: message || null,
      },
    };
  }

  const api = { isSafeUrl, validateApplication, EMAIL };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ApplyRules = api;
})(this);

