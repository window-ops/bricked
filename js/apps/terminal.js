/*
  Bricked: a series of aggressive terminal warnings
  Copyright (C) 2026 miculpionier <https://miculpionier.ro>
  SPDX-License-Identifier: GPL-3.0-or-later

  The xfce4-terminal application: menu bar, tabs, context menu, zoom,
  fullscreen, clipboard and the anti-clipboard rules from Preferences.
*/

(function (B) {
  "use strict";

  var h = B.h;
  function TITLE() { return B.user() + "@localhost: ~/bricked"; }
  var terminals = [];
  var nextPty = 0;

  function Terminal(opts) {
    var self = this;
    opts = opts || {};
    this.tabs = [];
    this.current = null;
    this.customTitle = null;
    this.menubarEl = h("div", { class: "term-menubar" });
    this.tabbar = h("div", { class: "term-tabs", role: "tablist", "aria-label": "Tabs" });
    this.panels = h("div", { class: "term-panels" });
    this.root = h("div", { class: "xfterm" }, this.menubarEl, this.tabbar, this.panels);
    this.applyFont();

    /* Finish building the terminal before creating its visible window. This
       avoids leaving a blank frame on startup if first-run layout is delayed. */
    this.buildMenubar();
    this.setMenubar(B.settings.get("menubar"));
    this.addTab(!!opts.motd);

    this.win = B.wm.create({
      title: "Terminal - " + TITLE(),
      icon: "org.xfce.terminal",
      app: "terminal",
      helpTopic: "terminal",
      width: 860,
      height: 560,
      minWidth: 360,
      minHeight: 220,
      sizeIncrement: function () { return self.cellSize(); },
      maximized: !!opts.maximized,
      content: this.root,
      focusTarget: function () { return self.activeInput() || (self.current && self.current.panel); },
      onClose: function () {
        var running = self.tabs.filter(function (t) { return t.shell.inLevel; }).length;
        if (running && B.settings.get("term.confirmClose")) {
          B.apps.confirm({
            title: "Close Window",
            text: running === 1 ? "A level is running in this window. Close it anyway?" : running + " tabs are running a level. Close the window anyway?",
            parent: self.win,
            ok: "Close Window",
            onOk: function () { self.forceClose(); }
          });
          return false;
        }
        return true;
      },
      /* Every close path, including Log Out, stops the timers. */
      onDestroy: function () { self.cleanup(); }
    });

    this.tabs.forEach(function (tab) { tab.shell.host.parentWindow = self.win; });
    terminals.push(this);
    var input = this.activeInput();
    if (input && !opts.motd && window.matchMedia("(pointer: fine)").matches) input.focus({ preventScroll: true });
  }

  var T = Terminal.prototype;

  T.cleanup = function () {
    this.tabs.forEach(function (t) { t.shell.stopTimer(); });
    var i = terminals.indexOf(this);
    if (i !== -1) terminals.splice(i, 1);
    if (!terminals.length) nextPty = 0;
  };

  T.forceClose = function () {
    this.win.close(true);
  };

  /* One character cell of the current tab, in CSS pixels. The window
     manager resizes the terminal in steps of this size. */
  T.cellSize = function () {
    var panel = this.current && this.current.panel;
    if (!panel) return null;
    var probe = h("span", { "aria-hidden": "true", style: "position:absolute;visibility:hidden;white-space:pre" }, "0000000000");
    panel.appendChild(probe);
    var w = probe.offsetWidth / 10;
    probe.remove();
    var lh = parseFloat(getComputedStyle(panel).lineHeight);
    return w > 0 && lh > 0 ? { w: w, h: lh } : null;
  };

  T.applyFont = function () {
    this.root.style.setProperty("--term-font", B.settings.get("term.fontSize") + "px");
  };

  T.activeInput = function () {
    var a = this.current && this.current.shell.active;
    return a ? a.input() : null;
  };

  /* Tabs */

  T.addTab = function (motd) {
    var self = this;
    var tab = { id: B.nextId("tab"), pty: nextPty++ };
    tab.screen = h("div", { class: "screen" });
    tab.panel = h("div", { class: "vte", id: tab.id + "-panel", role: "tabpanel", "aria-labelledby": tab.id }, tab.screen);
    tab.btn = h("button", { type: "button", class: "term-tab", role: "tab", id: tab.id, "aria-controls": tab.panel.id, "aria-selected": "false", "aria-keyshortcuts": "Delete", tabindex: "-1" }, TITLE());
    // The close icon is a mouse shortcut; keyboard users press Delete on the tab or use File > Close Tab.
    tab.close = h("span", { class: "term-tab-close", "aria-hidden": "true", title: "Close tab" }, B.icon(16, "window-close"));
    tab.wrap = h("div", { class: "term-tab-wrap", role: "presentation" }, tab.btn, tab.close);
    tab.btn.addEventListener("click", function () { self.select(tab); });
    tab.btn.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight") { e.preventDefault(); self.selectRel(1, true); }
      else if (e.key === "ArrowLeft") { e.preventDefault(); self.selectRel(-1, true); }
      else if (e.key === "Delete") { e.preventDefault(); self.closeTab(tab); }
    });
    tab.close.addEventListener("click", function () { self.closeTab(tab); });
    tab.shell = new B.Shell(tab.screen, {
      closeTab: function () { self.closeTab(tab); },
      resetTerminal: function () { self.reset(); },
      parentWindow: self.win,
      pty: tab.pty
    });
    this.wirePanel(tab);
    this.tabbar.appendChild(tab.wrap);
    this.panels.appendChild(tab.panel);
    this.tabs.push(tab);
    this.select(tab);
    if (motd) tab.shell.motd();
    else tab.shell.shellPrompt(null, true);
    this.updateTabbar();
    var input = this.activeInput();
    if (input && !motd) input.focus();
    return tab;
  };

  T.select = function (tab, focusTab) {
    this.tabs.forEach(function (t) {
      var on = t === tab;
      t.panel.hidden = !on;
      t.btn.setAttribute("aria-selected", String(on));
      t.btn.setAttribute("tabindex", on ? "0" : "-1");
      t.wrap.classList.toggle("selected", on);
    });
    this.current = tab;
    if (focusTab) tab.btn.focus();
  };

  T.selectRel = function (d, focusTab) {
    var i = this.tabs.indexOf(this.current);
    var n = this.tabs.length;
    this.select(this.tabs[(i + d + n) % n], focusTab);
    if (!focusTab) {
      var input = this.activeInput();
      if (input) input.focus();
    }
  };

  T.moveTab = function (d) {
    var i = this.tabs.indexOf(this.current);
    var j = i + d;
    if (j < 0 || j >= this.tabs.length) return;
    this.tabs.splice(i, 1);
    this.tabs.splice(j, 0, this.current);
    this.tabs.forEach(function (t) { t.wrap.parentNode.appendChild(t.wrap); });
  };

  T.closeTab = function (tab, force) {
    var self = this;
    tab = tab || this.current;
    if (!force && tab.shell.inLevel && B.settings.get("term.confirmClose")) {
      B.apps.confirm({
        title: "Close Tab",
        text: "A level is running in this tab. Close it anyway?",
        parent: self.win,
        ok: "Close Tab",
        onOk: function () { self.closeTab(tab, true); }
      });
      return;
    }
    tab.shell.stopTimer();
    var i = this.tabs.indexOf(tab);
    this.tabs.splice(i, 1);
    tab.wrap.remove();
    tab.panel.remove();
    if (!this.tabs.length) {
      this.forceClose();
      return;
    }
    this.select(this.tabs[Math.max(0, i - 1)]);
    this.updateTabbar();
    var input = this.activeInput();
    if (input) input.focus();
  };

  T.updateTabbar = function () {
    this.tabbar.hidden = this.tabs.length < 2;
  };

  T.reset = function () {
    var shell = this.current.shell;
    shell.freeze();
    shell.screen.textContent = "";
    shell.viaKeyboard = true;
    shell.shellPrompt(null);
  };

  /* Panel behavior: click to focus, keys, clipboard rules */

  T.wirePanel = function (tab) {
    var self = this;
    var panel = tab.panel;

    panel.addEventListener("click", function (e) {
      if (e.target.closest("button, a, input")) return;
      if (String(window.getSelection())) return;
      var input = self.activeInput();
      if (input) input.focus({ preventScroll: true });
    });

    panel.addEventListener("keydown", function (e) {
      var k = (e.key || "").toLowerCase();
      if (e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey) {
        if (k === "c") {
          var t = e.target;
          var inputSel = t && t.tagName === "INPUT" && t.selectionStart !== t.selectionEnd;
          if (String(window.getSelection()) || inputSel) return;
          e.preventDefault();
          tab.shell.interrupt();
        } else if (k === "l") {
          e.preventDefault();
          tab.shell.viaKeyboard = true;
          tab.shell.clear();
        }
      } else if (e.key === "F10" && !e.shiftKey) {
        e.preventDefault();
        if (self.menubarShown && self.menubar) self.menubar.openAt(0);
        else self.contextMenu(null, e.target);
      } else if ((e.key === "F10" && e.shiftKey) || e.key === "ContextMenu") {
        e.preventDefault();
        self.contextMenu(null, e.target);
      }
    });

    panel.addEventListener("contextmenu", function (e) {
      e.preventDefault();
      self.contextMenu(B.menuPos(e), e.target);
    });

    panel.addEventListener("paste", function (e) {
      if (!self.pasteAllowed(e.target)) {
        e.preventDefault();
        self.notice(e.target, self.pasteRefusal(e.target));
      }
    }, true);

    panel.addEventListener("dragover", function (e) {
      if (B.settings.get("clip").drop) e.preventDefault();
    });
    panel.addEventListener("drop", function (e) {
      if (B.settings.get("clip").drop) {
        e.preventDefault();
        self.notice(self.activeInput(), "drop: dropping text into the terminal is disabled in Preferences.");
      }
    }, true);

    panel.addEventListener("copy", function (e) {
      if (self.copyBlocked()) {
        e.preventDefault();
        if (e.clipboardData) e.clipboardData.setData("text/plain", "");
        self.notice(self.activeInput(), "copy: copying warning text is disabled in Preferences.");
      }
    });
  };

  T.pasteAllowed = function (target) {
    var clip = B.settings.get("clip");
    var kind = target && target.dataset ? target.dataset.kind : "";
    if (clip.pasteAll) return false;
    if (clip.pasteConfirm && kind === "confirm") return false;
    return true;
  };

  T.pasteRefusal = function (target) {
    var kind = target && target.dataset ? target.dataset.kind : "shell";
    return (kind === "confirm" ? "confirm" : "paste") + ": paste rejected. Type it by hand (Edit > Preferences > Clipboard).";
  };

  T.copyBlocked = function () {
    if (!B.settings.get("clip").copyWarnings) return false;
    var sel = window.getSelection();
    if (!sel || !String(sel)) return false;
    var nodes = this.current.panel.querySelectorAll(".warn-text, .phrase, .banner");
    for (var i = 0; i < nodes.length; i++) {
      if (sel.containsNode(nodes[i], true)) return true;
    }
    return false;
  };

  T.notice = function (input, msg) {
    B.announce(msg);
    var form = input && input.closest ? input.closest("form") : null;
    var line = h("p", { class: "err notice" }, msg);
    if (form && form.parentNode) form.parentNode.insertBefore(line, form);
    else this.current.screen.appendChild(line);
  };

  /* Clipboard menu actions */

  T.copy = function () {
    var text = String(window.getSelection() || "");
    if (!text) { B.announce("Nothing selected to copy."); return; }
    if (this.copyBlocked()) { this.notice(this.activeInput(), "copy: copying warning text is disabled in Preferences."); return; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(function () { B.announce("Copied."); }, function () { B.announce("The browser blocked the clipboard."); });
    }
  };

  T.paste = function () {
    var self = this;
    var input = this.activeInput();
    if (!input) return;
    if (!this.pasteAllowed(input)) { this.notice(input, this.pasteRefusal(input)); input.focus(); return; }
    if (!navigator.clipboard || !navigator.clipboard.readText) {
      this.notice(input, "paste: the browser does not allow menu paste here. Use Ctrl+V.");
      input.focus();
      return;
    }
    navigator.clipboard.readText().then(function (text) {
      var s = input.selectionStart || 0;
      var e = input.selectionEnd || 0;
      var clean = text.replace(/\s*\n\s*/g, " ");
      input.value = input.value.slice(0, s) + clean + input.value.slice(e);
      input.focus();
      input.setSelectionRange(s + clean.length, s + clean.length);
      input.dispatchEvent(new Event("input"));
    }, function () {
      self.notice(input, "paste: the browser blocked clipboard access. Use Ctrl+V.");
      input.focus();
    });
  };

  T.selectAll = function () {
    var range = document.createRange();
    range.selectNodeContents(this.current.screen);
    var sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
  };

  /* View */

  T.setMenubar = function (on) {
    this.menubarShown = on;
    this.menubarEl.hidden = !on;
  };

  T.toggleFullscreen = function () {
    if (!this.win || !this.win.el) return;
    var on = !this.win.el.classList.contains("fullscreen");
    this.win.el.classList.toggle("fullscreen", on);
    try {
      if (on && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(function () {});
      if (!on && document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () {});
    } catch (e) { /* fullscreen unavailable */ }
    var input = this.activeInput();
    if (input) input.focus();
  };

  T.zoom = function (d) {
    var size = d === 0 ? 15 : Math.max(9, Math.min(30, B.settings.get("term.fontSize") + d));
    B.settings.set("term.fontSize", size);
    B.announce("Font size " + size + " pixels.");
  };

  T.setTitle = function () {
    var self = this;
    B.apps.askText({
      title: "Set Title",
      label: "Title:",
      value: this.customTitle || "Terminal - " + TITLE(),
      onOk: function (v) {
        self.customTitle = v || null;
        self.win.setTitle(v || "Terminal - " + TITLE());
      }
    });
  };

  /* Menus */

  T.fileItems = function () {
    var self = this;
    return [
      { label: "New Tab", icon: "tab-new", action: function () { self.addTab(false); } },
      { label: "New Window", icon: "window-new", action: function () { B.apps.terminal(); } },
      { separator: true },
      { label: "Close Tab", icon: "window-close", action: function () { self.closeTab(); } },
      { label: "Close Window", icon: "window-close", action: function () { self.win.close(); } }
    ];
  };

  T.editItems = function () {
    var self = this;
    return [
      { label: "Copy", icon: "edit-copy", action: function () { self.copy(); } },
      { label: "Paste", icon: "edit-paste", action: function () { self.paste(); }, keepFocus: true },
      { label: "Select All", action: function () { self.selectAll(); }, keepFocus: true },
      { separator: true },
      { label: "Preferences...", icon: "org.xfce.terminal-settings", action: function () { B.apps.prefs(self.win); } }
    ];
  };

  T.viewItems = function () {
    var self = this;
    var hasWindow = !!(this.win && this.win.el);
    return [
      { label: "Show Menubar", checked: this.menubarShown, action: function () { self.setMenubar(!self.menubarShown); B.settings.set("menubar", self.menubarShown); } },
      { label: "Fullscreen", checked: hasWindow && this.win.el.classList.contains("fullscreen"), disabled: !hasWindow, action: function () { self.toggleFullscreen(); } },
      { separator: true },
      { label: "Zoom In", icon: "zoom-in", action: function () { self.zoom(1); } },
      { label: "Zoom Out", icon: "zoom-out", action: function () { self.zoom(-1); } },
      { label: "Normal Size", icon: "zoom-original", action: function () { self.zoom(0); } }
    ];
  };

  T.terminalItems = function () {
    var self = this;
    return [
      { label: "Set Title...", action: function () { self.setTitle(); } },
      { separator: true },
      { label: "Reset", icon: "view-refresh", action: function () { self.reset(); } },
      { label: "Clear Scrollback", icon: "edit-clear", action: function () { self.current.shell.viaKeyboard = true; self.current.shell.clear(); } }
    ];
  };

  T.tabItems = function () {
    var self = this;
    var one = this.tabs.length < 2;
    var i = this.tabs.indexOf(this.current);
    return [
      { label: "Previous Tab", icon: "go-previous", disabled: one, action: function () { self.selectRel(-1); } },
      { label: "Next Tab", icon: "go-next", disabled: one, action: function () { self.selectRel(1); } },
      { separator: true },
      { label: "Move Tab Left", disabled: one || i === 0, action: function () { self.moveTab(-1); } },
      { label: "Move Tab Right", disabled: one || i === this.tabs.length - 1, action: function () { self.moveTab(1); } }
    ];
  };

  T.helpItems = function () {
    var self = this;
    return [
      { label: "Terminal Help", icon: "help-contents", action: function () { B.apps.windowHelp(self.win); } },
      { label: "Bricked Manual", icon: "help-contents", action: function () { B.apps.help(self.current.shell, self.win); } },
      { label: "About", icon: "help-about", action: function () { B.apps.about(self.win); } }
    ];
  };

  T.buildMenubar = function () {
    var self = this;
    var esc = function () { var i = self.activeInput(); if (i) i.focus(); };
    this.menubar = B.menu.menubar(this.menubarEl, [
      { label: "File", key: "F", items: function () { return self.fileItems(); }, onEscape: esc },
      { label: "Edit", key: "E", items: function () { return self.editItems(); }, onEscape: esc },
      { label: "View", key: "V", items: function () { return self.viewItems(); }, onEscape: esc },
      { label: "Terminal", key: "T", items: function () { return self.terminalItems(); }, onEscape: esc },
      { label: "Tabs", key: "a", items: function () { return self.tabItems(); }, onEscape: esc },
      { label: "Help", key: "H", items: function () { return self.helpItems(); }, onEscape: esc }
    ], "Terminal menu");
  };

  T.contextMenu = function (pos, from) {
    var self = this;
    var hasWindow = !!(this.win && this.win.el);
    var opts = { label: "Terminal context menu", returnTo: this.activeInput() || from };
    if (pos) { opts.x = pos.x; opts.y = pos.y; }
    else {
      var r = (this.activeInput() || this.current.panel).getBoundingClientRect();
      opts.x = r.left + 20;
      opts.y = r.top;
    }
    var link = from && from.closest ? from.closest("a[href]") : null;
    var linkItems = link ? [
      { label: "Open Link", action: function () { window.open(link.href, "_blank", "noopener"); } },
      { label: "Copy Link Address", icon: "edit-copy", action: function () { if (navigator.clipboard) navigator.clipboard.writeText(link.href).catch(function () {}); } },
      { separator: true }
    ] : [];
    B.menu.open(linkItems.concat([
      { label: "New Window", icon: "window-new", action: function () { B.apps.terminal(); } },
      { label: "New Tab", icon: "tab-new", action: function () { self.addTab(false); } },
      { separator: true },
      { label: "Copy", icon: "edit-copy", action: function () { self.copy(); } },
      { label: "Paste", icon: "edit-paste", action: function () { self.paste(); }, keepFocus: true },
      { separator: true },
      { label: "Show Menubar", checked: this.menubarShown, action: function () { self.setMenubar(!self.menubarShown); B.settings.set("menubar", self.menubarShown); } },
      { label: "Fullscreen", checked: hasWindow && this.win.el.classList.contains("fullscreen"), disabled: !hasWindow, action: function () { self.toggleFullscreen(); } },
      { separator: true },
      { label: "Preferences...", icon: "org.xfce.settings.manager", action: function () { B.apps.prefs(self.win); } }
    ]), opts);
  };

  document.addEventListener("fullscreenchange", function () {
    if (!document.fullscreenElement) {
      terminals.forEach(function (t) { if (t.win && t.win.el) t.win.el.classList.remove("fullscreen"); });
    }
  });

  B.settings.onChange(function (key) {
    if (key === "term.fontSize") terminals.forEach(function (t) { t.applyFont(); });
    if (key === "session.user") terminals.forEach(function (t) {
      t.tabs.forEach(function (tab) {
        tab.btn.textContent = TITLE();
        var input = tab.shell.active && tab.shell.active.input();
        var promptUser = input && input.form.querySelector(".ps-user");
        if (promptUser) promptUser.textContent = B.user() + "@localhost";
      });
      if (!t.customTitle) t.win.setTitle("Terminal - " + TITLE());
    });
  });

  B.apps = B.apps || {};
  B.apps.terminal = function (opts) { return new Terminal(opts); };
})(window.B);
