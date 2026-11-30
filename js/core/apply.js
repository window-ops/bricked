/*
  Bricked: a series of aggressive terminal warnings
  Copyright (C) 2026 miculpionier <https://miculpionier.ro>
  SPDX-License-Identifier: GPL-3.0-or-later

  Turns preferences into the look of the session: theme, interface font and
  scale, compositor effects, wallpaper, desktop icons, terminal colors and
  cursor, title bars, dock hiding, and application keyboard shortcuts.
*/

(function (B) {
  "use strict";

  var S = B.settings;
  var root = document.documentElement;

  /* The login name chosen in the greeter. It follows the useradd rules, and falls back to "user". */
  B.user = function () {
    var n = String(S.get("session.user") || "").trim().toLowerCase();
    return /^[a-z_][a-z0-9_-]{0,31}$/.test(n) && n !== "root" ? n : "user";
  };
  B.home = function () { return "/home/" + B.user(); };

  /* xfce4-terminal color schemes. "tango" follows the light or dark theme. */
  var SCHEMES = {
    "tango": { label: "Tango (follows the style)" },
    "black-on-white": { label: "Black on White", bg: "#ffffff", fg: "#000000", bright: "#000000", dim: "#555555", red: "#b00000", green: "#1f6f00", yellow: "#7a5c00", blue: "#1c3f99", cyan: "#00666b", selBg: "#1c3f99", selFg: "#ffffff" },
    "white-on-black": { label: "White on Black", bg: "#000000", fg: "#ffffff", bright: "#ffffff", dim: "#a0a0a0", red: "#ff5c5c", green: "#7ee787", yellow: "#ffe066", blue: "#82b1ff", cyan: "#5ce1e6", selBg: "#ffffff", selFg: "#000000" },
    "green-on-black": { label: "Green on Black", bg: "#000000", fg: "#33ff66", bright: "#99ffaa", dim: "#22aa44", red: "#ff6666", green: "#33ff66", yellow: "#e6ff66", blue: "#66ccff", cyan: "#66ffee", selBg: "#33ff66", selFg: "#000000" },
    "solarized-dark": { label: "Solarized (dark)", bg: "#002b36", fg: "#93a1a1", bright: "#eee8d5", dim: "#839496", red: "#ff6e64", green: "#b3c94a", yellow: "#e6b422", blue: "#5cb3ff", cyan: "#4fd1c5", selBg: "#93a1a1", selFg: "#002b36" },
    "solarized-light": { label: "Solarized (light)", bg: "#fdf6e3", fg: "#3e4f55", bright: "#002b36", dim: "#5a6a70", red: "#b3211e", green: "#4f5e00", yellow: "#7a5600", blue: "#1f5f99", cyan: "#1d6660", selBg: "#3e4f55", selFg: "#fdf6e3" },
    "dark-pastels": { label: "Dark Pastels", bg: "#2c2c2c", fg: "#dcdccc", bright: "#ffffff", dim: "#a8a89a", red: "#f0a0a0", green: "#a8e0a8", yellow: "#f0dfaf", blue: "#a0c0f0", cyan: "#93e0e3", selBg: "#dcdccc", selFg: "#2c2c2c" }
  };

  /* group "xfce": shipped with xfdesktop. group "contest": entries to the
     Xfce 4.18 and 4.20 wallpaper contests that were not shipped, the
     most-voted design of each author. Credits: backgrounds/CREDITS.md. */
  var WALLPAPERS = [
    { id: "xfce-x", label: "xfce-x (Xfce 4.20)", group: "xfce" },
    { id: "xfce-light", label: "xfce-light (Xfce 4.20)", group: "xfce" },
    { id: "xfce-mouserace", label: "xfce-mouserace (Xfce 4.20)", group: "xfce" },
    { id: "xfce-cp-dark", label: "xfce-cp-dark (Xfce 4.20)", group: "xfce" },
    { id: "xfce-shapes", label: "xfce-shapes (Xfce 4.18)", group: "xfce" },
    { id: "xfce-flower", label: "xfce-flower (Xfce 4.18)", group: "xfce" },
    { id: "xfce-leaves", label: "xfce-leaves (Xfce 4.18)", group: "xfce" },
    { id: "xfce-verticals", label: "xfce-verticals (Xfce 4.16)", group: "xfce" },
    { id: "xfce-stripes", label: "xfce-stripes (Xfce 4.14)", group: "xfce" },
    { id: "xfce-teal", label: "xfce-teal (Xfce 4.12)", group: "xfce" },
    { id: "contest-cubic-mouse", label: "Cubic mouse, Denis Kuzminok (4.20)", group: "contest" },
    { id: "contest-mono-rec-blue", label: "Modern square, Alireza Shiasi (4.20)", group: "contest" },
    { id: "contest-labyrinth", label: "Labyrinth, PiafJaune (4.20)", group: "contest" },
    { id: "contest-spectre-dark-accent", label: "Spectre dark, Afon Kulikov (4.20)", group: "contest" },
    { id: "contest-flat", label: "Flat colors, kaz sb (4.20)", group: "contest" },
    { id: "contest-mouse-man", label: "Mouse man, christophe (4.20)", group: "contest" },
    { id: "contest-cheese", label: "Cheese, adelmonte (4.20)", group: "contest" },
    { id: "contest-midnight", label: "Midnight, trenus (4.20)", group: "contest" },
    { id: "contest-coast", label: "Coast, Manu Barrio Linares (4.20)", group: "contest" },
    { id: "contest-gray", label: "Gray, Katerina Shkel (4.18)", group: "contest" },
    { id: "contest-orange-geometry", label: "Orange geometry, firstbeelancer (4.18)", group: "contest" },
    { id: "contest-cross", label: "Cross, Martin Wagner (4.18)", group: "contest" }
  ];

  var TERM_VARS = ["bg", "fg", "bright", "dim", "red", "green", "yellow", "blue", "cyan", "selBg", "selFg"];
  var CSS_NAME = { bg: "--term-bg", fg: "--term-fg", bright: "--bright", dim: "--dim", red: "--red", green: "--green", yellow: "--yellow", blue: "--blue", cyan: "--cyan", selBg: "--term-sel-bg", selFg: "--term-sel-fg" };

  function apply() {
    root.setAttribute("data-theme", S.effectiveTheme());
    root.style.setProperty("--ui-font", S.get("ui.fontSize") + "px");
    root.style.setProperty("--title-size", S.get("wm.titleSize") + "px");
    root.setAttribute("data-title-align", S.get("wm.titleAlign"));
    if (document.body) document.body.style.zoom = String(S.get("ui.scale"));

    var comp = S.get("comp.enabled");
    root.classList.toggle("no-compositor", !comp);
    root.classList.toggle("no-shadows", !comp || !S.get("comp.shadows"));
    root.classList.toggle("no-popup-shadows", !comp || !S.get("comp.popupShadows"));
    root.classList.toggle("no-dock-shadows", !comp || !S.get("comp.dockShadows"));
    root.classList.toggle("no-effects", !S.get("comp.effects"));
    root.style.setProperty("--inactive-opacity", comp ? S.get("comp.inactiveOpacity") / 100 : 1);
    root.style.setProperty("--move-opacity", comp ? S.get("comp.moveOpacity") / 100 : 1);
    root.style.setProperty("--resize-opacity", comp ? S.get("comp.resizeOpacity") / 100 : 1);
    root.style.setProperty("--popup-opacity", comp ? S.get("comp.popupOpacity") / 100 : 1);
    root.style.setProperty("--term-alpha", comp ? S.get("term.opacity") + "%" : "100%");

    /* An absolute address, because a relative url() in a variable resolves against the stylesheet that uses it */
    root.style.setProperty("--wallpaper", "url(\"" + new URL("backgrounds/" + S.get("desk.wallpaper") + ".svg", document.baseURI).href + "\")");
    root.style.setProperty("--desk-icon", S.get("desk.iconSize") + "px");

    root.setAttribute("data-cursor-theme", S.get("ui.cursorTheme"));
    root.setAttribute("data-cursor", S.get("term.cursorShape"));
    root.classList.toggle("cursor-steady", !S.get("term.cursorBlink"));
    root.setAttribute("data-scrollbar", S.get("term.scrollbar"));
    root.classList.toggle("no-copy-warnings", S.get("clip").copyWarnings);
    root.classList.toggle("button-hover-highlight", S.get("wm.buttonHoverHighlight"));
    root.classList.toggle("ignore-system-motion", S.get("comp.ignoreReducedMotion"));

    var scheme = SCHEMES[S.get("term.scheme")] || SCHEMES.tango;
    TERM_VARS.forEach(function (k) {
      if (scheme.bg) root.style.setProperty(CSS_NAME[k], scheme[k]);
      else root.style.removeProperty(CSS_NAME[k]);
    });

    var dock = document.getElementById("panel-dock");
    if (dock) dock.setAttribute("data-hide", S.get("panel.dockHide"));
  }

  S.onChange(apply);
  apply();
  document.addEventListener("DOMContentLoaded", apply);

  /* Interface scale, used to turn pointer coordinates into CSS pixels. */
  B.scale = function () {
    return parseFloat(S.get("ui.scale")) || 1;
  };

  /* Keyboard shortcuts, written as Ctrl+Alt+T. */
  B.comboOf = function (e) {
    var key = e.key;
    if (["Control", "Alt", "Shift", "Meta"].indexOf(key) !== -1) return "";
    var parts = [];
    if (e.ctrlKey) parts.push("Ctrl");
    if (e.altKey) parts.push("Alt");
    if (e.shiftKey) parts.push("Shift");
    if (e.metaKey) parts.push("Super");
    /* A letter or digit is taken as typed, so Dvorak and AZERTY users keep
       their own labels. On macOS, Option turns a key into another symbol
       (Option+T types "†"), so there the physical key is used. Elsewhere
       Ctrl+Alt is also how AltGr reports itself (AltGr+T types "ț" on the
       Romanian layout), so the typed character is kept and stays typeable. */
    var mac = /Mac|iPhone|iPad|iPod/.test(navigator.platform || navigator.userAgent || "");
    if (/^[a-z0-9]$/i.test(key)) key = key.toUpperCase();
    else if (mac && e.altKey && e.code && /^Key[A-Z]$/.test(e.code)) key = e.code.slice(3);
    else if (mac && e.altKey && e.code && /^Digit[0-9]$/.test(e.code)) key = e.code.slice(5);
    else if (key.length === 1) key = key.toUpperCase();
    parts.push(key === " " ? "Space" : key);
    return parts.join("+");
  };

  document.addEventListener("keydown", function (e) {
    if (document.querySelector(".shortcut-capture.listening")) return;
    /* No session shortcuts while the login screen is shown. */
    if (document.body.classList.contains("logged-out")) return;
    var combo = B.comboOf(e);
    if (!combo || combo.indexOf("+") === -1) return;
    if (combo === S.get("keys.terminal")) {
      e.preventDefault();
      B.apps.terminal();
    } else if (combo === S.get("keys.desktop")) {
      e.preventDefault();
      B.wm.showDesktop();
    }
  });

  B.SCHEMES = SCHEMES;
  B.WALLPAPERS = WALLPAPERS;
})(window.B);
