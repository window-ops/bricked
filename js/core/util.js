/*
  Bricked: a series of aggressive terminal warnings
  Copyright (C) 2026 miculpionier <https://miculpionier.ro>
  SPDX-License-Identifier: GPL-3.0-or-later

  Small DOM and storage helpers shared by every module.
*/

window.B = window.B || {};

(function (B) {
  "use strict";

  var uid = 0;

  function add(el, child) {
    if (child === null || child === undefined || child === false) return;
    if (Array.isArray(child)) {
      child.forEach(function (c) { add(el, c); });
      return;
    }
    el.appendChild(typeof child === "string" || typeof child === "number" ? document.createTextNode(String(child)) : child);
  }

  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        var value = attrs[key];
        if (value === null || value === undefined || value === false) return;
        if (key === "class") el.className = value;
        else if (key === "style") el.setAttribute("style", value);
        else if (key.indexOf("on") === 0 && typeof value === "function") el.addEventListener(key.slice(2), value);
        else el.setAttribute(key, value === true ? "" : value);
      });
    }
    for (var i = 2; i < arguments.length; i++) add(el, arguments[i]);
    return el;
  }

  function icon(size, name, alt) {
    return h("img", { class: "icon icon-" + size, src: "icons/" + size + "/" + name + ".svg", alt: alt || "", width: size, height: size, draggable: "false" });
  }

  function nextId(prefix) {
    uid += 1;
    return (prefix || "id") + "-" + uid;
  }

  var statusEl = null;
  function announce(message) {
    statusEl = statusEl || document.getElementById("status");
    if (!statusEl || statusEl.nodeType !== 1) return;
    statusEl.textContent = "";
    var target = statusEl;
    window.setTimeout(function () { if (target && target.nodeType === 1) target.textContent = message; }, 60);
  }

  var toastEl = null;
  var toastTimer = 0;
  function toast(message, actionLabel, action) {
    if (!toastEl) {
      toastEl = h("div", { class: "app-toast", role: "status", "aria-live": "polite" });
      document.body.appendChild(toastEl);
    }
    window.clearTimeout(toastTimer);
    toastEl.textContent = "";
    toastEl.appendChild(h("span", null, message));
    if (actionLabel && typeof action === "function") {
      var button = h("button", { type: "button", class: "app-toast-action" }, actionLabel);
      button.addEventListener("click", function () {
        window.clearTimeout(toastTimer);
        toastEl.hidden = true;
        action();
      });
      toastEl.appendChild(button);
    }
    toastEl.hidden = false;
    toastTimer = window.setTimeout(function () { if (toastEl) toastEl.hidden = true; }, 10000);
  }

  /*
    Saved data lives in sessionStorage by default, so it ends with the tab.
    Choosing "Remember on this device" moves it to localStorage. The choice
    itself is the one value kept in localStorage, under bricked.storage.
  */
  var KEYS = ["prefs", "cleared", "history"];
  function area(mode) {
    try { return mode === "local" ? window.localStorage : window.sessionStorage; } catch (e) { return null; }
  }
  function currentMode() {
    try { return window.localStorage.getItem("bricked.storage") === "local" ? "local" : "session"; } catch (e) { return "session"; }
  }
  /* How this page was reached: "reload", "navigate", "back_forward" or "prerender". */
  function loadType() {
    try {
      var nav = window.performance && performance.getEntriesByType && performance.getEntriesByType("navigation")[0];
      if (nav && nav.type) return nav.type;
      if (window.performance && performance.navigation) return performance.navigation.type === 1 ? "reload" : "navigate";
    } catch (e) { /* timing API unavailable */ }
    return "navigate";
  }
  /* sessionStorage outlives the page: it stays for the life of the tab and
     comes back with a duplicated or restored tab. Tab-only data is kept
     across a reload of this page and erased on every other arrival. */
  function wipeSession() {
    var s = area("session");
    if (!s) return;
    KEYS.forEach(function (k) {
      try { s.removeItem("bricked." + k); } catch (e) { /* storage unavailable */ }
    });
  }
  var mode = currentMode();
  if (mode === "session") {
    if (loadType() !== "reload") wipeSession();
    /* Remove the old leave-prompt flag written by versions that saved on exit. */
    try {
      if (window.localStorage.getItem("bricked.leavePromptShown") !== null) window.localStorage.removeItem("bricked.leavePromptShown");
    } catch (e) { /* storage may be disabled */ }
  }

  var store = {
    get: function (key, fallback) {
      try {
        var raw = area(mode).getItem("bricked." + key);
        return raw === null ? fallback : JSON.parse(raw);
      } catch (e) {
        return fallback;
      }
    },
    set: function (key, value) {
      try { area(mode).setItem("bricked." + key, JSON.stringify(value)); } catch (e) { /* storage unavailable */ }
    },
    remove: function (key) {
      try { area(mode).removeItem("bricked." + key); } catch (e) { /* storage unavailable */ }
    },
    mode: function () { return mode; },
    setMode: function (next) {
      next = next === "local" ? "local" : "session";
      if (next === mode) return;
      try {
        var from = area(mode);
        var to = area(next);
        KEYS.forEach(function (k) {
          var v = from.getItem("bricked." + k);
          if (v !== null) to.setItem("bricked." + k, v);
          from.removeItem("bricked." + k);
        });
        if (next === "local") window.localStorage.setItem("bricked.storage", "local");
        else {
          window.localStorage.removeItem("bricked.storage");
          window.localStorage.removeItem("bricked.leavePromptShown");
        }
      } catch (e) { /* storage unavailable */ }
      mode = next;
    }
  };

  function isNarrow() {
    return window.matchMedia("(max-width: 48rem), (max-height: 30rem)").matches;
  }

  /* Input modality: GTK draws focus rings only after keyboard navigation. */
  var NAV_KEYS = ["Tab", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "F6", "F10", "Home", "End", "PageUp", "PageDown"];
  document.addEventListener("keydown", function (e) {
    if (NAV_KEYS.indexOf(e.key) !== -1 || (e.shiftKey && e.key === "F10")) document.documentElement.classList.add("kbd");
  }, true);
  document.addEventListener("pointerdown", function () {
    document.documentElement.classList.remove("kbd");
  }, true);

  /* Context menus: components open their own Xfce menus; text fields get the
     GTK entry menu; everywhere else nothing opens, as in GTK. The browser's
     own menu never appears. */
  document.addEventListener("contextmenu", function (e) {
    var t = e.target;
    if (!e.defaultPrevented && t.closest && B.menu) {
      var field = t.closest("input[type=text], input[type=number], textarea");
      if (field && !field.classList.contains("cap")) B.menu.entry(field, B.menuPos(e));
    }
    e.preventDefault();
  });

  /* Where to open a context menu: at the pointer, or beside the focused
     element when the menu key or Shift+F10 opened it. */
  function menuPos(e) {
    if (e.clientX || e.clientY) return { x: e.clientX, y: e.clientY };
    var r = (e.target && e.target.getBoundingClientRect) ? e.target.getBoundingClientRect() : { left: 0, bottom: 0 };
    return { x: r.left + 8, y: r.bottom };
  }
  document.addEventListener("dragstart", function (e) {
    if (e.target && e.target.tagName === "IMG") e.preventDefault();
  });

  B.menuPos = menuPos;
  B.h = h;
  B.add = add;
  B.icon = icon;
  B.nextId = nextId;
  B.announce = announce;
  B.toast = toast;
  B.store = store;

  /* Offer a one-time browser leave prompt while using tab-only storage. */
  var leavePromptArmed = false;
  var stayTimer = 0;
  var leavePromptEligible = !!(navigator.userActivation && navigator.userActivation.hasBeenActive);
  ["pointerdown", "keydown", "touchstart"].forEach(function (type) {
    document.addEventListener(type, function () { leavePromptEligible = true; }, { once: true, capture: true });
  });
  function leavePromptWasShown() {
    try { return window.sessionStorage.getItem("bricked.leavePromptShown") === "1"; } catch (e) { return false; }
  }
  window.addEventListener("beforeunload", function (e) {
    if (leavePromptWasShown() || !leavePromptEligible || store.mode() === "local") return;
    try { window.sessionStorage.setItem("bricked.leavePromptShown", "1"); } catch (e2) { /* storage may be disabled */ }
    leavePromptArmed = true;
    /* Pressing Stay fires no page event. The page is paused while the prompt
       is open, so the first timer runs once the player has answered. After
       Leave the page still lives for a moment, so the second timer gives it
       time to unload; pagehide then cancels the hint. */
    window.clearTimeout(stayTimer);
    stayTimer = window.setTimeout(function () {
      stayTimer = window.setTimeout(function () {
        if (!leavePromptArmed) return;
        leavePromptArmed = false;
        showStorageHint();
      }, 500);
    }, 50);
    e.preventDefault();
    e.returnValue = "Your data is temporary and will be lost when this tab closes. Stay to open storage settings.";
  });
  window.addEventListener("pagehide", function () {
    window.clearTimeout(stayTimer);
    leavePromptArmed = false;
  });
  window.addEventListener("pageshow", function (e) {
    /* Back or Forward can restore this page from the back/forward cache with
       its memory intact. In tab-only mode, erase the data and start fresh. */
    if (e.persisted && store.mode() === "session") {
      leavePromptArmed = false;
      wipeSession();
      window.location.reload();
      return;
    }
    if (leavePromptArmed) showStorageHint();
    leavePromptArmed = false;
  });
  function showStorageHint() {
    toast("Your data is still temporary. Change this in Terminal Settings → Game → Saved data.", "Storage settings", function () {
      if (B.apps && B.apps.prefs) B.apps.prefs(null, "game");
    });
  }
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible" && leavePromptArmed) {
      showStorageHint();
      leavePromptArmed = false;
    }
  });
  B.isNarrow = isNarrow;
})(window.B);
