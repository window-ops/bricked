/*
  Bricked: a series of aggressive terminal warnings
  Copyright (C) 2026 miculpionier <https://miculpionier.ro>
  SPDX-License-Identifier: GPL-3.0-or-later

  The Xfce settings dialogs: Settings Manager, Appearance, Window Manager,
  Window Manager Tweaks, Desktop, Panel and Keyboard.
*/

(function (B) {
  "use strict";

  var h = B.h;
  var S = B.settings;
  var U = B.ui;

  var ITEMS = [
    { key: "appearance", group: "Personal", label: "Appearance", icon: "org.xfce.settings.appearance", hint: "Style, interface font and scaling" },
    { key: "account", group: "Personal", label: "User Account", icon: "user-home", hint: "Login name and terminal prompt" },
    { key: "desktop", group: "Personal", label: "Desktop", icon: "org.xfce.xfdesktop", hint: "Wallpaper and desktop icons" },
    { key: "panel", group: "Personal", label: "Panel", icon: "org.xfce.panel", hint: "Dock hiding and clock" },
    { key: "wm", group: "Personal", label: "Window Manager", icon: "org.xfce.xfwm4", hint: "Title bars, buttons, focus, snapping" },
    { key: "tweaks", group: "Personal", label: "Window Manager Tweaks", icon: "org.xfce.xfwm4-tweaks", hint: "Compositor and effects" },
    { key: "keyboard", group: "Hardware", label: "Keyboard", icon: "org.xfce.settings.keyboard", hint: "Application shortcuts" },
    { key: "terminal", group: "Other", label: "Xfce Terminal Settings", icon: "org.xfce.terminal-settings", hint: "Terminal, clipboard rules and timer" }
  ];

  /* Settings Manager, with the search field that filters the icons */
  var managerWin = null;
  function manager() {
    if (managerWin && document.body.contains(managerWin.el)) { managerWin.focus(); return managerWin; }
    var search = h("input", { type: "text", class: "sm-search", "aria-label": "Search settings", placeholder: "Search" });
    var groups = h("div", { class: "sm-groups" });
    function render() {
      var q = search.value.trim().toLowerCase();
      groups.textContent = "";
      ["Personal", "Hardware", "Other"].forEach(function (g) {
        var items = ITEMS.filter(function (it) { return it.group === g && (!q || (it.label + " " + it.hint).toLowerCase().indexOf(q) !== -1); });
        if (!items.length) return;
        groups.appendChild(h("section", { class: "sm-group", "aria-label": g },
          h("h2", { class: "sm-title" }, g),
          h("div", { class: "sm-items" }, items.map(function (it) {
            var b = h("button", { type: "button", class: "sm-item", title: it.hint }, B.icon(48, it.icon), h("span", null, it.label));
            b.addEventListener("click", function () { open(it.key); });
            return b;
          }))));
      });
      if (!groups.children.length) groups.appendChild(h("p", { class: "empty-note" }, "No settings match your search."));
    }
    search.addEventListener("input", render);
    render();
    managerWin = B.wm.create({
      title: "Settings",
      icon: "org.xfce.settings.manager",
      app: "settings",
      helpTopic: "manager",
      width: 640,
      height: 440,
      minWidth: 520,
      minHeight: 340,
      content: h("div", { class: "settings-manager" }, h("div", { class: "sm-bar" }, search), groups,
        U.buttons(U.button("Help", function () { B.apps.windowHelp(managerWin); }, "left"), U.button("All Settings", function () { search.value = ""; render(); }), U.button("Close", function () { managerWin.close(); }))),
      focusTarget: function () { return search; }
    });
    return managerWin;
  }

  function appearance() {
    return U.tabbed("appearance", {
      title: "Appearance",
      icon: "org.xfce.settings.appearance",
      tabs: [
        { label: "Style", build: function () {
          return [
            U.frame("Style",
              U.radios("style", [
              { value: "system", label: "Follow the system", hint: "Greybird or Greybird-dark, from the device's light or dark setting" },
              { value: "light", label: "Greybird" },
              { value: "dark", label: "Greybird-dark" },
              { value: "contrast", label: "High Contrast", hint: "Black, white and yellow, with thicker outlines" }
              ], U.live("ui.theme"), function (v) { S.set("ui.theme", v); })),
            U.frame("Cursor theme",
              U.select("Cursor theme:", [
                { value: "adwaita", label: "Adwaita" },
                { value: "system", label: "System default" }
              ], U.live("ui.cursorTheme"), function (v) { S.set("ui.cursorTheme", v); }))
          ];
        } },
        { label: "Fonts", build: function () {
          return U.frame("Interface font",
            U.range("Interface text size:", 11, 20, 1, U.live("ui.fontSize"), " px", function (v) { S.set("ui.fontSize", v); }),
            U.hint("Menus, panels, dialogs and file names. The terminal text size is in Xfce Terminal Settings."));
        } },
        { label: "Settings", build: function () {
          return U.frame("Window scaling",
            U.select("Scale the interface by:", [
              { value: 1, label: "100%" },
              { value: 1.25, label: "125%" },
              { value: 1.5, label: "150%" },
              { value: 2, label: "200%" }
            ], U.live("ui.scale"), function (v) { S.set("ui.scale", Number(v)); }));
        } }
      ]
    });
  }

  /*
    The button layout editor, like the Style tab of Xfce's Window Manager
    settings: drag the buttons between the left side, the right side and the
    hidden area. With the keyboard, focus a button and use the arrow keys:
    Left and Right move it, Up and Down move it between shown and hidden.
  */
  function layoutEditor() {
    var NAMES = { O: "Window menu", S: "Shade", H: "Minimize", M: "Maximize", C: "Close" };
    var wrap = h("div", { class: "layout-editor" });
    var dragging = null;

    function state() {
      var parts = S.get("buttonLayout").split("|");
      var left = parts[0].split("").filter(Boolean);
      var right = (parts[1] || "").split("").filter(Boolean);
      var hidden = "OSHMC".split("").filter(function (c) { return left.indexOf(c) === -1 && right.indexOf(c) === -1; });
      return { left: left, right: right, hidden: hidden };
    }

    function save(st, focusCode) {
      S.set("buttonLayout", st.left.join("") + "|" + st.right.join(""));
      render(focusCode);
    }

    function remove(st, code) {
      ["left", "right", "hidden"].forEach(function (k) { st[k] = st[k].filter(function (c) { return c !== code; }); });
    }

    function where(st, code) {
      var zone = st.left.indexOf(code) !== -1 ? "left" : st.right.indexOf(code) !== -1 ? "right" : "hidden";
      return { zone: zone, index: st[zone].indexOf(code) };
    }

    function describe(st, code) {
      var w = where(st, code);
      if (w.zone === "hidden") return NAMES[code] + ", hidden";
      return NAMES[code] + ", " + (w.zone === "left" ? "left" : "right") + " of the title, position " + (w.index + 1) + " of " + st[w.zone].length;
    }

    function chip(code, st) {
      var b = h("button", { type: "button", class: "layout-chip", draggable: "true", "data-code": code, "aria-label": describe(st, code) },
        h("span", { class: "wbtn-glyph wbtn-" + B.wm.BUTTONS[code].cls, "aria-hidden": "true" }));
      b.addEventListener("dragstart", function (e) {
        dragging = code;
        e.dataTransfer.effectAllowed = "move";
        e.dataTransfer.setData("text/plain", code);
        b.classList.add("dragging");
      });
      b.addEventListener("dragend", function () { dragging = null; b.classList.remove("dragging"); });
      b.addEventListener("keydown", function (e) {
        var s = state();
        var w = where(s, code);
        var seq = s.left.concat(["|"], s.right);
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          if (w.zone === "hidden") return;
          var pos = seq.indexOf(code);
          var to = pos + (e.key === "ArrowLeft" ? -1 : 1);
          if (to < 0 || to >= seq.length) return;
          seq.splice(pos, 1);
          seq.splice(to, 0, code);
          var bar = seq.indexOf("|");
          s.left = seq.slice(0, bar);
          s.right = seq.slice(bar + 1);
          save(s, code);
        } else if (e.key === "ArrowDown" && w.zone !== "hidden") {
          e.preventDefault();
          remove(s, code);
          s.hidden.push(code);
          save(s, code);
        } else if (e.key === "ArrowUp" && w.zone === "hidden") {
          e.preventDefault();
          remove(s, code);
          s.right.push(code);
          save(s, code);
        } else {
          return;
        }
        B.announce(describe(state(), code));
      });
      return b;
    }

    function zone(name, codes, st, label) {
      var z = h("div", { class: "layout-zone " + name, "data-zone": name, role: "group", "aria-label": label }, codes.map(function (c) { return chip(c, st); }));
      z.addEventListener("dragover", function (e) { if (dragging) { e.preventDefault(); z.classList.add("over"); } });
      z.addEventListener("dragleave", function () { z.classList.remove("over"); });
      z.addEventListener("drop", function (e) {
        e.preventDefault();
        z.classList.remove("over");
        var code = dragging || e.dataTransfer.getData("text/plain");
        if (!code) return;
        var s = state();
        remove(s, code);
        var target = e.target.closest(".layout-chip");
        var list = s[name];
        var idx = list.length;
        if (target && target.dataset.code !== code) {
          var r = target.getBoundingClientRect();
          idx = list.indexOf(target.dataset.code) + (e.clientX > r.left + r.width / 2 ? 1 : 0);
        }
        list.splice(idx, 0, code);
        save(s, code);
      });
      return z;
    }

    function render(focusCode) {
      var st = state();
      wrap.textContent = "";
      wrap.appendChild(U.hint("Drag the buttons to place them. Keyboard: focus a button, then press Left or Right to move it, Down to hide it and Up to show it."));
      wrap.appendChild(h("div", { class: "layout-row" },
        h("span", { class: "layout-label" }, "Active"),
        h("div", { class: "layout-titlebar" },
          zone("left", st.left, st, "Buttons left of the title"),
          h("span", { class: "layout-title", "aria-hidden": "true" }, "Title"),
          zone("right", st.right, st, "Buttons right of the title"))));
      wrap.appendChild(h("div", { class: "layout-row" },
        h("span", { class: "layout-label" }, "Hidden"),
        zone("hidden", st.hidden, st, "Hidden buttons")));
      if (focusCode) {
        var again = wrap.querySelector("[data-code='" + focusCode + "']");
        if (again) again.focus();
      }
    }

    render();
    return wrap;
  }

  function wm() {
    return U.tabbed("wm", {
      title: "Window Manager",
      icon: "org.xfce.xfwm4",
      tabs: [
        { label: "Style", build: function () {
          return [
            U.frame("Title font",
              U.select("Title text size:", [10, 11, 12, 13, 14, 16].map(function (v) { return { value: v, label: v + " px" + (v === 12 ? " (Sans Bold 9)" : "") }; }),
                U.live("wm.titleSize"), function (v) { S.set("wm.titleSize", Number(v)); })),
            U.frame("Title alignment",
              U.radios("talign", [{ value: "left", label: "Left" }, { value: "center", label: "Center" }, { value: "right", label: "Right" }],
                U.live("wm.titleAlign"), function (v) { S.set("wm.titleAlign", v); })),
            U.frame("Button layout", layoutEditor()),
            U.frame("Button hover",
              U.check("Show a background highlight on hover", "Adds a backdrop behind window buttons. By default, only the icon color changes.", U.live("wm.buttonHoverHighlight"), function (v) { S.set("wm.buttonHoverHighlight", v); }))
          ];
        } },
        { label: "Focus", build: function () {
          return [
            U.frame("Focus model",
              U.radios("focus", [
                { value: "click", label: "Click to focus" },
                { value: "mouse", label: "Focus follows mouse" }
              ], function () { return S.get("wm.focusFollowsMouse") ? "mouse" : "click"; }, function (v) { S.set("wm.focusFollowsMouse", v === "mouse"); })),
            U.frame("Automatically raise windows when they receive focus",
              U.check("Raise a window when the pointer gives it focus", "Applies to Focus follows mouse. A click always raises.", U.live("wm.raiseOnFocus"), function (v) { S.set("wm.raiseOnFocus", v); }))
          ];
        } },
        { label: "Advanced", build: function () {
          return [
            U.frame("Windows snapping",
              U.check("To screen borders and other windows", null, U.live("wm.snap"), function (v) { S.set("wm.snap", v); })),
            U.frame("Tiling",
              U.check("Tile windows by dragging them to a screen edge", "Left and right edges tile half the screen, the top edge maximizes.", U.live("wm.tile"), function (v) { S.set("wm.tile", v); })),
            U.frame("Title bar",
              U.select("Double click action:", [
                { value: "maximize", label: "Maximize window" },
                { value: "shade", label: "Shade window" },
                { value: "minimize", label: "Hide window" },
                { value: "none", label: "Nothing" }
              ], U.live("wm.dblclick"), function (v) { S.set("wm.dblclick", v); }))
          ];
        } }
      ]
    });
  }

  function tweaks() {
    return U.tabbed("tweaks", {
      title: "Window Manager Tweaks",
      icon: "org.xfce.xfwm4-tweaks",
      width: 640,
      tabs: [
        { label: "Compositor", build: function () {
          var body = h("div", { class: "comp-options" });
          function sync() { body.classList.toggle("disabled", !S.get("comp.enabled")); body.querySelectorAll("input").forEach(function (i) { i.disabled = !S.get("comp.enabled"); }); }
          B.add(body, [
            U.check("Display shadows under popup windows", null, U.live("comp.popupShadows"), function (v) { S.set("comp.popupShadows", v); }),
            U.check("Display shadows under dock windows", null, U.live("comp.dockShadows"), function (v) { S.set("comp.dockShadows", v); }),
            U.check("Display shadows under regular windows", null, U.live("comp.shadows"), function (v) { S.set("comp.shadows", v); }),
            U.range("Opacity of inactive windows:", 50, 100, 5, U.live("comp.inactiveOpacity"), "%", function (v) { S.set("comp.inactiveOpacity", v); }),
            U.range("Opacity of windows during move:", 50, 100, 5, U.live("comp.moveOpacity"), "%", function (v) { S.set("comp.moveOpacity", v); }),
            U.range("Opacity of windows during resize:", 50, 100, 5, U.live("comp.resizeOpacity"), "%", function (v) { S.set("comp.resizeOpacity", v); }),
            U.range("Opacity of popup windows:", 50, 100, 5, U.live("comp.popupOpacity"), "%", function (v) { S.set("comp.popupOpacity", v); })
          ]);
          sync();
          U.follow(body, sync);
          return [
            U.frame("Compositor",
              U.check("Enable display compositing", "Off: no shadows, no transparency.", U.live("comp.enabled"), function (v) { S.set("comp.enabled", v); sync(); }),
              body),
            U.frame("Effects",
              U.check("Enable animations and effects", "Shaking warnings and the sliding dock. The system reduced-motion setting disables these unless the override below is enabled. The terminal cursor has its own setting in terminal preferences.", U.live("comp.effects"), function (v) { S.set("comp.effects", v); }),
              U.check("Ignore the system reduced-motion setting", "Use animations and effects even when the device asks to reduce motion.", U.live("comp.ignoreReducedMotion"), function (v) { S.set("comp.ignoreReducedMotion", v); }))
          ];
        } }
      ]
    });
  }

  function desktop() {
    return U.tabbed("desktop", {
      title: "Desktop",
      icon: "org.xfce.xfdesktop",
      width: 600,
      tabs: [
        { label: "Background", build: function () {
          /* One radio group across two frames, so the arrow keys move
             through every wallpaper in order. */
          var groups = {
            xfce: h("div", { class: "wall-grid", role: "presentation" }),
            contest: h("div", { class: "wall-grid", role: "presentation" })
          };
          var radios = h("div", { role: "radiogroup", "aria-label": "Wallpaper" });
          function pick(w) {
            S.set("desk.wallpaper", w.id);
            render();
            radios.querySelector("[aria-checked=true]").focus();
          }
          function render() {
            groups.xfce.textContent = "";
            groups.contest.textContent = "";
            B.WALLPAPERS.forEach(function (w) {
              var on = S.get("desk.wallpaper") === w.id;
              var b = h("button", { type: "button", class: "wall" + (on ? " selected" : ""), role: "radio", "aria-checked": String(on), tabindex: on ? "0" : "-1", title: w.label },
                h("img", { src: "backgrounds/" + w.id + ".svg", alt: "", draggable: "false", loading: "lazy" }),
                h("span", null, w.label));
              b.addEventListener("click", function () { pick(w); });
              b.addEventListener("keydown", function (e) {
                var i = B.WALLPAPERS.indexOf(w);
                var d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
                if (!d) return;
                e.preventDefault();
                pick(B.WALLPAPERS[(i + d + B.WALLPAPERS.length) % B.WALLPAPERS.length]);
              });
              groups[w.group].appendChild(b);
            });
          }
          render();
          var contestHint = U.hint("Entries to the Xfce 4.18 and 4.20 wallpaper contests that were not shipped, CC BY-SA 4.0. Credits are in backgrounds/CREDITS.md.");
          contestHint.classList.add("wall-contest-hint");
          radios.append(
            U.frame("Xfce releases", groups.xfce, U.hint("The wallpapers xfdesktop ships, CC BY-SA 4.0.")),
            U.frame("Contest entries", groups.contest, contestHint));
          return h("div", { class: "wall-picker" }, radios);
        } },
        { label: "Icons", build: function () {
          return U.frame("Icons",
            U.select("Icon size:", [{ value: 32, label: "32 px" }, { value: 48, label: "48 px" }, { value: 64, label: "64 px" }], U.live("desk.iconSize"), function (v) { S.set("desk.iconSize", Number(v)); }),
            U.check("Single click to activate items", null, U.live("desk.singleClick"), function (v) { S.set("desk.singleClick", v); }));
        } }
      ]
    });
  }

  function panel() {
    return U.tabbed("panel", {
      title: "Panel",
      icon: "org.xfce.panel",
      tabs: [
        { label: "Display", build: function () {
          return [
            U.frame("Panel 2 (dock)",
              U.select("Automatically hide the panel:", [
                { value: "never", label: "Never" },
                { value: "intelligent", label: "Intelligently" },
                { value: "always", label: "Always" }
              ], U.live("panel.dockHide"), function (v) { S.set("panel.dockHide", v); })),
            U.frame("Clock",
              U.check("24-hour clock", null, U.live("panel.clock24"), function (v) { S.set("panel.clock24", v); }),
              U.check("Show the date", null, U.live("panel.showDate"), function (v) { S.set("panel.showDate", v); }))
          ];
        } }
      ]
    });
  }

  function keyboard() {
    var ACTIONS = [
      { key: "keys.terminal", label: "Open a terminal", command: "xfce4-terminal" },
      { key: "keys.desktop", label: "Show the desktop", command: "xfdesktop --windowlist" }
    ];
    return U.tabbed("keyboard", {
      title: "Keyboard",
      icon: "org.xfce.settings.keyboard",
      width: 600,
      tabs: [
        { label: "Application Shortcuts", build: function () {
          var tbody = h("tbody");
          function render() {
            tbody.textContent = "";
            ACTIONS.forEach(function (a) {
              var cap = h("button", { type: "button", class: "gtk-btn shortcut-capture" }, S.get(a.key));
              cap.setAttribute("aria-label", a.label + ", shortcut " + S.get(a.key) + ". Press to change.");
              cap.addEventListener("click", function () {
                if (cap.classList.contains("listening")) return;
                cap.classList.add("listening");
                cap.textContent = "Press the new shortcut, or Escape to cancel";
                /* Listening ends with the next key, a pointer press elsewhere,
                   focus leaving the button, or the dialog closing. */
                function stop() {
                  document.removeEventListener("keydown", onKey, true);
                  document.removeEventListener("pointerdown", onPointer, true);
                  cap.removeEventListener("blur", onBlur);
                  cap.classList.remove("listening");
                }
                function onPointer(e) {
                  if (cap.contains(e.target)) return;
                  stop();
                  if (document.body.contains(cap)) render();
                }
                function onBlur() {
                  stop();
                  if (document.body.contains(cap)) render();
                }
                function onKey(e) {
                  if (!document.body.contains(cap)) { stop(); return; }
                  if (["Control", "Alt", "Shift", "Meta"].indexOf(e.key) !== -1) return;
                  e.preventDefault();
                  e.stopPropagation();
                  stop();
                  if (e.key !== "Escape") {
                    var combo = B.comboOf(e);
                    if (combo.indexOf("+") !== -1) S.set(a.key, combo);
                    else B.announce("A shortcut needs Ctrl, Alt or Super.");
                  }
                  render();
                  tbody.querySelectorAll(".shortcut-capture")[ACTIONS.indexOf(a)].focus();
                }
                document.addEventListener("keydown", onKey, true);
                document.addEventListener("pointerdown", onPointer, true);
                cap.addEventListener("blur", onBlur);
              });
              tbody.appendChild(h("tr", null, h("td", null, h("code", null, a.command)), h("td", null, a.label), h("td", null, cap)));
            });
          }
          render();
          return U.frame("Shortcuts",
            h("table", { class: "layout-table" },
              h("thead", null, h("tr", null, h("th", { scope: "col" }, "Command"), h("th", { scope: "col" }, "Action"), h("th", { scope: "col" }, "Shortcut"))),
              tbody),
            h("div", { class: "gtk-row" }, U.button("Reset to Defaults", function () { S.reset(["keys.terminal", "keys.desktop"]); render(); })),
            U.hint("Some combinations are reserved by the browser and never reach the page."));
        } }
      ]
    });
  }

  function open(key) {
    if (key === "manager") return manager();
    if (key === "account") return account();
    if (key === "appearance") return appearance();
    if (key === "wm") return wm();
    if (key === "tweaks") return tweaks();
    if (key === "desktop") return desktop();
    if (key === "panel") return panel();
    if (key === "keyboard") return keyboard();
    if (key === "terminal") return B.apps.prefs();
    return manager();
  }

  function account(value, error) {
    B.apps.askText({
      title: "User Account",
      label: "Username:",
      value: value || S.get("session.user") || B.user(),
      error: error || null,
      app: "settings",
      helpTopic: "account",
      onOk: function (name) {
        name = name.toLowerCase();
        if (!/^[a-z_][a-z0-9_-]{0,31}$/.test(name) || name === "root") {
          /* The dialog reopens with the message shown under the field; role=alert reads it out. */
          account(name, name === "root" ? "The root account is disabled." : "Use a letter or underscore first, followed by lowercase letters, digits, hyphens, or underscores.");
          return;
        }
        S.set("session.user", name);
        B.announce("Username saved. Open terminal prompts and the next login will use " + name + ".");
      }
    });
  }

  B.apps = B.apps || {};
  B.apps.settings = open;
})(window.B);
