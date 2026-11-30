/*
  Bricked: a series of aggressive terminal warnings
  Copyright (C) 2026 miculpionier <https://miculpionier.ro>
  SPDX-License-Identifier: GPL-3.0-or-later

  Preferences, level progress and command history, kept in this browser only.
  Keys are grouped by the Xfce settings dialog that owns them.
*/

(function (B) {
  "use strict";

  var DEFAULTS = {
    /* Xfce Terminal Settings */
    "timer": "standard",
    "game.choiceColors": true,
    "game.showMechanic": true,
    "game.acceptPhraseVariants": true,
    "clip": { pasteConfirm: false, pasteAll: false, copyWarnings: false, drop: false },
    "menubar": true,
    "term.fontSize": 15,
    "term.cursorShape": "block",
    "term.cursorBlink": true,
    "term.scheme": "tango",
    "term.opacity": 100,
    "term.scrollback": 120,
    "term.scrollbar": "right",
    "term.confirmClose": true,
    "term.showQuit": true,
    "term.openAtLogin": true,
    /* Appearance */
    "ui.theme": "system",
    "ui.cursorTheme": "adwaita",
    "ui.fontSize": 14,
    "ui.scale": 1,
    /* Window Manager */
    "buttonLayout": "O|HMC",
    "wm.buttonHoverHighlight": false,
    "wm.titleAlign": "center",
    "wm.titleSize": 12,
    "wm.focusFollowsMouse": false,
    "wm.raiseOnFocus": true,
    "wm.dblclick": "maximize",
    "wm.snap": true,
    "wm.tile": true,
    /* Window Manager Tweaks: Compositor */
    "comp.enabled": true,
    "comp.shadows": true,
    "comp.popupShadows": true,
    "comp.dockShadows": true,
    "comp.inactiveOpacity": 100,
    "comp.moveOpacity": 100,
    "comp.resizeOpacity": 100,
    "comp.popupOpacity": 100,
    "comp.effects": true,
    "comp.ignoreReducedMotion": false,
    /* Panel */
    "panel.clock24": true,
    "panel.showDate": false,
    "panel.dockHide": "intelligent",
    /* Desktop */
    "desk.singleClick": false,
    "desk.iconSize": 48,
    "desk.wallpaper": "xfce-x",
    "session.user": "user",
    /* Keyboard: application shortcuts */
    "keys.terminal": "Ctrl+Alt+T",
    "keys.desktop": "Ctrl+Alt+D"
  };

  var TIMER_MODES = {
    standard: { factor: 1, label: "Standard", hint: "Typing stages have a short timer." },
    relaxed: { factor: 3, label: "Relaxed", hint: "The timer runs three times as long." },
    off: { factor: 0, label: "Off", hint: "There is no timer. This suits screen readers, switch access and slow typing." }
  };

  var listeners = [];

  function clone(v) {
    return JSON.parse(JSON.stringify(v));
  }

  function load() {
    var saved = B.store.get("prefs", {});
    /* Saved data that is not a plain object is ignored, so the defaults load. */
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) saved = {};
    if (saved.fontSize && !saved["term.fontSize"]) saved["term.fontSize"] = saved.fontSize;
    if (saved.theme && !saved["ui.theme"]) saved["ui.theme"] = saved.theme;
    var prefs = clone(DEFAULTS);
    Object.keys(DEFAULTS).forEach(function (k) {
      if (!(k in saved)) return;
      if (k === "clip") {
        Object.keys(prefs.clip).forEach(function (c) { if (saved.clip && typeof saved.clip[c] === "boolean") prefs.clip[c] = saved.clip[c]; });
      } else if (typeof saved[k] === typeof DEFAULTS[k]) {
        prefs[k] = saved[k];
      }
    });
    if (!TIMER_MODES[prefs.timer]) prefs.timer = DEFAULTS.timer;
    prefs.buttonLayout = prefs.buttonLayout.replace(/\?/g, "");
    if (!/^[OSHMC|]*$/.test(prefs.buttonLayout) || prefs.buttonLayout.split("|").length !== 2) prefs.buttonLayout = DEFAULTS.buttonLayout;
    if (prefs["ui.cursorTheme"] !== "adwaita" && prefs["ui.cursorTheme"] !== "system") prefs["ui.cursorTheme"] = "adwaita";
    return prefs;
  }

  var prefs = load();

  function set(key, value) {
    prefs[key] = value;
    B.store.set("prefs", prefs);
    listeners.forEach(function (fn) { fn(key, value); });
  }

  function setClip(key, value) {
    prefs.clip[key] = value;
    set("clip", prefs.clip);
  }

  function reset(keys) {
    keys.forEach(function (k) { prefs[k] = clone(DEFAULTS[k]); });
    B.store.set("prefs", prefs);
    listeners.forEach(function (fn) { fn(keys[0], prefs[keys[0]]); });
  }

  var systemDark = window.matchMedia("(prefers-color-scheme: dark)");

  function effectiveTheme() {
    var t = prefs["ui.theme"];
    if (t === "light" || t === "dark" || t === "contrast") return t;
    return systemDark.matches ? "dark" : "light";
  }

  if (systemDark.addEventListener) {
    systemDark.addEventListener("change", function () { listeners.forEach(function (fn) { fn("ui.theme", prefs["ui.theme"]); }); });
  }

  /* Level progress */

  var cleared = B.store.get("cleared", []);
  if (!Array.isArray(cleared)) cleared = [];

  function markCleared(id) {
    if (cleared.indexOf(id) === -1) {
      cleared.push(id);
      B.store.set("cleared", cleared);
    }
  }

  /* Command history, shared by every terminal */

  var history = B.store.get("history", []);
  if (!Array.isArray(history)) history = [];

  function pushHistory(cmd) {
    if (history[history.length - 1] === cmd) return;
    history.push(cmd);
    if (history.length > 500) history = history.slice(-500);
    B.store.set("history", history);
  }

  B.settings = {
    TIMER_MODES: TIMER_MODES,
    DEFAULTS: DEFAULTS,
    get: function (key) { return prefs[key]; },
    set: set,
    setClip: setClip,
    reset: reset,
    onChange: function (fn) { listeners.push(fn); },
    effectiveTheme: effectiveTheme,
    markCleared: markCleared,
    isCleared: function (id) { return cleared.indexOf(id) !== -1; },
    resetProgress: function () { cleared = []; B.store.set("cleared", cleared); },
    pushHistory: pushHistory,
    getHistory: function () { return history; },
    clearHistory: function () { history = []; B.store.set("history", history); }
  };
})(window.B);
