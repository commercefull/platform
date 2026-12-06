/**
 * CSRF synchronizer-token injector.
 *
 * Reads the per-session token from <meta name="csrf-token"> (rendered from
 * res.locals.csrfToken by the server middleware) and attaches it to every
 * state-changing same-origin request:
 *   - POST forms  → hidden `_csrf` field + `_csrf` action query param
 *                   (the query param covers multipart bodies, which are not
 *                   parsed when the server middleware runs)
 *   - fetch / XHR → `x-csrf-token` header
 *
 * Plain script (no module imports) so it works on admin and storefront
 * regardless of bundling. Deferred; no-op when the meta tag is absent.
 */
(function () {
  'use strict';

  var meta = document.querySelector('meta[name="csrf-token"]');
  var token = meta && meta.getAttribute('content');
  if (!token) return;

  var SAFE_METHODS = { GET: true, HEAD: true, OPTIONS: true, TRACE: true };

  function sameOrigin(url) {
    try {
      return new URL(url, window.location.href).origin === window.location.origin;
    } catch (_e) {
      return false;
    }
  }

  /* ---- forms ------------------------------------------------------- */

  function ensureHiddenField(form) {
    var field = form.querySelector('input[name="_csrf"]');
    if (!field) {
      field = document.createElement('input');
      field.type = 'hidden';
      field.name = '_csrf';
      form.appendChild(field);
    }
    field.value = token;
  }

  function ensureActionParam(form) {
    try {
      var action = new URL(form.getAttribute('action') || window.location.href, window.location.href);
      if (action.origin !== window.location.origin || action.searchParams.has('_csrf')) return;
      action.searchParams.set('_csrf', token);
      form.setAttribute('action', action.pathname + action.search + action.hash);
    } catch (_e) {
      /* leave the action untouched */
    }
  }

  document.addEventListener(
    'submit',
    function (event) {
      var form = event.target;
      if (!(form instanceof HTMLFormElement)) return;
      var method = (form.getAttribute('method') || 'get').toUpperCase();
      if (SAFE_METHODS[method]) return;
      ensureHiddenField(form);
      ensureActionParam(form);
    },
    true,
  );

  /* ---- fetch ------------------------------------------------------- */

  var originalFetch = window.fetch;
  if (typeof originalFetch === 'function') {
    window.fetch = function (input, init) {
      var method = ((init && init.method) || (input instanceof Request && input.method) || 'GET').toUpperCase();
      var url = typeof input === 'string' ? input : input instanceof Request ? input.url : String(input);
      if (!SAFE_METHODS[method] && sameOrigin(url)) {
        var headers = new Headers((init && init.headers) || (input instanceof Request && input.headers) || undefined);
        if (!headers.has('x-csrf-token')) {
          headers.set('x-csrf-token', token);
          init = Object.assign({}, init, { headers: headers });
          if (input instanceof Request) input = new Request(input, init);
        }
      }
      return originalFetch.call(this, input, init);
    };
  }

  /* ---- XMLHttpRequest ----------------------------------------------- */

  var originalOpen = XMLHttpRequest.prototype.open;
  var originalSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (method, url) {
    this.__csrfUnsafe = !SAFE_METHODS[String(method).toUpperCase()] && sameOrigin(url);
    return originalOpen.apply(this, arguments);
  };
  XMLHttpRequest.prototype.send = function () {
    if (this.__csrfUnsafe) {
      try {
        this.setRequestHeader('x-csrf-token', token);
      } catch (_e) {
        /* header already set or state changed */
      }
    }
    return originalSend.apply(this, arguments);
  };
})();
