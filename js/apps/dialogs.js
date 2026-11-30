/*
  Bricked: a series of aggressive terminal warnings
  Copyright (C) 2026 miculpionier <https://miculpionier.ro>
  SPDX-License-Identifier: GPL-3.0-or-later

  GTK dialog building blocks, Xfce Terminal Settings, About, Set Title,
  confirmations, Log Out and the LightDM greeter.
*/

(function (B) {
  "use strict";

  var h = B.h;
  var S = B.settings;

  /* Building blocks */

  /*
    Live controls: a control built with a reader function (from live(key))
    in place of a plain value follows the setting while its dialog is open,
    whoever changes it: the shell, a menu, or another dialog.
  */
  var syncs = [];
  function live(key) {
    return function () { return S.get(key); };
  }
  function follow(el, fn) {
    syncs.push({ el: el, fn: fn });
  }
  function valueOf(current) {
    return typeof current === "function" ? current() : current;
  }
  S.onChange(function () {
    syncs = syncs.filter(function (s) { return document.body.contains(s.el); });
    syncs.forEach(function (s) { s.fn(); });
  });

  function button(label, onClick, cls) {
    return h("button", { type: "button", class: "gtk-btn " + (cls || ""), onclick: onClick }, label);
  }

  function buttons() {
    var row = h("div", { class: "dialog-buttons" });
    for (var i = 0; i < arguments.length; i++) B.add(row, arguments[i]);
    return row;
  }

  /* A GTK frame: a bold label and its contents indented below it. */
  function frame(title) {
    var body = h("div", { class: "gtk-frame-body" });
    for (var i = 1; i < arguments.length; i++) B.add(body, arguments[i]);
    return h("fieldset", { class: "gtk-frame" }, h("legend", null, title), body);
  }

  function hint(text) {
    return h("p", { class: "gtk-hint" }, text);
  }

  function radios(name, options, current, onPick) {
    var group = B.nextId(name);
    var initial = valueOf(current);
    var inputs = [];
    var rows = options.map(function (o) {
      var id = B.nextId(name);
      var input = h("input", { type: "radio", name: group, id: id, value: o.value, checked: o.value === initial });
      input.addEventListener("change", function () { if (input.checked) onPick(o.value); });
      inputs.push({ input: input, value: o.value });
      return h("div", { class: "gtk-row", title: o.hint || null }, input, h("label", { for: id }, o.label));
    });
    if (typeof current === "function" && inputs.length) {
      follow(inputs[0].input, function () {
        var v = current();
        inputs.forEach(function (r) { r.input.checked = r.value === v; });
      });
    }
    return rows;
  }

  function check(label, rowHint, checked, onToggle) {
    var id = B.nextId("chk");
    var input = h("input", { type: "checkbox", id: id, checked: !!valueOf(checked) });
    input.addEventListener("change", function () { onToggle(input.checked); });
    if (typeof checked === "function") follow(input, function () { input.checked = !!checked(); });
    return h("div", { class: "gtk-row", title: rowHint || null }, input, h("label", { for: id }, label));
  }

  function select(label, options, current, onChange) {
    var id = B.nextId("sel");
    var initial = valueOf(current);
    var sel = h("select", { id: id }, options.map(function (o) {
      return h("option", { value: String(o.value), selected: String(o.value) === String(initial) }, o.label);
    }));
    if (typeof current === "function") follow(sel, function () {
      var v = String(current());
      /* A value with no matching option leaves the selection as it was. */
      if (options.some(function (o) { return String(o.value) === v; })) sel.value = v;
    });
    sel.addEventListener("change", function () {
      var picked = options.filter(function (o) { return String(o.value) === sel.value; })[0];
      onChange(picked ? picked.value : sel.value);
    });
    return h("div", { class: "gtk-row grid" }, h("label", { for: id }, label), sel);
  }

  function range(label, min, max, step, value, unit, onChange) {
    var id = B.nextId("rng");
    var initial = valueOf(value);
    var out = h("output", { for: id, class: "gtk-value" }, initial + unit);
    var input = h("input", { type: "range", id: id, min: String(min), max: String(max), step: String(step), value: String(initial) });
    input.addEventListener("input", function () { out.textContent = input.value + unit; });
    if (typeof value === "function") follow(input, function () { var v = value(); input.value = String(v); out.textContent = v + unit; });
    input.addEventListener("change", function () { onChange(Number(input.value)); });
    return h("div", { class: "gtk-row grid" }, h("label", { for: id }, label), h("span", { class: "gtk-range" }, input, out));
  }

  /*
    A settings dialog with a GTK notebook. All pages share one grid cell, so
    the dialog keeps the size of its largest page when you switch tabs.
  */
  var open = {};
  function tabbed(key, opts) {
    if (open[key] && document.body.contains(open[key].el)) {
      if (opts.page && open[key].showPage) open[key].showPage(opts.page);
      open[key].focus();
      return open[key];
    }
    var tabs = opts.tabs;
    var tablist = h("div", { class: "gtk-tabs", role: "tablist", "aria-label": opts.title + " sections" });
    var pages = h("div", { class: "gtk-pages" });
    var els = [];
    tabs.forEach(function (t, i) {
      var tid = B.nextId("tab");
      var page = h("div", { class: "gtk-page" + (i === 0 ? "" : " inactive"), role: "tabpanel", id: tid + "-p", "aria-labelledby": tid, tabindex: "0" }, t.build());
      var tab = h("button", { type: "button", role: "tab", id: tid, class: "gtk-tab", "aria-controls": tid + "-p", "aria-selected": String(i === 0), tabindex: i === 0 ? "0" : "-1" }, t.label);
      tab.addEventListener("click", function () { pick(i); });
      tab.addEventListener("keydown", function (e) {
        if (e.key === "ArrowRight") { e.preventDefault(); pick((i + 1) % tabs.length, true); }
        else if (e.key === "ArrowLeft") { e.preventDefault(); pick((i - 1 + tabs.length) % tabs.length, true); }
      });
      els.push({ tab: tab, page: page });
      tablist.appendChild(tab);
      pages.appendChild(page);
    });
    var selected = 0;
    function pick(i, focus) {
      selected = i;
      els.forEach(function (t, k) {
        t.tab.setAttribute("aria-selected", String(k === i));
        t.tab.setAttribute("tabindex", k === i ? "0" : "-1");
        t.page.classList.toggle("inactive", k !== i);
      });
      if (focus) els[i].tab.focus();
    }
    var win = B.wm.create({
      title: opts.title,
      icon: opts.icon,
      app: "settings",
      helpTopic: opts.helpTopic || key,
      parent: opts.parent,
      dialog: true,
      width: opts.width || 560,
      autoHeight: true,
      content: h("div", { class: "gtk-dialog" },
        tabs.length > 1 ? tablist : null,
        pages,
        buttons(
          button("Help", function () { B.apps.windowHelp(win); }, "left"),
          button("Close", function () { win.close(); }))),
      focusTarget: function () { return tabs.length > 1 ? els[selected].tab : els[0].page; }
    });
    win.showPage = function (pageId) {
      var i = tabs.map(function (t) { return t.id; }).indexOf(pageId);
      if (i !== -1) pick(i);
    };
    if (opts.page) win.showPage(opts.page);
    open[key] = win;
    return win;
  }

  /* Xfce Terminal Settings */

  function prefs(parent, page) {
    return tabbed("terminal", {
      title: "Terminal Preferences",
      icon: "org.xfce.terminal-settings",
      helpTopic: "terminal-preferences",
      parent: parent,
      page: page,
      tabs: [
        { id: "general", label: "General", build: function () {
          return [
            frame("Scrolling",
              select("Scrollback:", [
                { value: 50, label: "50 outputs" },
                { value: 120, label: "120 outputs" },
                { value: 500, label: "500 outputs" },
                { value: 0, label: "Unlimited" }
              ], live("term.scrollback"), function (v) { S.set("term.scrollback", Number(v)); }),
              select("Scrollbar is:", [
                { value: "right", label: "On the right side" },
                { value: "left", label: "On the left side" },
                { value: "hidden", label: "Disabled" }
              ], live("term.scrollbar"), function (v) { S.set("term.scrollbar", v); })),
            frame("Closing",
              check("Confirm closing a tab or window while a level is running", null, live("term.confirmClose"), function (v) { S.set("term.confirmClose", v); })),
            frame("Startup",
              check("Open a terminal automatically at login", "When off, sign-in opens the desktop without a terminal window.", live("term.openAtLogin"), function (v) { S.set("term.openAtLogin", v); })),
            frame("Levels",
              check("Show Quit to shell below the prompt", "Typing q or pressing Ctrl+C still quits a level when it is hidden. The change applies from the next prompt.", live("term.showQuit"), function (v) { S.set("term.showQuit", v); }))
          ];
        } },
        { id: "appearance", label: "Appearance", build: function () {
          var sizeId = B.nextId("size");
          var size = h("input", { type: "number", id: sizeId, min: "9", max: "30", value: String(S.get("term.fontSize")) });
          size.addEventListener("change", function () {
            var v = Math.max(9, Math.min(30, parseInt(size.value, 10) || 15));
            size.value = String(v);
            S.set("term.fontSize", v);
          });
          follow(size, function () { if (document.activeElement !== size) size.value = String(S.get("term.fontSize")); });
          return [
            frame("Terminal font",
              h("div", { class: "gtk-row grid" }, h("label", { for: sizeId }, "Terminal text size (pixels):"), size),
              hint("JetBrains Mono, used only inside the terminal. The font of menus, panels and dialogs is set in Settings > Appearance.")),
            frame("Cursor",
              select("Cursor shape:", [
                { value: "block", label: "Block" },
                { value: "ibeam", label: "I-Beam" },
                { value: "underline", label: "Underline" }
              ], live("term.cursorShape"), function (v) { S.set("term.cursorShape", v); }),
              check("Cursor blinks", null, live("term.cursorBlink"), function (v) { S.set("term.cursorBlink", v); })),
            frame("Background",
              range("Background opacity:", 30, 100, 5, live("term.opacity"), "%", function (v) { S.set("term.opacity", v); }),
              hint("Transparency needs display compositing, in Window Manager Tweaks."))
          ];
        } },
        { id: "colors", label: "Colors", build: function () {
          return frame("Presets",
            select("Color scheme:", Object.keys(B.SCHEMES).map(function (k) { return { value: k, label: B.SCHEMES[k].label }; }),
              live("term.scheme"), function (v) { S.set("term.scheme", v); }),
            hint("Tango follows the light or dark style. The other presets keep their own colors in both styles."));
        } },
        { id: "clipboard", label: "Clipboard", build: function () {
          return frame("Anti-clipboard rules",
            hint("Off by default, because blocking paste makes the game harder for people who rely on assistive technology."),
            check("Block paste into confirm prompts", "Confirmation sentences must be typed by hand.", function () { return S.get("clip").pasteConfirm; }, function (v) { S.setClip("pasteConfirm", v); }),
            check("Block paste into every prompt", "The shell and option prompts refuse paste too.", function () { return S.get("clip").pasteAll; }, function (v) { S.setClip("pasteAll", v); }),
            check("Block copying warning text", "Warnings and sentences to type cannot be selected or copied.", function () { return S.get("clip").copyWarnings; }, function (v) { S.setClip("copyWarnings", v); }),
            check("Block drag and drop", "Text dropped onto the terminal is refused.", function () { return S.get("clip").drop; }, function (v) { S.setClip("drop", v); }));
        } },
        { id: "game", label: "Game", build: function () {
          var modes = S.TIMER_MODES;
          return [
            frame("Timer on typing stages",
              radios("timer", Object.keys(modes).map(function (k) { return { value: k, label: modes[k].label, hint: modes[k].hint }; }), live("timer"), function (v) { S.set("timer", v); })),
            frame("Gameplay hints",
              check("Color safe and dangerous choices", "Green and red labels can reveal which answer is right.", live("game.choiceColors"), function (v) { S.set("game.choiceColors", v); }),
              check("Show the level mechanic and timer", "Displayed before you begin each level.", live("game.showMechanic"), function (v) { S.set("game.showMechanic", v); })),
            frame("Confirmation wording",
              check("Accept small wording variations", "You still type the full sentence. Optional words such as ‘that’, common contractions, and punctuation differences are accepted.", live("game.acceptPhraseVariants"), function (v) { S.set("game.acceptPhraseVariants", v); })),
            frame("Saved data",
              radios("storage", [
                { value: "session", label: "Keep for this tab only", hint: "Uses sessionStorage. Everything is forgotten when the tab closes." },
                { value: "local", label: "Remember on this device", hint: "Uses localStorage. Settings, cleared levels and command history stay in this browser." }
              ], B.store.mode(), function (v) { B.store.setMode(v); B.announce(v === "local" ? "Saved data is now remembered on this device." : "Saved data is now kept for this tab only."); }),
              h("div", { class: "gtk-row" },
                button("Forget cleared levels", function () { B.apps.confirm({ title: "Forget cleared levels?", text: "Your level progress will be erased. This cannot be undone.", ok: "Forget Levels", onOk: function () { S.resetProgress(); B.announce("Cleared levels forgotten."); } }); }),
                button("Clear command history", function () { B.apps.confirm({ title: "Clear command history?", text: "All saved terminal commands will be erased. This cannot be undone.", ok: "Clear History", onOk: function () { S.clearHistory(); B.announce("Command history cleared."); } }); })))
          ];
        } }
      ]
    });
  }

  function about(parent) {
    var link = function (t, u) { return h("a", { href: u, target: "_blank", rel: "noopener noreferrer" }, t); };
    var win = B.wm.create({
      title: "About Bricked",
      icon: "org.xfce.about",
      app: "about",
      singletonKey: "about-bricked",
      helpTopic: "about",
      parent: parent,
      dialog: true,
      width: 480,
      autoHeight: true,
      resizable: false,
      content: h("div", { class: "gtk-dialog about" },
        B.icon(48, "org.xfce.terminal"),
        h("h2", null, "Bricked " + B.VERSION),
        h("p", null, "A series of aggressive terminal warnings."),
        h("p", null, "Copyright (C) 2026 miculpionier, ", link("miculpionier.ro", "https://miculpionier.ro")),
        h("p", null, "Free software under the ", link("GNU General Public License, version 3 or later", "https://gnu.org/licenses/gpl.html"), "."),
        h("table", { class: "credits" },
          h("caption", null, "Credits"),
          h("thead", null, h("tr", null, h("th", { scope: "col" }, "Part"), h("th", { scope: "col" }, "Source"), h("th", { scope: "col" }, "License"))),
          h("tbody", null, [
            ["Icons", "elementary-xfce, Shimmer Project", "GPL-3.0"],
            ["Cursors", "Adwaita, GNOME Project", "LGPL-3.0 or CC BY-SA 3.0"],
            ["Wallpapers", "Xfce artists, xfdesktop and the Xfce wallpaper contests", "CC BY-SA 4.0"],
            ["Window colors", "Greybird, Shimmer Project", "GPL-2.0+ or CC BY-SA 3.0"],
            ["Font", "JetBrains Mono, JetBrains", "SIL OFL 1.1"]
          ].map(function (r) { return h("tr", null, h("th", { scope: "row" }, r[0]), h("td", null, r[1]), h("td", null, r[2])); }))),
        buttons(button("Help", function () { B.apps.windowHelp(win); }, "left"), button("License", function () { B.apps.mousepad("LICENSE", win); }), button("Close", function () { win.close(); })))
    });
    return win;
  }

  function aboutSystem(parent) {
    var win;
    var detailsWin = null;
    var facts = [
      ["Distribution", "Debian GNU/Linux 13 (trixie)"],
      ["Edition", "Bricked Game System"],
      ["System type", "64-bit"],
      ["Desktop", "Xfce 4.20"],
      ["Window manager", "Xfwm4"],
      ["Kernel", "Linux 6.12"],
      ["Device name", "localhost"]
    ];

    function factList(items) {
      return h("dl", { class: "system-facts" }, items.map(function (fact) {
        return [h("dt", null, fact[0]), h("dd", null, fact[1])];
      }));
    }

    function brickThisSystem() {
      if (detailsWin && document.body.contains(detailsWin.el)) detailsWin.close();
      win.close();
      B.apps.brickSystem();
    }

    function showDetails() {
      var uaData = navigator.userAgentData;
      var brands = uaData && uaData.brands ? uaData.brands.filter(function (item) {
        return item.brand !== "Not_A Brand";
      }).map(function (item) { return item.brand + " " + item.version; }) : [];
      var browser = brands.join(", ") || navigator.userAgent || "Not reported";
      var platform = (uaData && uaData.platform) || navigator.platform || "Not reported";
      var timezone = "Not reported";
      try { timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || timezone; } catch (e) { /* unavailable */ }
      var clientFacts = [
        ["Browser", browser],
        ["Platform", platform],
        ["Screen", window.screen.width + " × " + window.screen.height + " CSS px"],
        ["Window", window.innerWidth + " × " + window.innerHeight + " CSS px"],
        ["Display scale", window.devicePixelRatio + "×"],
        ["Logical processor cores", navigator.hardwareConcurrency || "Not reported"],
        ["Language", navigator.language || "Not reported"],
        ["Time zone", timezone]
      ];
      detailsWin = B.wm.create({
        title: "System and Server Information",
        icon: "debian-logo",
        app: "about-system",
        singletonKey: "about-system-details",
        parent: win,
        dialog: true,
        width: 620,
        autoHeight: true,
        resizable: true,
        content: h("div", { class: "gtk-dialog system-about-details" },
          h("h2", null, "Server"),
          factList([
            ["Host name", "bricked-system.local"],
            ["Address", "127.0.0.1 (localhost)"],
            ["Operating system", "Debian GNU/Linux 13 (trixie)"],
            ["Server software", "Bricked Session Host 13.0"],
            ["Purpose", "Runs the Bricked game only"],
            ["Network access", "Local session"]
          ]),
          h("h2", null, "Computer accessing this system"),
          factList(clientFacts),
          h("p", { class: "system-about-subtitle" }, "Computer details are reported by this browser and shown only in this window."),
          buttons(
            button("Brick this system", brickThisSystem, "left"),
            button("Close", function () { detailsWin.close(); })))
      });
    }
    win = B.wm.create({
      title: "About System",
      icon: "debian-logo",
      app: "about-system",
      singletonKey: "about-system",
      parent: parent,
      dialog: true,
      width: 500,
      autoHeight: true,
      resizable: false,
      content: h("div", { class: "gtk-dialog system-about" },
        h("div", { class: "system-about-header" },
          B.icon(48, "debian-logo"),
          h("div", null,
            h("h2", null, "Debian GNU/Linux 13"),
            h("p", { class: "system-about-subtitle" }, "Bricked Game System"))),
        h("p", { class: "system-about-intro" }, "A modified Debian 13 Linux distribution, designed to boot directly into Bricked and run only this game."),
        factList(facts),
        buttons(
          button("More Information", showDetails, "left"),
          button("Close", function () { win.close(); })))
    });
    return win;
  }

  function askText(opts) {
    var id = B.nextId("ask");
    var input = h("input", { type: "text", id: id, value: opts.value || "" });
    var error = opts.error ? h("p", { class: "gtk-error", id: id + "-err", role: "alert" }, opts.error) : null;
    if (error) {
      input.setAttribute("aria-invalid", "true");
      input.setAttribute("aria-describedby", error.id);
    }
    var win;
    var actions = opts.helpTopic
      ? buttons(button("Help", function () { B.apps.windowHelp(win); }, "left"), button("Cancel", function () { win.close(); }), button("OK", ok, "default"))
      : buttons(button("Cancel", function () { win.close(); }), button("OK", ok, "default"));
    function ok() { win.close(); opts.onOk(input.value.trim()); }
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); ok(); } });
    win = B.wm.create({
      title: opts.title,
      app: opts.app || null,
      helpTopic: opts.helpTopic || null,
      parent: opts.parent,
      dialog: true,
      width: 420,
      autoHeight: true,
      resizable: false,
      content: h("div", { class: "gtk-dialog" },
        h("div", { class: "gtk-row grid" }, h("label", { for: id }, opts.label), input),
        error,
        actions),
      focusTarget: function () { return input; }
    });
    input.select();
    return win;
  }

  function confirm(opts) {
    var win;
    var ok = button(opts.ok || "OK", function () { win.close(); opts.onOk(); }, "default destructive");
    win = B.wm.create({
      title: opts.title,
      parent: opts.parent,
      dialog: true,
      width: 400,
      autoHeight: true,
      resizable: false,
      content: h("div", { class: "gtk-dialog message" },
        h("p", null, opts.text),
        buttons(button("Cancel", function () { win.close(); }), ok)),
      focusTarget: function () { return ok; }
    });
    return win;
  }

  /* Log out, then the LightDM GTK greeter */

  function logout() {
    var win;
    var out = button("Log Out", function () { win.close(); session.end(); });
    win = B.wm.create({
      title: "Log out " + B.user(),
      dialog: true,
      centerOnDesktop: true,
      app: "session",
      singletonKey: "logout",
      helpTopic: "logout",
      width: 400,
      autoHeight: true,
      resizable: false,
      content: h("div", { class: "gtk-dialog message" },
        h("p", { class: "message-title" }, "Log out " + B.user()),
        h("p", null, "Open windows will close. Settings, cleared levels and history stay saved in this browser."),
        buttons(button("Help", function () { B.apps.windowHelp(win); }, "left"), button("Cancel", function () { win.close(); }), out)),
      focusTarget: function () { return out; }
    });
    return win;
  }

  var session = {
    end: function () {
      B.menu.close(false);
      B.wm.closeAll();
      document.body.classList.add("logged-out");
      var clock = h("span", { class: "greeter-clock" });
      function tick() {
        var d = new Date();
        clock.textContent = d.toLocaleDateString([], { weekday: "short", day: "numeric", month: "short" }) + ", " +
          d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: !S.get("panel.clock24") });
      }
      tick();
      var timer = window.setInterval(tick, 15000);
      var nameId = B.nextId("greeter-user");
      var name = h("input", { type: "text", id: nameId, class: "greeter-input", value: B.user(), autocomplete: "username", autocapitalize: "none", spellcheck: "false", maxlength: "32" });
      var note = h("p", { class: "greeter-note", id: nameId + "-note", "aria-live": "polite" });
      name.setAttribute("aria-describedby", note.id);
      var login = h("button", { type: "button", class: "gtk-btn default greeter-login" }, "Log In");
      var cancel = button("Cancel", function () { name.value = B.user(); logIn(); });
      cancel.title = "Sign in using the saved username.";
      var greeter = h("div", { class: "greeter", role: "dialog", "aria-label": "Login, localhost" },
        h("div", { class: "greeter-bar" }, h("span", null, "localhost"), clock),
        h("div", { class: "greeter-box" },
          h("div", { class: "greeter-body" },
            h("div", { class: "greeter-avatar", "aria-hidden": "true" }),
            h("div", { class: "greeter-user" },
              h("label", { for: nameId, class: "sr-only" }, "Username"),
              name,
              note)),
          h("div", { class: "greeter-actions" },
            cancel, login),
          h("p", { class: "greeter-cancel-hint" }, "Cancel signs in with the saved username.")));
      function logIn() {
        var v = name.value.trim().toLowerCase();
        if (v && (v === "root" || !/^[a-z_][a-z0-9_-]{0,31}$/.test(v))) {
          note.classList.add("error");
          note.textContent = v === "root" ? "Login as root is disabled on this machine." : "Start with a letter, then use lowercase letters, digits, hyphens and underscores.";
          name.setAttribute("aria-invalid", "true");
          name.focus();
          B.announce(note.textContent);
          return;
        }
        S.set("session.user", v || "user");
        window.clearInterval(timer);
        greeter.remove();
        document.body.classList.remove("logged-out");
        if (S.get("term.openAtLogin")) {
          var term = B.apps.terminal({ maximized: true, motd: true });
          var input = term.activeInput();
          if (input) input.focus({ preventScroll: true });
        } else {
          var desktop = document.getElementById("main");
          if (desktop) desktop.focus({ preventScroll: true });
        }
      }
      login.addEventListener("click", logIn);
      name.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); logIn(); } });
      document.body.appendChild(greeter);
      name.focus({ preventScroll: true });
      name.select();
    }
  };

  B.ui = { live: live, follow: follow, button: button, buttons: buttons, frame: frame, hint: hint, radios: radios, check: check, select: select, range: range, tabbed: tabbed };
  B.apps = B.apps || {};
  B.apps.prefs = prefs;
  B.apps.about = about;
  B.apps.aboutSystem = aboutSystem;
  B.apps.askText = askText;
  B.apps.confirm = confirm;
  B.apps.logout = logout;
  B.session = session;
})(window.B);
