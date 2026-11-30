/*
  Bricked: a series of aggressive terminal warnings
  Copyright (C) 2026 miculpionier <https://miculpionier.ro>
  SPDX-License-Identifier: GPL-3.0-or-later

  The Xfce default panel layout (xfce4-panel migrate/default.xml):
  panel 1 at the top, 26 px, dark mode: Applications menu, window buttons,
  expanding separator, clock, separator, action buttons.
  panel 2 at the bottom, 48 px, hides intelligently: Show Desktop,
  separator, launchers, separator, directory menu.
  The pager, notification area, web browser and app finder launchers of
  the real default are left out because nothing here would answer them.
*/

(function (B) {
  "use strict";

  var h = B.h;

  function appItems() {
    return [
      { label: "Terminal Emulator", icon: "org.xfce.terminal", action: function () { B.apps.terminal(); } },
      { label: "File Manager", icon: "org.xfce.thunar", action: function () { B.apps.thunar("~"); } },
      { separator: true },
      { label: "Accessories", icon: "applications-accessories", submenu: [
        { label: "Mousepad", icon: "org.xfce.mousepad", action: function () { B.apps.mousepad("README"); } },
        { label: "Thunar File Manager", icon: "org.xfce.thunar", action: function () { B.apps.thunar("~"); } }
      ] },
      { label: "Settings", icon: "preferences-desktop", submenu: [
        { label: "Settings Manager", icon: "org.xfce.settings.manager", action: function () { B.apps.settings("manager"); } },
        { separator: true },
        { label: "Appearance", icon: "org.xfce.settings.appearance", action: function () { B.apps.settings("appearance"); } },
        { label: "Desktop", icon: "org.xfce.xfdesktop", action: function () { B.apps.settings("desktop"); } },
        { label: "Keyboard", icon: "org.xfce.settings.keyboard", action: function () { B.apps.settings("keyboard"); } },
        { label: "Panel", icon: "org.xfce.panel", action: function () { B.apps.settings("panel"); } },
        { label: "Window Manager", icon: "org.xfce.xfwm4", action: function () { B.apps.settings("wm"); } },
        { label: "Window Manager Tweaks", icon: "org.xfce.xfwm4-tweaks", action: function () { B.apps.settings("tweaks"); } },
        { label: "Xfce Terminal Settings", icon: "org.xfce.terminal-settings", action: function () { B.apps.prefs(); } }
      ] },
      { label: "System", icon: "applications-system", submenu: [
        { label: "Xfce Terminal", icon: "org.xfce.terminal", action: function () { B.apps.terminal(); } },
        { label: "About System", icon: "debian-logo", action: function () { B.apps.aboutSystem(); } }
      ] },
      { separator: true },
      { label: "About Bricked", icon: "org.xfce.about", action: function () { B.apps.about(); } },
      { label: "Log Out", icon: "system-log-out", action: function () { B.apps.logout(); } }
    ];
  }

  function menuButton(btn, items, label, above) {
    btn.addEventListener("click", function () {
      if (B.menu.isOpenFor(btn)) { B.menu.close(false); return; }
      btn.setAttribute("aria-expanded", "true");
      B.menu.open(items(), { anchor: btn, label: label, above: !!above, onClose: function () { btn.setAttribute("aria-expanded", "false"); } });
    });
  }

  function buildTopPanel() {
    var panel = document.getElementById("panel-top");
    var appsBtn = h("button", { type: "button", class: "panel-btn apps", "aria-label": "Applications", "aria-haspopup": "menu", "aria-expanded": "false" },
      B.icon(16, "distributor-logo"), h("span", { class: "panel-label", "aria-hidden": "true" }, "Applications"));
    menuButton(appsBtn, appItems, "Applications");

    var tasks = h("div", { class: "tasklist", role: "toolbar", "aria-label": "Window buttons", tabindex: "0" });
    var taskScrollLeft = h("button", { type: "button", class: "task-scroll-arrow left", "aria-label": "Scroll window list left", title: "Scroll window list left", hidden: true });
    var taskScrollRight = h("button", { type: "button", class: "task-scroll-arrow right", "aria-label": "Scroll window list right", title: "Scroll window list right", hidden: true });
    var taskStrip = h("div", { class: "task-scroll-container" }, taskScrollLeft, tasks, taskScrollRight);

    function updateTaskScroll() {
      var maxScroll = Math.max(0, tasks.scrollWidth - tasks.clientWidth);
      var overflow = maxScroll > 1;
      taskScrollLeft.hidden = !overflow;
      taskScrollRight.hidden = !overflow;
      taskScrollLeft.disabled = !overflow || tasks.scrollLeft <= 1;
      taskScrollRight.disabled = !overflow || tasks.scrollLeft >= maxScroll - 1;
      taskStrip.title = overflow ? "Use the arrows, scroll, or press Left and Right to see more windows." : "";
    }

    taskScrollLeft.addEventListener("click", function () { tasks.scrollLeft -= 180; });
    taskScrollRight.addEventListener("click", function () { tasks.scrollLeft += 180; });
    tasks.addEventListener("scroll", updateTaskScroll, { passive: true });
    window.addEventListener("resize", updateTaskScroll);
    tasks.addEventListener("wheel", function (e) {
      if (!tasks.scrollWidth || tasks.scrollWidth <= tasks.clientWidth) return;
      if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
        tasks.scrollLeft += e.deltaY;
        e.preventDefault();
      }
    }, { passive: false });
    tasks.addEventListener("keydown", function (e) {
      if (e.target !== tasks) return;
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        tasks.scrollLeft += e.key === "ArrowRight" ? 140 : -140;
        e.preventDefault();
      }
    });
    var clock = h("time", { class: "panel-clock" });
    var actions = h("button", { type: "button", class: "panel-btn actions", "aria-haspopup": "menu", "aria-expanded": "false", "aria-label": "Session menu, " + B.user() },
      h("span", { "aria-hidden": "true" }, B.user()));
    menuButton(actions, function () {
      return [{ label: "Log Out...", icon: "system-log-out", action: function () { B.apps.logout(); } }];
    }, "Session menu");

    B.add(panel, [appsBtn, taskStrip, h("span", { class: "panel-spacer" }), clock, h("span", { class: "panel-sep", "aria-hidden": "true" }), actions]);

    function tick() {
      var d = new Date();
      var time = d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: !B.settings.get("panel.clock24") });
      clock.textContent = B.settings.get("panel.showDate") ? d.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" }) + ", " + time : time;
      clock.setAttribute("datetime", d.toISOString());
      clock.title = d.toLocaleDateString([], { weekday: "long", year: "numeric", month: "long", day: "numeric" });
    }
    tick();
    window.setInterval(tick, 15000);
    B.settings.onChange(function (key) { if (key.indexOf("panel.") === 0) tick(); });
    B.settings.onChange(function (key) {
      if (key !== "session.user") return;
      actions.setAttribute("aria-label", "Session menu, " + B.user());
      actions.firstChild.textContent = B.user();
    });

    B.wm.onChange(function (wins) {
      tasks.textContent = "";
      wins.filter(function (w) { return !w.dialog; }).forEach(function (w) {
        var isActive = w.el.classList.contains("active") && !w.minimized;
        var b = h("button", { type: "button", class: "task" + (isActive ? " active" : "") + (w.minimized ? " minimized" : ""), "aria-pressed": String(isActive), title: w.title },
          B.icon(16, w.iconName), h("span", { class: "task-label" }, w.title));
        b.addEventListener("click", function () {
          if (isActive) w.minimize();
          else w.focus();
        });
        b.addEventListener("contextmenu", function (e) {
          e.preventDefault();
          if (w.windowMenu) w.windowMenu(null, { x: e.clientX, y: e.clientY });
        });
        tasks.appendChild(b);
      });
      window.requestAnimationFrame(updateTaskScroll);
      updateDock(wins);
    });
  }

  var dock = null;

  /* Dock hiding, as in Panel Preferences: never, intelligently (when a
     window covers it), or always. */
  var lastWins = [];
  function updateDock(wins) {
    lastWins = wins || lastWins;
    if (!dock) return;
    var mode = B.settings.get("panel.dockHide");
    var covered = lastWins.some(function (w) { return (w.maximized || w.tiled) && !w.minimized && !w.dialog; });
    dock.classList.toggle("autohide", mode === "always" || (mode === "intelligent" && covered));
  }
  B.settings.onChange(function (key) { if (key === "panel.dockHide") updateDock(); });

  function buildDock() {
    dock = document.getElementById("panel-dock");
    var bar = h("div", { class: "dock-bar", role: "toolbar", "aria-label": "Launchers" });
    function launcher(label, icon, run) {
      var b = h("button", { type: "button", class: "dock-btn", "aria-label": label, title: label }, B.icon(48, icon));
      b.addEventListener("click", run);
      return b;
    }
    var dirBtn = h("button", { type: "button", class: "dock-btn", "aria-label": "Home folder menu", title: "Home", "aria-haspopup": "menu", "aria-expanded": "false" }, B.icon(48, "user-home"));
    menuButton(dirBtn, function () {
      return [
        { label: "Open Folder", icon: "org.xfce.thunar", action: function () { B.apps.thunar("~"); } },
        { label: "Open in Terminal", icon: "org.xfce.terminal", action: function () { B.apps.terminal(); } },
        { separator: true },
        { label: "bricked", icon: "folder", action: function () { B.apps.thunar("~/bricked"); } },
        { label: "Desktop", icon: "user-desktop", action: function () { B.apps.thunar("~/Desktop"); } }
      ];
    }, "Home folder", true);
    B.add(bar, [
      launcher("Show Desktop", "user-desktop", function () { B.wm.showDesktop(); }),
      h("span", { class: "dock-sep", "aria-hidden": "true" }),
      launcher("Terminal Emulator", "org.xfce.terminal", function () { B.apps.terminal(); }),
      launcher("File Manager", "org.xfce.thunar", function () { B.apps.thunar("~"); }),
      h("span", { class: "dock-sep", "aria-hidden": "true" }),
      dirBtn
    ]);
    dock.appendChild(bar);
    var reveal = h("div", { class: "dock-reveal", "aria-hidden": "true" });
    reveal.addEventListener("pointerenter", function () { dock.classList.add("peek"); });
    dock.addEventListener("pointerleave", function () { if (!dock.contains(document.activeElement)) dock.classList.remove("peek"); });
    document.body.appendChild(reveal);
  }

  function buildDesktop() {
    var box = document.getElementById("desktop-icons");
    var items = [
      { label: "File System", icon: "drive-harddisk", run: function () { B.apps.thunar("/"); } },
      { label: "Home", icon: "user-home", run: function () { B.apps.thunar("~"); } },
      { label: "Trash", icon: "user-trash", run: function () { B.apps.thunar("trash:///"); } }
    ];
    function select(b) {
      box.querySelectorAll(".desk-icon").forEach(function (x) { x.classList.toggle("selected", x === b); });
    }
    items.forEach(function (it) {
      var b = h("button", { type: "button", class: "desk-icon" }, B.icon(48, it.icon), h("span", { class: "desk-label" }, it.label));
      b.addEventListener("contextmenu", function (e) {
        e.preventDefault();
        select(b);
        var pos = B.menuPos(e);
        var list = [
          { label: "Open", action: it.run },
          { label: "Open in New Window", icon: "org.xfce.thunar", action: it.run },
          { separator: true },
          { label: "Open Terminal Here", icon: "org.xfce.terminal", action: function () { B.apps.terminal(); } }
        ];
        if (it.label === "Trash") list = [{ label: "Open", action: it.run }, { separator: true }, { label: "Empty Trash", icon: "user-trash", disabled: true }];
        B.menu.open(list, { x: pos.x, y: pos.y, label: it.label + " menu", returnTo: b });
      });
      b.addEventListener("pointerdown", function (e) { b.dataset.touch = e.pointerType === "mouse" ? "0" : "1"; });
      b.addEventListener("click", function (e) {
        // Keyboard activation, touch and single click mode open at once;
        // otherwise a mouse click selects and a double click opens.
        if (e.detail === 0 || b.dataset.touch === "1" || B.settings.get("desk.singleClick")) { select(b); it.run(); }
        else select(b);
      });
      b.addEventListener("dblclick", function () { if (!B.settings.get("desk.singleClick")) it.run(); });
      box.appendChild(b);
    });

    var desk = document.getElementById("main");
    desk.addEventListener("pointerdown", function (e) {
      if (e.target === desk || e.target === box) select(null);
    });
    function desktopMenu(pos) {
      B.menu.open([
        { label: "Applications", icon: "distributor-logo", submenu: appItems() },
        { separator: true },
        { label: "Open Terminal Here", icon: "org.xfce.terminal", action: function () { B.apps.terminal(); } },
        { label: "Open File Manager", icon: "org.xfce.thunar", action: function () { B.apps.thunar("~/Desktop"); } },
        { separator: true },
        { label: "Desktop Settings...", icon: "org.xfce.xfdesktop", action: function () { B.apps.settings("desktop"); } }
      ], { x: pos.x, y: pos.y, label: "Desktop menu" });
    }
    desk.addEventListener("contextmenu", function (e) {
      if (e.target !== desk && e.target !== box) return;
      e.preventDefault();
      desktopMenu(B.menuPos(e));
    });
    /* Middle click on the desktop: the xfdesktop window list. */
    desk.addEventListener("auxclick", function (e) {
      if (e.button !== 1 || (e.target !== desk && e.target !== box)) return;
      e.preventDefault();
      var wins = B.wm.windows().filter(function (w) { return !w.dialog; });
      var list = wins.length ? wins.map(function (w) {
        return { label: w.title, icon: w.iconName, action: function () { w.focus(); } };
      }) : [{ label: "No windows", disabled: true }];
      B.menu.open([{ label: "Workspace 1", disabled: true }, { separator: true }].concat(list), { x: e.clientX, y: e.clientY, label: "Window list" });
    });
    desk.addEventListener("mousedown", function (e) { if (e.button === 1) e.preventDefault(); });
    box.addEventListener("keydown", function (e) {
      if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) {
        e.preventDefault();
        var r = e.target.getBoundingClientRect();
        desktopMenu({ x: r.right, y: r.top });
      }
    });
  }

  /* Right click on a panel plugin: its name, then the Panel submenu. */
  function panelMenus() {
    function pluginName(t, isDock) {
      if (t.closest(".apps")) return "Applications Menu";
      if (t.closest(".tasklist")) return "Window Buttons";
      if (t.closest(".panel-clock")) return "Clock";
      if (t.closest(".actions")) return "Action Buttons";
      if (isDock && t.closest(".dock-btn")) return t.closest(".dock-btn").getAttribute("aria-label") === "Show Desktop" ? "Show Desktop" : t.closest(".dock-btn").getAttribute("aria-label") === "Home folder menu" ? "Directory Menu" : "Launcher";
      return null;
    }
    [["panel-top", false], ["panel-dock", true]].forEach(function (pair) {
      var el = document.getElementById(pair[0]);
      el.addEventListener("contextmenu", function (e) {
        if (e.defaultPrevented) return;
        e.preventDefault();
        var name = pluginName(e.target, pair[1]);
        var items = [];
        if (name) items.push({ label: name, disabled: true }, { separator: true });
        if (name === "Clock") items.push({ label: "Properties...", icon: "org.xfce.panel", action: function () { B.apps.settings("panel"); } }, { separator: true });
        items.push({ label: "Panel", icon: "org.xfce.panel", submenu: [
          { label: "Panel Preferences...", icon: "org.xfce.panel", action: function () { B.apps.settings("panel"); } },
          { separator: true },
          { label: "Logout", icon: "system-log-out", action: function () { B.apps.logout(); } },
          { label: "About", icon: "org.xfce.about", action: function () { B.apps.about(); } }
        ] });
        B.menu.open(items, { x: B.menuPos(e).x, y: B.menuPos(e).y, label: "Panel menu", above: pair[1] });
      });
    });
  }

  B.panel = {
    init: function () {
      buildTopPanel();
      buildDock();
      buildDesktop();
      panelMenus();
    }
  };
})(window.B);
