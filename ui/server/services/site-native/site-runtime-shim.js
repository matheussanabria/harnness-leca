// @ts-check
"use strict";
// Site run mode: script injected before any script of the site. The Atelier iframe is sandboxed with `allow-scripts`
// only, so it has an opaque origin: localStorage, sessionStorage, cookies and history.pushState throw, and dialogs are
// ignored. This shim gives the site in-memory replacements, so a mocked-data prototype runs end to end.
// Data lives until the frame reloads. It runs INSIDE the page, so it is kept as a string.

const SHIM_SOURCE = `(function () {
  function memoryStorage() {
    var data = {};
    var api = {
      getItem: function (k) { k = String(k); return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null; },
      setItem: function (k, v) { data[String(k)] = String(v); },
      removeItem: function (k) { delete data[String(k)]; },
      clear: function () { data = {}; },
      key: function (i) { return Object.keys(data)[i] === undefined ? null : Object.keys(data)[i]; }
    };
    Object.defineProperty(api, "length", { get: function () { return Object.keys(data).length; } });
    return new Proxy(api, {
      get: function (t, p) { return p in t ? t[p] : (Object.prototype.hasOwnProperty.call(data, p) ? data[p] : undefined); },
      set: function (t, p, v) { data[String(p)] = String(v); return true; },
      deleteProperty: function (t, p) { delete data[String(p)]; return true; },
      has: function (t, p) { return p in t || Object.prototype.hasOwnProperty.call(data, p); }
    });
  }
  function define(name, value) {
    try { Object.defineProperty(window, name, { configurable: true, get: function () { return value; } }); } catch (e) { /* keep the original */ }
  }
  define("localStorage", memoryStorage());
  define("sessionStorage", memoryStorage());
  var jar = "";
  try { Object.defineProperty(document, "cookie", { configurable: true, get: function () { return jar; }, set: function (v) { jar = String(v).split(";")[0]; } }); } catch (e) { /* keep the original */ }
  // Sandbox without allow-modals ignores dialogs, so confirm() would silently answer "no".
  window.alert = function (m) { console.info("[alert]", m); };
  window.confirm = function () { return true; };
  window.prompt = function (m, d) { return d === undefined ? "" : d; };
  ["pushState", "replaceState"].forEach(function (fn) {
    var orig = history[fn];
    history[fn] = function () { try { return orig.apply(history, arguments); } catch (e) { /* opaque origin */ } };
  });
})();`;

module.exports = { SHIM_SOURCE };
