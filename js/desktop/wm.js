/*
  Bricked: a series of aggressive terminal warnings
  Copyright (C) 2026 miculpionier <https://miculpionier.ro>
  SPDX-License-Identifier: GPL-3.0-or-later

  A small xfwm4: Greybird-style title bars, the xfwm4 button layout string
  (O menu, S shade, H minimize, M maximize, C close, | title), click or
  mouse focus, double click actions, dragging with snapping, tiling by
  dragging to a screen edge, resizing, maximize, shade and minimize.

  Size hints work as ICCCM WM_NORMAL_HINTS do for xfwm4: a window may give
  minWidth, minHeight, maxWidth, maxHeight and a sizeIncrement function
  (xfce4-terminal resizes in whole character cells). A window created with
  resizable: false has a fixed size, as a GTK dialog with resizable unset:
  xfwm4 draws no maximize button, will not maximize or tile it, and offers
  no resize handle. A resizable window with autoHeight cannot shrink below
  the height of its content, as GTK never allocates less than a widget's
  minimum request.
*/

(function (B) {
  "use strict";

  var h = B.h;
  var S = B.settings;
  var layer = null;
  var windows = [];
  var listeners = [];
  var Z_BASE = 10;
  var stack = [];
  var desktopHidden = [];
  var SNAP = 12;

  var BUTTONS = {
    O: { cls: "menu", label: "Window menu" },
    S: { cls: "shade", label: "Shade" },
    H: { cls: "hide", label: "Minimize" },
    M: { cls: "maximize", label: "Maximize" },
    C: { cls: "close", label: "Close" }
  };

  /* Stacking order: z-index is renumbered from Z_BASE on every raise, so it
     never exceeds Z_BASE plus the number of open windows. Windows marked
     Always on Top stay above the rest. */
  function ordered() {
    return stack.filter(function (w) { return !w.onTop; }).concat(stack.filter(function (w) { return w.onTop; }));
  }

  function restack() {
    ordered().forEach(function (w, i) { w.el.style.zIndex = String(Z_BASE + i); });
  }

  function raise(win) {
    var i = stack.indexOf(win);
    if (i !== -1) stack.splice(i, 1);
    stack.push(win);
    restack();
  }

  function notify() {
    listeners.forEach(function (fn) { fn(windows); });
  }

  /* Window coordinates are CSS pixels relative to the window layer, which
     starts below the top panel. Pointer coordinates are divided by the
     interface scale. */
  function workArea() {
    var l = layer || document.getElementById("wm-layer");
    return { x: 0, y: 0, w: l.clientWidth, h: l.clientHeight };
  }

  function pointer(e) {
    var base = layer.getBoundingClientRect();
    var z = B.scale();
    return { x: (e.clientX - base.left) / z, y: (e.clientY - base.top) / z };
  }

  function active() {
    for (var i = windows.length - 1; i >= 0; i--) {
      if (windows[i].el.classList.contains("active")) return windows[i];
    }
    return null;
  }

  var preview = null;
  function showPreview(rect) {
    if (!preview) {
      preview = h("div", { class: "tile-preview", "aria-hidden": "true" });
      layer.appendChild(preview);
    }
    preview.hidden = !rect;
    if (rect) {
      preview.style.left = rect.x + "px";
      preview.style.top = rect.y + "px";
      preview.style.width = rect.w + "px";
      preview.style.height = rect.h + "px";
    }
  }

  function create(opts) {
    if (opts.singletonKey) {
      var existing = windows.filter(function (w) {
        return w.singletonKey === opts.singletonKey && document.body.contains(w.el);
      })[0];
      if (existing) {
        existing.focus();
        return existing;
      }
    }
    layer = layer || document.getElementById("wm-layer");
    var parentWin = opts.centerOnDesktop ? null : (opts.parent || (opts.dialog ? active() : null));
    var titleId = B.nextId("wtitle");
    var numId = titleId + "-n";
    var titleText = h("span", { class: "xfwm-title-text", id: titleId }, opts.title);
    var left = h("span", { class: "xfwm-buttons left" });
    var right = h("span", { class: "xfwm-buttons right" });
    var titlebar = h("div", { class: "xfwm-titlebar" }, left, h("span", { class: "xfwm-title" }, titleText), right);
    var body = h("div", { class: "xfwm-body" });
    var grip = h("div", { class: "xfwm-grip", "aria-hidden": "true" });
    var el = h("section", {
      class: "xfwm" + (opts.dialog ? " dialog" : ""),
      tabindex: "-1",
      role: opts.dialog ? "dialog" : "region",
      "aria-labelledby": titleId + " " + numId,
      "data-app": opts.app || null
    }, h("span", { class: "sr-only", id: numId }, ", window " + titleId.split("-").pop()), titlebar, body, opts.resizable === false ? null : grip);
    B.add(body, opts.content);

    var win = {
      el: el,
      body: body,
      app: opts.app,
      singletonKey: opts.singletonKey || null,
      iconName: opts.icon || "org.xfce.terminal",
      title: opts.title,
      maximized: false,
      minimized: false,
      shaded: false,
      tiled: false,
      onTop: false,
      dialog: !!opts.dialog,
      resizable: opts.resizable !== false,
      hints: {
        minWidth: opts.minWidth || null,
        minHeight: opts.minHeight || null,
        maxWidth: opts.maxWidth || null,
        maxHeight: opts.maxHeight || null,
        increment: opts.sizeIncrement || null,
        autoHeight: !!opts.autoHeight,
        width: opts.width || null
      },
      focusTarget: opts.focusTarget || null,
      onClose: opts.onClose || null,
      onDestroy: opts.onDestroy || null,
      helpTopic: opts.helpTopic || null,
      parent: parentWin,
      returnFocus: document.activeElement,
      geom: null
    };

    function buildButtons() {
      left.textContent = "";
      right.textContent = "";
      var parts = S.get("buttonLayout").split("|");
      [[parts[0], left], [parts[1] || "", right]].forEach(function (pair) {
        pair[0].split("").forEach(function (code) {
          var def = BUTTONS[code];
          if (!def) return;
          if (win.dialog && (code === "M" || code === "S" || code === "H")) return;
          if (code === "M" && !win.resizable) return;
          var label = def.label;
          if (code === "M" && (win.maximized || win.tiled)) label = "Restore";
          if (code === "S" && win.shaded) label = "Unshade";
          var b = h("button", { type: "button", class: "wbtn wbtn-" + def.cls, "aria-label": label, title: label, "data-code": code });
          // xfwm4 shows the application icon in place of the window menu button.
          if (code === "O" && win.iconName) {
            b.classList.add("app-icon");
            b.style.backgroundImage = "url(\"icons/16/" + win.iconName + ".svg\")";
          }
          b.addEventListener("click", function (e) {
            e.stopPropagation();
            if (code === "C") win.close();
            else if (code === "H") win.minimize();
            else if (code === "M") win.toggleMax();
            else if (code === "S") win.toggleShade();
            else if (code === "O") windowMenu(b);
          });
          b.addEventListener("pointerdown", function (e) { e.stopPropagation(); });
          b.addEventListener("dblclick", function (e) { e.stopPropagation(); });
          pair[1].appendChild(b);
        });
      });
    }

    function windowMenu(anchor, pos) {
      var o = { label: "Window menu", returnTo: el };
      if (pos) { o.x = pos.x; o.y = pos.y; } else { o.anchor = anchor; }
      B.menu.open([
        { label: "Minimize", action: win.minimize, disabled: win.dialog },
        { label: win.maximized || win.tiled ? "Unmaximize" : "Maximize", action: win.toggleMax, disabled: win.dialog || !win.resizable || B.isNarrow() },
        { label: win.shaded ? "Unshade" : "Shade", action: win.toggleShade, disabled: win.dialog },
        { separator: true },
        { label: "Always on Top", checked: !!win.onTop, action: function () { win.onTop = !win.onTop; restack(); } },
        { separator: true },
        { label: "Close", icon: "window-close", action: win.close }
      ], o);
    }
    win.windowMenu = windowMenu;
    titlebar.addEventListener("contextmenu", function (e) {
      e.preventDefault();
      windowMenu(null, B.menuPos(e));
    });

    win.setTitle = function (t) {
      win.title = t;
      titleText.textContent = t;
      notify();
    };

    win.focus = function (noFocusMove, noRaise) {
      windows.forEach(function (w) { w.el.classList.remove("active"); });
      el.classList.add("active");
      if (!noRaise) raise(win);
      if (win.minimized) {
        win.minimized = false;
        el.hidden = false;
      }
      if (!noFocusMove) {
        var target = win.focusTarget ? win.focusTarget() : null;
        if (target) target.focus({ preventScroll: true });
        else if (!el.contains(document.activeElement)) el.focus({ preventScroll: true });
      }
      notify();
    };

    win.minimize = function () {
      if (win.dialog) return;
      win.minimized = true;
      el.hidden = true;
      el.classList.remove("active");
      focusTopmost(win);
      notify();
    };

    function saveGeom() {
      if (!win.maximized && !win.tiled) win.geom = { left: el.style.left, top: el.style.top, width: el.style.width, height: el.style.height };
    }

    function restoreGeom() {
      if (!win.geom) return;
      el.style.left = win.geom.left;
      el.style.top = win.geom.top;
      el.style.width = win.geom.width;
      el.style.height = win.geom.height;
    }

    win.setMax = function (on) {
      if (on) saveGeom();
      win.maximized = on;
      el.classList.toggle("maximized", on);
      if (!on) {
        win.tiled = false;
        el.classList.remove("tiled");
        restoreGeom();
      }
      buildButtons();
      notify();
    };

    win.tile = function (side) {
      var area = workArea();
      saveGeom();
      win.tiled = true;
      win.maximized = false;
      el.classList.remove("maximized");
      el.classList.add("tiled");
      el.style.top = "0px";
      el.style.height = area.h + "px";
      el.style.width = Math.round(area.w / 2) + "px";
      el.style.left = (side === "left" ? 0 : Math.round(area.w / 2)) + "px";
      buildButtons();
      notify();
    };

    win.toggleMax = function () {
      if (win.dialog || !win.resizable || B.isNarrow()) return;
      if (win.tiled) { win.setMax(false); return; }
      win.setMax(!win.maximized);
    };

    win.toggleShade = function () {
      if (win.dialog) return;
      win.shaded = !win.shaded;
      el.classList.toggle("shaded", win.shaded);
      buildButtons();
    };

    win.close = function (force) {
      if (!force && win.onClose && win.onClose() === false) return;
      var i = windows.indexOf(win);
      if (i !== -1) windows.splice(i, 1);
      var si = stack.indexOf(win);
      if (si !== -1) stack.splice(si, 1);
      restack();
      el.remove();
      /* Runs on every close, forced or not, so apps can release timers. */
      if (win.onDestroy) win.onDestroy();
      focusTopmost(null, win.returnFocus);
      notify();
    };

    win.rebuildButtons = buildButtons;

    /* Dragging, with snapping to edges and tiling at the screen edges */
    titlebar.addEventListener("pointerdown", function (e) {
      win.focus(true);
      if (e.button !== 0 || win.maximized || B.isNarrow()) return;
      var start = pointer(e);
      var origin = { x: parseFloat(el.style.left) || 0, y: parseFloat(el.style.top) || 0 };
      var area = workArea();
      var moved = false;
      var tileTarget = null;
      titlebar.setPointerCapture(e.pointerId);
      document.documentElement.classList.add("wm-dragging");
      function moveTo(ev) {
        var p = pointer(ev);
        if (!moved && Math.abs(p.x - start.x) + Math.abs(p.y - start.y) < 3) return;
        if (!moved) {
          moved = true;
          el.classList.add("moving");
          if (win.tiled) {
            var w = parseFloat(win.geom && win.geom.width) || el.offsetWidth;
            win.tiled = false;
            el.classList.remove("tiled");
            restoreGeom();
            origin.x = p.x - w / 2;
            start = p;
            buildButtons();
          }
        }
        var wdt = el.offsetWidth;
        var hgt = el.offsetHeight;
        var nx = origin.x + p.x - start.x;
        var ny = origin.y + p.y - start.y;
        if (S.get("wm.snap")) {
          var edgesX = [0, area.w];
          var edgesY = [0, area.h];
          windows.forEach(function (o) {
            if (o === win || o.minimized || o.maximized || o.dialog) return;
            var ox = parseFloat(o.el.style.left) || 0;
            var oy = parseFloat(o.el.style.top) || 0;
            edgesX.push(ox, ox + o.el.offsetWidth);
            edgesY.push(oy, oy + o.el.offsetHeight);
          });
          edgesX.forEach(function (x) {
            if (Math.abs(nx - x) < SNAP) nx = x;
            else if (Math.abs(nx + wdt - x) < SNAP) nx = x - wdt;
          });
          edgesY.forEach(function (y) {
            if (Math.abs(ny - y) < SNAP) ny = y;
            else if (Math.abs(ny + hgt - y) < SNAP) ny = y - hgt;
          });
        }
        nx = Math.min(Math.max(nx, -wdt + 80), area.w - 80);
        ny = Math.min(Math.max(ny, 0), area.h - 30);
        el.style.left = nx + "px";
        el.style.top = ny + "px";
        tileTarget = null;
        if (S.get("wm.tile") && !win.dialog && win.resizable) {
          if (p.x <= 2) tileTarget = "left";
          else if (p.x >= area.w - 2) tileTarget = "right";
          else if (p.y <= 2) tileTarget = "top";
        }
        showPreview(tileTarget === "top" ? { x: 0, y: 0, w: area.w, h: area.h }
          : tileTarget ? { x: tileTarget === "left" ? 0 : area.w / 2, y: 0, w: area.w / 2, h: area.h } : null);
      }
      var ended = false;
      /* pointerup, pointercancel and lostpointercapture can all arrive for
         one drag; only the first counts, and only a real release tiles. */
      function up(ev) {
        if (ended) return;
        ended = true;
        document.documentElement.classList.remove("wm-dragging");
        el.classList.remove("moving");
        showPreview(null);
        titlebar.removeEventListener("pointermove", moveTo);
        titlebar.removeEventListener("pointerup", up);
        titlebar.removeEventListener("pointercancel", up);
        titlebar.removeEventListener("lostpointercapture", up);
        if (ev && ev.type !== "pointerup") return;
        if (tileTarget === "top") {
          el.style.left = origin.x + "px";
          el.style.top = origin.y + "px";
          win.setMax(true);
        } else if (tileTarget) {
          el.style.left = origin.x + "px";
          el.style.top = origin.y + "px";
          win.tile(tileTarget);
        }
      }
      titlebar.addEventListener("pointermove", moveTo);
      titlebar.addEventListener("pointerup", up);
      titlebar.addEventListener("pointercancel", up);
      titlebar.addEventListener("lostpointercapture", up);
    });

    titlebar.addEventListener("dblclick", function (e) {
      if (e.target.closest(".wbtn")) return;
      var action = S.get("wm.dblclick");
      if (action === "maximize") win.toggleMax();
      else if (action === "shade") win.toggleShade();
      else if (action === "minimize") win.minimize();
    });

    /* Resizing, within the window's size hints */
    function limits() {
      var hints = win.hints;
      var area = workArea();
      var left = parseFloat(el.style.left) || 0;
      var top = parseFloat(el.style.top) || 0;
      var minW = hints.minWidth || (win.dialog && hints.width) || 320;
      var minH = hints.minHeight || 180;
      if (hints.autoHeight) {
        var current = el.style.height;
        el.style.height = "auto";
        minH = Math.max(minH, el.offsetHeight);
        el.style.height = current;
      }
      var maxW = Math.min(hints.maxWidth || Infinity, area.w - left);
      var maxH = Math.min(hints.maxHeight || Infinity, area.h - top);
      return {
        minW: minW, minH: minH,
        maxW: Math.max(minW, maxW), maxH: Math.max(minH, maxH),
        inc: hints.increment ? hints.increment() : null
      };
    }

    /* With an increment, sizes stay on the grid that starts at the size the
       drag began from, so a terminal always shows whole cells. */
    function fit(start, delta, min, max, step) {
      if (!step || step < 1) return Math.min(max, Math.max(min, start + delta));
      var v = start + Math.round(delta / step) * step;
      while (v < min) v += step;
      while (v > max && v - step >= min) v -= step;
      return v;
    }

    grip.addEventListener("pointerdown", function (e) {
      if (win.maximized || !win.resizable || B.isNarrow()) return;
      e.preventDefault();
      var start = pointer(e);
      var w0 = el.offsetWidth;
      var h0 = el.offsetHeight;
      var lim = limits();
      grip.setPointerCapture(e.pointerId);
      document.documentElement.classList.add("wm-resizing");
      el.classList.add("resizing");
      win.tiled = false;
      el.classList.remove("tiled");
      function size(ev) {
        var p = pointer(ev);
        el.style.width = fit(w0, p.x - start.x, lim.minW, lim.maxW, lim.inc && lim.inc.w) + "px";
        el.style.height = fit(h0, p.y - start.y, lim.minH, lim.maxH, lim.inc && lim.inc.h) + "px";
      }
      function up() {
        document.documentElement.classList.remove("wm-resizing");
        el.classList.remove("resizing");
        grip.removeEventListener("pointermove", size);
        grip.removeEventListener("pointerup", up);
        grip.removeEventListener("pointercancel", up);
        grip.removeEventListener("lostpointercapture", up);
      }
      grip.addEventListener("pointermove", size);
      grip.addEventListener("pointerup", up);
      grip.addEventListener("pointercancel", up);
      grip.addEventListener("lostpointercapture", up);
    });

    el.addEventListener("pointerdown", function () {
      if (!el.classList.contains("active") || stack[stack.length - 1] !== win) win.focus(true);
    });
    el.addEventListener("pointerenter", function () {
      if (S.get("wm.focusFollowsMouse") && !el.classList.contains("active") && !document.documentElement.classList.contains("wm-dragging")) {
        win.focus(false, !S.get("wm.raiseOnFocus"));
      }
    });
    el.addEventListener("focusin", function () {
      if (!el.classList.contains("active")) win.focus(true);
    });
    el.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && win.dialog && !e.defaultPrevented) {
        e.preventDefault();
        win.close();
      }
    });

    /* Placement */
    var area = workArea();
    var w = Math.min(opts.width || 720, area.w - 20);
    var ht = Math.min(opts.height || 460, area.h - 20);
    el.style.width = w + "px";
    if (opts.autoHeight) el.style.height = "auto";
    else el.style.height = ht + "px";
    el.style.left = Math.max(0, (area.w - w) / 2) + "px";
    el.style.top = Math.max(0, (area.h - ht) / 2) + "px";

    buildButtons();
    layer.appendChild(el);
    var bounds = { left: 0, top: 0, width: area.w, height: area.h };
    if (parentWin && parentWin.el && document.body.contains(parentWin.el) && !parentWin.minimized) {
      var layerRect = layer.getBoundingClientRect();
      var parentRect = parentWin.el.getBoundingClientRect();
      var scale = B.scale() || 1;
      bounds = {
        left: (parentRect.left - layerRect.left) / scale,
        top: (parentRect.top - layerRect.top) / scale,
        width: parentRect.width / scale,
        height: parentRect.height / scale
      };
    }
    var width = el.offsetWidth;
    var height = el.offsetHeight;
    var px = bounds.left + (bounds.width - width) / 2;
    var py = bounds.top + (bounds.height - height) / 2;
    var sameSizeCount = windows.filter(function (other) {
      return !other.minimized && other.parent === parentWin && other.dialog === !!opts.dialog &&
        Math.abs(other.el.offsetWidth - width) < 2 && Math.abs(other.el.offsetHeight - height) < 2;
    }).length;
    var cascade = (sameSizeCount % 8) * 28;
    px += cascade;
    py += cascade;
    el.style.left = Math.round(Math.max(0, Math.min(px, area.w - width))) + "px";
    el.style.top = Math.round(Math.max(0, Math.min(py, area.h - height))) + "px";
    windows.push(win);
    if (win.resizable && (opts.maximized || (B.isNarrow() && !win.dialog))) win.setMax(true);
    win.focus();
    return win;
  }

  function focusTopmost(except, fallback) {
    var visible = stack.filter(function (w) { return w !== except && !w.minimized; });
    var top = visible[visible.length - 1];
    if (top) {
      top.focus();
    } else {
      windows.forEach(function (w) { w.el.classList.remove("active"); });
      if (fallback && document.body.contains(fallback)) fallback.focus();
      else {
        var desk = document.getElementById("desktop-icons");
        var first = desk && desk.querySelector("button");
        if (first) first.focus({ preventScroll: true });
      }
    }
  }

  S.onChange(function (key) {
    if (key === "buttonLayout") windows.forEach(function (w) { w.rebuildButtons(); });
  });

  /* Keep every window reachable after the viewport shrinks. */
  window.addEventListener("resize", function () {
    if (!layer) return;
    var area = workArea();
    windows.forEach(function (w) {
      if (B.isNarrow() && !w.maximized && !w.dialog && w.resizable) { w.setMax(true); return; }
      if (w.maximized) return;
      if (w.tiled) { w.tile(parseFloat(w.el.style.left) > 0 ? "right" : "left"); return; }
      var width = w.el.offsetWidth;
      var height = w.el.offsetHeight;
      if (width > area.w) w.el.style.width = area.w + "px";
      if (height > area.h) w.el.style.height = area.h + "px";
      var left = parseFloat(w.el.style.left) || 0;
      var top = parseFloat(w.el.style.top) || 0;
      w.el.style.left = Math.max(0, Math.min(left, area.w - Math.min(width, area.w))) + "px";
      w.el.style.top = Math.max(0, Math.min(top, area.h - 30)) + "px";
    });
  });

  B.wm = {
    create: create,
    windows: function () { return windows; },
    active: active,
    onChange: function (fn) { listeners.push(fn); },
    /* As in xfwm4: the first press hides the visible windows and remembers
       them; the next press brings back only those, in their old stacking
       order, so windows the user minimized stay minimized. */
    showDesktop: function () {
      var visible = stack.filter(function (w) { return !w.minimized && !w.dialog; });
      if (visible.length) {
        visible.forEach(function (w) {
          if (desktopHidden.indexOf(w) === -1) desktopHidden.push(w);
          w.minimize();
        });
        return;
      }
      var restore = desktopHidden.filter(function (w) { return windows.indexOf(w) !== -1 && w.minimized; });
      if (!restore.length) restore = stack.filter(function (w) { return w.minimized && !w.dialog; });
      desktopHidden = [];
      restore.sort(function (a, b) { return stack.indexOf(a) - stack.indexOf(b); });
      restore.forEach(function (w) { w.focus(); });
    },
    closeAll: function () {
      windows.slice().forEach(function (w) { w.close(true); });
    },
    BUTTONS: BUTTONS
  };
})(window.B);
