/*
  Bricked: a series of aggressive terminal warnings
  Copyright (C) 2026 miculpionier <https://miculpionier.ro>
  SPDX-License-Identifier: GPL-3.0-or-later

  Boot: build the desktop and open a maximized terminal with the prompt focused.
*/

(function (B) {
  "use strict";

  function boot() {
    B.panel.init();
    if (B.settings.get("term.openAtLogin")) {
      var term = B.apps.terminal({ maximized: true, motd: true });
      window.requestAnimationFrame(function () {
        if (!document.body.contains(term.win.el)) return;
        var input = term.activeInput();
        if (input && window.matchMedia("(pointer: fine)").matches) input.focus({ preventScroll: true });
      });
    } else {
      document.getElementById("main").focus({ preventScroll: true });
    }
  }

  function startAfterFirstPaint() {
    /* Let the base desktop and styles settle before measuring the first window. */
    window.requestAnimationFrame(function () {
      window.requestAnimationFrame(boot);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", startAfterFirstPaint, { once: true });
  } else {
    startAfterFirstPaint();
  }
})(window.B);
