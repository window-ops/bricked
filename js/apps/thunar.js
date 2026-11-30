/*
  Bricked: a series of aggressive terminal warnings
  Copyright (C) 2026 miculpionier <https://miculpionier.ro>
  SPDX-License-Identifier: GPL-3.0-or-later

  A small Thunar: Places, back, forward, up and home, and a file view.
  Text files open in Mousepad, the bricked executable opens a terminal.
*/

(function (B) {
  "use strict";

  var h = B.h;

  /* System folders the user may not open. Thunar shows them locked. */
  var DENIED = { "/bin": true, "/boot": true, "/etc": true, "/lost+found": true, "/root": true, "/usr": true };

  function makeFS(home) {
    var fs = {
    "/": [
      { name: "bin", type: "dir" },
      { name: "boot", type: "dir" },
      { name: "etc", type: "dir" },
      { name: "home", type: "dir" },
      { name: "lost+found", type: "dir" },
      { name: "root", type: "dir" },
      { name: "usr", type: "dir" }
    ],
    "/bin": [],
    "/boot": [],
    "/etc": [],
    "/home": [{ name: home.split("/").pop(), type: "dir" }],
    "/lost+found": [],
    "/usr": [],
    "/root": []
    };
    fs[home] = [
      { name: "bricked", type: "dir" },
      { name: "Desktop", type: "dir" }
    ];
    fs[home + "/Desktop"] = [];
    fs[home + "/bricked"] = [
      { name: "bricked", type: "exec" },
      { name: "fonts", type: "dir" },
      { name: "LICENSE", type: "text", key: "LICENSE" },
      { name: "README", type: "text", key: "README" },
      { name: "SOURCES", type: "text", key: "SOURCES" }
    ],
    fs[home + "/bricked/fonts"] = [
      { name: "JetBrainsMono-Bold.woff2", type: "font" },
      { name: "JetBrainsMono-Regular.woff2", type: "font" },
      { name: "OFL.txt", type: "text", key: "OFL.txt" }
    ];
    fs["trash:///"] = [];
    return fs;
  }

  var ICONS = { dir: "folder", exec: "application-x-executable", text: "text-x-generic", font: "text-x-generic" };
  var TYPES = { dir: "folder", exec: "executable", text: "plain text document", font: "WOFF2 font" };

  function join(dir, name) {
    return dir === "/" ? "/" + name : dir + "/" + name;
  }

  function parent(path) {
    var i = path.lastIndexOf("/");
    return i <= 0 ? "/" : path.slice(0, i);
  }

  function label(path) {
    if (path === "trash:///") return "Trash";
    if (path === "/") return "File System";
    return path.split("/").pop();
  }

  function open(startPath, parentWin) {
    var HOME = B.home();
    var FS = makeFS(HOME);
    startPath = String(startPath || "~").replace(/^~/, HOME);
    var path = FS[startPath] ? startPath : HOME;
    var back = [];
    var fwd = [];

    var btnBack = h("button", { type: "button", class: "tool", "aria-label": "Back", title: "Back" }, B.icon(16, "go-previous"));
    var btnFwd = h("button", { type: "button", class: "tool", "aria-label": "Forward", title: "Forward" }, B.icon(16, "go-next"));
    var btnUp = h("button", { type: "button", class: "tool", "aria-label": "Open the parent folder", title: "Up" }, B.icon(16, "go-up"));
    var btnHome = h("button", { type: "button", class: "tool", "aria-label": "Home", title: "Home" }, B.icon(16, "go-home"));
    var btnHelp = h("button", { type: "button", class: "tool", "aria-label": "Help", title: "Help" }, B.icon(16, "help-contents"));
    var locId = B.nextId("loc");
    var location = h("input", { type: "text", class: "location", id: locId, readonly: true, "aria-label": "Location" });
    var toolbar = h("div", { class: "thunar-toolbar", role: "toolbar", "aria-label": "Navigation" }, btnBack, btnFwd, btnUp, btnHome, location, btnHelp);

    var places = h("nav", { class: "thunar-places", "aria-label": "Places" },
      h("div", { class: "places-title" }, "Places"),
      [["Home", HOME, "user-home"], ["Desktop", HOME + "/Desktop", "user-desktop"], ["File System", "/", "drive-harddisk"], ["Trash", "trash:///", "user-trash"]].map(function (pl) {
        var b = h("button", { type: "button", class: "place", "data-path": pl[1] }, B.icon(16, pl[2]), " ", pl[0]);
        b.addEventListener("click", function () { go(pl[1]); });
        return b;
      }));

    var view = h("div", { class: "thunar-view", role: "group", "aria-label": "Files" });
    var status = h("div", { class: "thunar-status", role: "status" });
    var root = h("div", { class: "thunar" }, toolbar, h("div", { class: "thunar-main" }, places, view), status);

    var win = B.wm.create({ title: label(path) + " - File Manager", icon: "org.xfce.thunar", app: "thunar", helpTopic: "file-manager", parent: parentWin, width: 720, height: 440, minWidth: 480, minHeight: 300, content: root });
    btnHelp.addEventListener("click", function () { B.apps.windowHelp(win); });

    function openItem(item) {
      var full = join(path, item.name);
      if (item.type === "dir") go(full);
      else if (item.type === "text") B.apps.mousepad(item.key, win);
      else if (item.type === "exec") {
        var t = B.apps.terminal();
        var shell = t.current.shell;
        shell.viaKeyboard = true;
        var input = t.activeInput();
        input.value = "./bricked";
        input.form.dispatchEvent(new Event("submit", { cancelable: true }));
      } else {
        status.textContent = "No application is set to open \"" + item.name + "\".";
      }
    }

    function render() {
      view.textContent = "";
      location.value = path;
      win.setTitle(label(path) + " - File Manager");
      btnBack.disabled = !back.length;
      btnFwd.disabled = !fwd.length;
      btnUp.disabled = path === "/" || path === "trash:///";
      var items = FS[path] || [];
      if (DENIED[path]) {
        view.appendChild(h("div", { class: "empty denied" },
          B.icon(16, "dialog-error"),
          h("p", null, "This folder is not accessible."),
          h("p", { class: "empty-detail" }, "Error opening directory \"" + path + "\": Permission denied")));
        status.textContent = "Permission denied";
      } else if (!items.length) {
        view.appendChild(h("p", { class: "empty" }, path === "trash:///" ? "Trash is empty" : "This folder is empty"));
        status.textContent = "0 items";
      }
      items.forEach(function (item) {
        var locked = item.type === "dir" && DENIED[join(path, item.name)];
        var b = h("button", { type: "button", class: "file", title: item.name + " (" + TYPES[item.type] + (locked ? ", not accessible" : "") + ")" },
          h("span", { class: "file-icon" }, B.icon(48, ICONS[item.type]), locked ? B.icon(16, "locked") : null),
          h("span", { class: "file-name" }, item.name));
        b.addEventListener("pointerdown", function (e) { b.dataset.touch = e.pointerType === "mouse" ? "0" : "1"; });
        b.addEventListener("click", function (e) {
          if (e.detail === 0 || b.dataset.touch === "1") { openItem(item); return; }
          view.querySelectorAll(".file").forEach(function (x) { x.classList.toggle("selected", x === b); });
          status.textContent = "\"" + item.name + "\": " + TYPES[item.type];
        });
        b.addEventListener("dblclick", function () { openItem(item); });
        b.addEventListener("contextmenu", function (e) {
          e.preventDefault();
          view.querySelectorAll(".file").forEach(function (x) { x.classList.toggle("selected", x === b); });
          var pos = B.menuPos(e);
          var list = [];
          if (item.type === "text") list.push({ label: "Open With \"Mousepad\"", icon: "org.xfce.mousepad", action: function () { B.apps.mousepad(item.key, win); } });
          else list.push({ label: item.type === "exec" ? "Execute" : "Open", action: function () { openItem(item); } });
          if (item.type === "dir") list.push({ label: "Open in New Window", icon: "org.xfce.thunar", action: function () { open(join(path, item.name)); } });
          list.push({ separator: true }, { label: "Open Terminal Here", icon: "org.xfce.terminal", action: function () { B.apps.terminal(); } });
          B.menu.open(list, { x: pos.x, y: pos.y, label: item.name, returnTo: b });
        });
        view.appendChild(b);
      });
      if (items.length) status.textContent = items.length + (items.length === 1 ? " item" : " items");
    }

    view.addEventListener("contextmenu", function (e) {
      if (e.target.closest(".file")) return;
      e.preventDefault();
      view.querySelectorAll(".file").forEach(function (x) { x.classList.remove("selected"); });
      var pos = B.menuPos(e);
      B.menu.open([
        { label: "Open Terminal Here", icon: "org.xfce.terminal", action: function () { B.apps.terminal(); } },
        { separator: true },
        { label: "Select All Files", disabled: !(FS[path] || []).length, action: function () { view.querySelectorAll(".file").forEach(function (x) { x.classList.add("selected"); }); } }
      ], { x: pos.x, y: pos.y, label: "Folder menu" });
    });
    places.addEventListener("contextmenu", function (e) {
      var b = e.target.closest(".place");
      if (!b) return;
      e.preventDefault();
      var pos = B.menuPos(e);
      B.menu.open([
        { label: "Open", action: function () { b.click(); } },
        { label: "Open in New Window", icon: "org.xfce.thunar", action: function () { open(b.dataset.path); } }
      ], { x: pos.x, y: pos.y, label: "Place menu", returnTo: b });
    });

    function go(p, noHistory) {
      if (!FS[p]) return;
      if (!noHistory && p !== path) { back.push(path); fwd = []; }
      path = p;
      render();
    }

    btnBack.addEventListener("click", function () { if (back.length) { fwd.push(path); go(back.pop(), true); } });
    btnFwd.addEventListener("click", function () { if (fwd.length) { back.push(path); go(fwd.pop(), true); } });
    btnUp.addEventListener("click", function () { go(parent(path)); });
    btnHome.addEventListener("click", function () { go(HOME); });

    render();
    return win;
  }

  /* Resolve a shell argument (~, absolute, or relative to cwd, with . and ..)
     to a folder of the simulated file system, or null when there is none. */
  function resolve(arg, cwd) {
    var HOME = B.home();
    var FS = makeFS(HOME);
    var p = String(arg);
    if (p === "trash:///" || p === "trash:") return "trash:///";
    if (/^~(\/|$)/.test(p)) p = HOME + p.slice(1);
    else if (p.charAt(0) !== "/") p = cwd + "/" + p;
    var parts = [];
    p.split("/").forEach(function (seg) {
      if (!seg || seg === ".") return;
      if (seg === "..") parts.pop();
      else parts.push(seg);
    });
    p = "/" + parts.join("/");
    return FS[p] ? p : null;
  }

  B.apps = B.apps || {};
  B.apps.thunar = open;
  B.apps.thunar.resolve = resolve;
})(window.B);
