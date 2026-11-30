/*
  Bricked: a series of aggressive terminal warnings
  Copyright (C) 2026 miculpionier <https://miculpionier.ro>
  SPDX-License-Identifier: GPL-3.0-or-later

  A read-only Mousepad window for README, SOURCES, LICENSE and OFL.txt.
*/

(function (B) {
  "use strict";

  var h = B.h;

  function open(key, parent) {
    var text = B.files.text(key);
    var area = h("textarea", { class: "mousepad-text", readonly: true, spellcheck: "false", "aria-label": key + ", read only" });
    area.value = text;
    var pos = h("span", null, "Line: 1 Column: 0");
    var status = h("div", { class: "mousepad-status" }, h("span", null, "Filetype: Plain Text"), h("span", null, "Read only"), pos);
    function update() {
      var before = area.value.slice(0, area.selectionStart);
      var line = before.split("\n").length;
      var col = before.length - before.lastIndexOf("\n") - 1;
      pos.textContent = "Line: " + line + " Column: " + col;
    }
    ["keyup", "click", "select"].forEach(function (ev) { area.addEventListener(ev, update); });
    var win = B.wm.create({
      title: key + " - Mousepad",
      icon: "org.xfce.mousepad",
      app: "mousepad",
      helpTopic: "document",
      parent: parent,
      width: 700,
      height: 480,
      minWidth: 360,
      minHeight: 220,
      content: h("div", { class: "mousepad" }, area, status),
      focusTarget: function () { return area; }
    });
    area.setSelectionRange(0, 0);
    area.scrollTop = 0;
    return win;
  }

  /* Help > Contents: the manual opens in its own window, as in xfce4-terminal. */
  function help(shell, parent) {
    var blocks = B.files.readme().concat([{ h: "Commands and keys" }], B.Shell.prototype.helpText.call(shell || B.Shell.prototype));
    var doc = B.doc.render(blocks, "help-text");
    doc.setAttribute("tabindex", "0");
    doc.setAttribute("role", "document");
    doc.setAttribute("aria-label", "Bricked manual");
    return B.wm.create({
      title: "Bricked Manual",
      icon: "help-contents",
      app: "help",
      singletonKey: "bricked-manual",
      helpTopic: "manual",
      parent: parent,
      width: 720,
      height: 520,
      minWidth: 420,
      minHeight: 300,
      content: h("div", { class: "help-view" }, doc),
      focusTarget: function () { return doc; }
    });
  }

  var WINDOW_HELP = {
    terminal: [
      { h: "Use the terminal" },
      { p: "Type a shell command at the prompt and press Enter. Use help for commands, play to start the game, or ./bricked --list to choose a level." },
      { rows: [["Up / Down", "Browse command history."], ["Ctrl+C", "Quit the active game prompt."], ["Ctrl+L", "Clear the terminal screen."], ["Tabs", "Open and switch between terminal sessions."]] }
    ],
    "file-manager": [
      { h: "Browse files" },
      { p: "Choose a folder from the places list or enter a path in the location bar. Double-click a file or folder to open it." },
      { rows: [["Back / Forward", "Move through recently visited folders."], ["Up", "Open the parent folder."], ["Home", "Open your home folder."], ["Trash", "View the simulated trash."]] }
    ],
    document: [
      { h: "Read this document" },
      { p: "This Mousepad window displays a read-only file. Scroll to browse; the status bar shows the current line and column." },
      { p: "Open another file from the file manager or the terminal's mousepad command." }
    ],
    manual: [
      { h: "Bricked manual" },
      { p: "This window contains the game and desktop manual. Scroll to read it; use the terminal help command for a shorter command reference." }
    ],
    manager: [
      { h: "Settings Manager" },
      { p: "Choose a settings panel to change the desktop, windows, terminal, or keyboard. Use Search to filter panels by name or description." }
    ],
    appearance: [
      { h: "Appearance" },
      { p: "Choose the light, dark, or high contrast desktop style, set interface text size and scaling, and select Adwaita or the system cursor theme." }
    ],
    wm: [
      { h: "Window Manager" },
      { p: "Change title-bar style, window button placement, focus behavior, snapping, tiling, and double-click actions. Drag buttons in the layout editor; keyboard users can focus a button and use arrow keys." }
    ],
    tweaks: [
      { h: "Window Manager Tweaks" },
      { p: "Control shadows, transparency, display compositing, and motion effects. Turning compositing off also disables transparency and shadows." }
    ],
    desktop: [
      { h: "Desktop" },
      { p: "Choose a wallpaper and icon size. Single-click activation changes how desktop icons open." }
    ],
    panel: [
      { h: "Panel" },
      { p: "Set the panel clock format and date, and choose when the dock hides." }
    ],
    keyboard: [
      { h: "Keyboard" },
      { p: "Change the shortcuts for opening the terminal and showing the desktop. Click a shortcut field, then press the key combination you want." }
    ],
    "terminal-preferences": [
      { h: "Terminal Preferences" },
      { p: "Set terminal appearance, scrolling, cursor shape and blink, clipboard rules, game timer, and saved-data behavior. Changes apply to open terminals where possible." }
    ],
    account: [
      { h: "User Account" },
      { p: "Choose the username shown in terminal prompts and used by the LightDM login screen. Use lowercase letters, digits, hyphens, and underscores; the name must start with a letter or underscore. The root account is disabled." }
    ],
    about: [
      { h: "About Bricked" },
      { p: "Bricked is a free software game that runs dangerous-command scenarios inside a simulated terminal. Open the License button for the full license text; third-party acknowledgments are listed here." }
    ],
    logout: [
      { h: "Log out" },
      { p: "Logging out closes open windows and shows the LightDM login screen. Cancel returns to the desktop using the saved username." }
    ]
  };

  function windowHelp(win) {
    var blocks = WINDOW_HELP[win.helpTopic] || [
      { h: win.title },
      { p: "Use the controls in this window to view or change its contents. For general desktop and game commands, open Help from the terminal menu." }
    ];
    var doc = B.doc.render(blocks, "help-text");
    doc.setAttribute("tabindex", "0");
    doc.setAttribute("role", "document");
    return B.wm.create({
      title: win.title + " Help",
      icon: "help-contents",
      app: "help",
      singletonKey: "window-help:" + (win.app || "") + ":" + (win.helpTopic || win.title),
      dialog: true,
      width: 520,
      autoHeight: true,
      resizable: false,
      content: h("div", { class: "help-view" }, doc),
      parent: win,
      focusTarget: function () { return doc; }
    });
  }

  B.apps = B.apps || {};
  B.apps.mousepad = open;
  B.apps.help = help;
  B.apps.windowHelp = windowHelp;
})(window.B);
