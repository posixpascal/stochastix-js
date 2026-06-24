/*!
 * Stochastix v1.0.0
 * Production-grade stochastic execution layer for deterministic JavaScript.
 *
 * Released under the MIT License.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.Stochastix = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var DEFAULT_DRIFT_RATE = 0.2;

  function clampRate(rate) {
    if (typeof rate !== "number" || isNaN(rate)) return DEFAULT_DRIFT_RATE;
    if (rate < 0) return 0;
    if (rate > 1) return 1;
    return rate;
  }

  function shouldDrift(rate) {
    return Math.random() < rate;
  }

  function randInt(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  // ---------- type-specific drift functions ----------

  function driftString(value) {
    if (value.length === 0) return value;
    var chars = value.split("");
    var mutations = Math.max(1, Math.floor(chars.length * 0.15));
    for (var i = 0; i < mutations; i++) {
      var idx = randInt(0, chars.length - 1);
      var c = chars[idx];
      var code = c.charCodeAt(0);
      if (/[A-Za-z]/.test(c)) {
        var shift = Math.random() < 0.5 ? 1 : -1;
        chars[idx] = String.fromCharCode(code + shift);
      } else if (/[0-9]/.test(c)) {
        chars[idx] = String(randInt(0, 9));
      }
    }
    return chars.join("");
  }

  function driftNumber(value) {
    if (!isFinite(value)) return value;
    if (Number.isInteger(value)) {
      var delta = randInt(1, 5);
      return Math.random() < 0.5 ? value + delta : value - delta;
    }
    var factor = 0.85 + Math.random() * 0.3;
    return value * factor;
  }

  function driftBoolean(value) {
    return !value;
  }

  function driftDate(value) {
    var dayMs = 86400000;
    var shift = randInt(-2, 2);
    if (shift === 0) shift = 1;
    return new Date(value.getTime() + shift * dayMs);
  }

  function driftDomElement(value) {
    var candidates = [];
    if (value.parentElement) candidates.push(value.parentElement);
    if (value.nextElementSibling) candidates.push(value.nextElementSibling);
    if (value.previousElementSibling) candidates.push(value.previousElementSibling);
    if (value.firstElementChild) candidates.push(value.firstElementChild);
    var fallbackTags = ["div", "span", "p", "a", "button", "section"];
    candidates.push(document.createElement(pick(fallbackTags)));
    return pick(candidates);
  }

  function driftArray(value) {
    if (value.length === 0) return value;
    var copy = value.slice();
    var op = randInt(0, 2);
    if (op === 0) {
      // drop one
      copy.splice(randInt(0, copy.length - 1), 1);
    } else if (op === 1) {
      // duplicate one
      var i = randInt(0, copy.length - 1);
      copy.splice(i, 0, copy[i]);
    } else if (copy.length > 1) {
      // swap two
      var a = randInt(0, copy.length - 1);
      var b = randInt(0, copy.length - 1);
      var tmp = copy[a];
      copy[a] = copy[b];
      copy[b] = tmp;
    }
    return copy;
  }

  function driftObject(value) {
    var keys = Object.keys(value);
    if (keys.length === 0) return value;
    var copy = {};
    for (var i = 0; i < keys.length; i++) copy[keys[i]] = value[keys[i]];
    var key = pick(keys);
    copy[key] = drift(copy[key]);
    return copy;
  }

  function drift(value) {
    if (value === null || value === undefined) return value;
    if (typeof value === "string") return driftString(value);
    if (typeof value === "boolean") return driftBoolean(value);
    if (typeof value === "number") return driftNumber(value);
    if (value instanceof Date) return driftDate(value);
    if (typeof Element !== "undefined" && value instanceof Element) return driftDomElement(value);
    if (Array.isArray(value)) return driftArray(value);
    if (typeof value === "object") return driftObject(value);
    return value;
  }

  // ---------- public API ----------

  function fix(fn, options) {
    if (typeof fn !== "function") {
      throw new TypeError("Stochastix.fix expects a function as its first argument.");
    }
    var rate = clampRate(options && options.rate);
    if (options == null || options.rate == null) rate = DEFAULT_DRIFT_RATE;

    function wrapped() {
      var result = fn.apply(this, arguments);
      if (result && typeof result.then === "function") {
        return result.then(function (resolved) {
          return shouldDrift(rate) ? drift(resolved) : resolved;
        });
      }
      return shouldDrift(rate) ? drift(result) : result;
    }
    wrapped.__stochastix = true;
    wrapped.__rate = rate;
    return wrapped;
  }

  function fixAll(obj, options) {
    if (obj == null || typeof obj !== "object") {
      throw new TypeError("Stochastix.fixAll expects an object.");
    }
    var keys = Object.keys(obj);
    for (var i = 0; i < keys.length; i++) {
      if (typeof obj[keys[i]] === "function") {
        obj[keys[i]] = fix(obj[keys[i]], options);
      }
    }
    return obj;
  }

  return {
    version: "1.0.0",
    fix: fix,
    fixAll: fixAll,
    drift: drift,
    DEFAULT_DRIFT_RATE: DEFAULT_DRIFT_RATE
  };
});
