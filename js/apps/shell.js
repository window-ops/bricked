/*
  Bricked: a series of aggressive terminal warnings
  Copyright (C) 2026 miculpionier <https://miculpionier.ro>
  SPDX-License-Identifier: GPL-3.0-or-later

  The shell and the game engine. One Shell runs in each terminal tab.
  Output accumulates as scrollback; every answer goes through a prompt that
  captures keys into a hidden text field and draws a block cursor; printed
  options can also be tapped.
*/

(function (B) {
  "use strict";

  var h = B.h;
  var add = B.add;
  var VERSION = "Beta";

  function syncChoiceColors() {
    document.body.classList.toggle("game-choice-colors-off", !B.settings.get("game.choiceColors"));
  }
  syncChoiceColors();
  B.settings.onChange(function (key) { if (key === "game.choiceColors") syncChoiceColors(); });

  function Shell(screenEl, host) {
    this.screen = screenEl;
    this.host = host;
    this.level = 0;
    Shell.latest = this;
    this.stage = 0;
    this.timerId = null;
    this.active = null;
    this.viaKeyboard = false;
    this.histPos = 0;
  }

  var P = Shell.prototype;

  function LEVELS() { return window.BRICKED_LEVELS; }

  function p(text, cls) { return h("p", { class: cls || null }, text); }
  /* A title as the end of a sentence: no period after ? or ! */
  function sentence(text) { return /[.?!]$/.test(text) ? text : text + "."; }
  function lines(list, cls) { return B.doc.lines(list, cls); }
  function link(label, url) { return h("a", { href: url, target: "_blank", rel: "noopener noreferrer" }, label); }

  /* Banners: a box exactly as wide as its title, closed on both sides, at
     most 72 columns and never wider than the terminal. Long titles wrap
     inside the box. Screen readers get the plain title; the box is hidden. */

  P.columns = function () {
    var probe = h("span", { class: "col-probe", "aria-hidden": "true" }, "MMMMMMMMMM");
    this.screen.appendChild(probe);
    var cw = probe.getBoundingClientRect().width / 10;
    probe.remove();
    var avail = this.screen.clientWidth;
    if (!cw || !avail) return 72;
    return Math.floor(avail / cw) - 1;
  };

  P.box = function (text, color, ch) {
    ch = ch || "#";
    var width = Math.max(12, Math.min(72, this.columns())) - 4;
    var lines = [];
    var cur = "";
    text.toUpperCase().split(/\s+/).forEach(function (w) {
      while (w.length > width) {
        if (cur) { lines.push(cur); cur = ""; }
        lines.push(w.slice(0, width));
        w = w.slice(width);
      }
      if (!w) return;
      if (!cur) cur = w;
      else if (cur.length + 1 + w.length <= width) cur += " " + w;
      else { lines.push(cur); cur = w; }
    });
    if (cur) lines.push(cur);
    var inner = lines.reduce(function (m, l) { return Math.max(m, l.length); }, 0);
    var NB = "\u00a0";
    var rule = new Array(inner + 5).join(ch);
    var body = lines.map(function (l) { return ch + NB + l + new Array(inner - l.length + 1).join(NB) + NB + ch; });
    return h("div", { class: "banner " + color },
      h("h2", { class: "banner-title" },
        h("span", { class: "box", "aria-hidden": "true" }, [rule].concat(body, [rule]).map(function (l) { return h("span", { class: "box-line" }, l); })),
        h("span", { class: "sr-only text" }, text)));
  };

  /* Output */

  P.print = function (nodes, cls) {
    var block = h("div", { class: "block " + (cls || "") }, nodes);
    this.screen.appendChild(block);
    var max = B.settings.get("term.scrollback");
    while (max && this.screen.children.length > max) this.screen.removeChild(this.screen.firstElementChild);
    return block;
  };

  P.stopTimer = function () {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  };

  P.startTimer = function (seconds, el, onExpire) {
    var self = this;
    var factor = B.settings.TIMER_MODES[B.settings.get("timer")].factor;
    if (!factor) {
      el.textContent = "[timer] off";
      return;
    }
    var left = seconds * factor;
    function render() {
      el.textContent = "[timer] " + left + " s left";
      el.classList.toggle("urgent", left <= 10);
    }
    render();
    this.timerId = window.setInterval(function () {
      left -= 1;
      render();
      if (left === 10 || left === 5) B.announce(left + " seconds left.");
      if (left <= 0) {
        self.stopTimer();
        onExpire();
      }
    }, 1000);
  };

  /* Freezing old output: prompts become echoed text, buttons become plain text */

  function echoForm(form, suffix) {
    var input = form.querySelector("input");
    if (!input) return;
    var v = input.value;
    Array.prototype.slice.call(form.querySelectorAll("label, .line-view, input")).forEach(function (n) { n.remove(); });
    form.appendChild(h("span", { class: "echo" + (form.dataset.upper ? " upper" : "") }, v + (suffix || "")));
    form.classList.remove("focused");
  }

  P.freeze = function () {
    this.stopTimer();
    this.active = null;
    var s = this.screen;
    Array.prototype.slice.call(s.querySelectorAll(".ephemeral")).forEach(function (el) { el.remove(); });
    Array.prototype.slice.call(s.querySelectorAll("button.opt, button.line, button.chk")).forEach(function (b) {
      var span = h("span", { class: b.className + " dead" });
      while (b.firstChild) span.appendChild(b.firstChild);
      b.replaceWith(span);
    });
    Array.prototype.slice.call(s.querySelectorAll("form.prompt")).forEach(function (f) { echoForm(f); });
    Array.prototype.slice.call(s.querySelectorAll("[role=timer]")).forEach(function (t) { t.removeAttribute("role"); });
  };

  /* Prompts */

  function shellPS() {
    return h("span", { class: "ps", "aria-hidden": "true" },
      h("span", { class: "ps-user" }, B.user() + "@localhost"), ":",
      h("span", { class: "ps-path" }, "~/bricked"), "$\u00a0");
  }

  function progPS(text) {
    return h("span", { class: "ps ps-prog", "aria-hidden": "true" }, text.replace(/ $/, "\u00a0"));
  }

  P.makePrompt = function (psNode, srLabel, onLine, opts) {
    var self = this;
    opts = opts || {};
    var id = B.nextId("in");
    var input = h("input", {
      id: id,
      class: "cap",
      type: "text",
      autocomplete: "off",
      autocapitalize: opts.upper ? "characters" : "off",
      autocorrect: "off",
      spellcheck: "false",
      enterkeyhint: "enter",
      "data-kind": opts.kind || "shell",
      "aria-describedby": opts.describedby || null
    });
    var before = h("span", { class: "typed" });
    var cur = h("span", { class: "cursor" });
    var after = h("span", { class: "typed" });
    var view = h("span", { class: "line-view", "aria-hidden": "true" }, before, cur, after);
    var form = h("form", { class: "prompt", novalidate: true, "data-upper": opts.upper ? "1" : null }, psNode, h("label", { for: id, class: "sr-only" }, srLabel), view, input);
    var typingTimer = null;

    function render() {
      var v = input.value;
      if (opts.upper) v = v.toUpperCase();
      var pos = typeof input.selectionStart === "number" ? input.selectionStart : v.length;
      /* Spaces become no-break spaces so they keep their width without preformatted text */
      var nb = function (t) { return t.replace(/ /g, "\u00a0"); };
      before.textContent = nb(v.slice(0, pos));
      cur.textContent = nb(v.charAt(pos)) || "\u00a0";
      after.textContent = nb(v.slice(pos + 1));
      form.classList.toggle("focused", document.activeElement === input);
    }
    input.addEventListener("input", function () {
      render();
      form.classList.add("typing");
      window.clearTimeout(typingTimer);
      typingTimer = window.setTimeout(function () { form.classList.remove("typing"); }, 500);
    });
    ["keyup", "click", "select", "focus", "blur"].forEach(function (ev) { input.addEventListener(ev, render); });
    input.addEventListener("keydown", function () { window.setTimeout(render, 0); });
    render();

    var done = false;
    function submit(value, tapped) {
      if (done) return;
      done = true;
      if (typeof value === "string") input.value = value;
      self.viaKeyboard = !tapped;
      var v = input.value;
      echoForm(form);
      onLine(v);
    }
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      submit(null, false);
    });
    if (opts.onKey) input.addEventListener("keydown", opts.onKey);
    return {
      form: form,
      input: input,
      render: render,
      submit: submit,
      interrupt: function () { if (done) return; done = true; echoForm(form, "^C"); }
    };
  };

  P.focusAfter = function (block, input) {
    var heading = block.querySelector("h2");
    if (this.viaKeyboard && input) {
      input.focus();
      var t = block.querySelector("h2 .text");
      if (t) B.announce(t.textContent);
    } else if (heading) {
      heading.setAttribute("tabindex", "-1");
      try { heading.focus({ preventScroll: true }); } catch (e) { heading.focus(); }
      block.scrollIntoView({ block: "start" });
    } else {
      block.setAttribute("tabindex", "-1");
      try { block.focus({ preventScroll: true }); } catch (e2) { block.focus(); }
      block.scrollIntoView({ block: "nearest" });
    }
  };

  /*
    ask: print options and a prompt. Options are typed by key, label or first
    word, or tapped. spec: { ps, label, options | groups, defaultKey, match, hintKeys, mission }
    During a mission, Quit to shell sits below the prompt, and the terminal
    preferences can hide it. Typing q or pressing Ctrl+C always quits.
  */
  P.ask = function (block, spec) {
    var self = this;
    var current;
    var all = [];
    var below = null;
    var groups = spec.groups || [{ options: spec.options }];
    function item(o) {
      return h("li", { class: o.key === "q" ? "quit" : null },
        h("button", { type: "button", class: "opt " + (o.cls || ""), onclick: function () { current.submit(o.key, true); } },
          h("span", { class: "key" }, "[" + o.key + "]"), " ",
          h("span", { class: "lbl" }, o.label),
          o.note ? h("span", { class: "note" }, " " + o.note) : null));
    }
    groups.forEach(function (g) {
      if (g.title) add(block, h("h3", { class: "group" }, g.title));
      var list = h("ul", { class: "opts" });
      g.options.forEach(function (o) {
        all.push(o);
        if (o.key === "q" && spec.mission) {
          if (B.settings.get("term.showQuit")) below = h("ul", { class: "opts quit-below ephemeral" }, item(o));
          return;
        }
        add(list, item(o));
      });
      if (list.children.length) add(block, list);
    });

    var keys = all.map(function (o) { return o.key; });
    var hint = "Type " + (spec.hintKeys || keys.slice(0, -1).join(", ") + " or " + keys[keys.length - 1]) + ".";

    function handle(raw) {
      var t = raw.trim().toLowerCase();
      if (t === "" && spec.defaultKey) t = spec.defaultKey;
      if (spec.match) {
        var custom = spec.match(t);
        if (custom) { self.freeze(); custom(); return; }
      }
      for (var i = 0; i < all.length; i++) {
        var o = all[i];
        var names = [o.key.toLowerCase(), o.label.toLowerCase(), o.label.split(" ")[0].toLowerCase()].concat(o.aliases || []);
        if (names.indexOf(t) !== -1) {
          self.freeze();
          o.run();
          return;
        }
      }
      var name = spec.ps.replace(/[>:\s]+$/, "");
      var msg = name + ": " + (t || "empty answer") + ": invalid choice. " + hint;
      add(block, p(msg, "err"));
      B.announce(msg);
      newPrompt();
      current.input.focus();
    }

    function newPrompt() {
      current = self.makePrompt(progPS(spec.ps), spec.label, handle, { describedby: spec.describedby, kind: "option" });
      add(block, current.form);
      if (below) block.appendChild(below);
      return current;
    }

    newPrompt();
    this.active = {
      input: function () { return current.input; },
      interrupt: function () {
        current.interrupt();
        self.freeze();
        self.shellPrompt(null);
      }
    };
    return {
      input: function () { return current.input; },
      submit: function (v, tapped) { current.submit(v, tapped); }
    };
  };

  P.quitOption = function () {
    var self = this;
    return { key: "q", label: "Quit to shell", run: function () { self.shellPrompt(null); }, aliases: ["quit", "exit", "^c"] };
  };

  /* The shell */

  var QUICK = ["./bricked", "./bricked --list", "./bricked --boss", "help", "ls", "clear"];

  P.shellPrompt = function (outBlock, noFocus) {
    var self = this;
    this.inLevel = false;
    var block = this.print([], "shell");
    var prm = this.makePrompt(shellPS(), "Shell command", function (v) { self.run(v); }, { onKey: function (e) { self.historyKeys(e); } });
    var quick = h("div", { class: "quick ephemeral", role: "group", "aria-label": "Quick commands" },
      QUICK.map(function (c) {
        return h("button", { type: "button", class: "qcmd", onclick: function () { prm.submit(c, true); } }, c);
      }));
    add(block, [prm.form, quick]);
    this.active = {
      input: function () { return prm.input; },
      interrupt: function () {
        prm.interrupt();
        self.freeze();
        self.shellPrompt(null);
      }
    };
    this.histPos = B.settings.getHistory().length;
    if (noFocus) return;
    if (this.viaKeyboard || !outBlock) prm.input.focus();
    else this.focusAfter(outBlock, null);
  };

  P.historyKeys = function (e) {
    var hist = B.settings.getHistory();
    var input = e.target;
    if (e.key === "ArrowUp") {
      if (!hist.length) return;
      e.preventDefault();
      this.histPos = Math.max(0, this.histPos - 1);
      input.value = hist[this.histPos];
    } else if (e.key === "ArrowDown") {
      if (!hist.length) return;
      e.preventDefault();
      this.histPos = Math.min(hist.length, this.histPos + 1);
      input.value = hist[this.histPos] || "";
    } else {
      return;
    }
    input.setSelectionRange(input.value.length, input.value.length);
    input.dispatchEvent(new Event("input"));
  };

  P.out = function (nodes) {
    var block = this.print(nodes, "out");
    this.shellPrompt(block);
  };

  P.parseLevel = function (arg, prog) {
    var n = parseInt(arg, 10);
    var max = LEVELS().length;
    if (String(n) !== String(arg).trim() || n < 1 || n > max) {
      this.out([p(prog + ": invalid level '" + (arg || "") + "'. Valid levels: 1 to " + max + ".", "err")]);
      return null;
    }
    return n - 1;
  };

  P.run = function (raw) {
    this.freeze();
    var cmd = raw.trim();
    if (!cmd) { this.shellPrompt(null); return; }
    B.settings.pushHistory(cmd);
    var args = cmd.split(/\s+/);
    var c = args[0];
    var self = this;

    if (c === "./bricked" || c === "bricked") { this.bricked(args.slice(1)); return; }

    switch (c) {
      case "play":
      case "start":
      case "level":
        if (args[1]) {
          var lv = this.parseLevel(args[1], c);
          if (lv !== null) this.startLevel(lv);
        } else if (c === "level") {
          this.levelMenu();
        } else {
          this.startLevel(0);
        }
        return;
      case "levels":
        this.levelMenu();
        return;
      case "boss":
      case "bosses":
        this.levelMenu("boss");
        return;
      case "timer":
        if (args[1]) this.setTimer(args[1], "timer");
        else this.timerMenu();
        return;
      case "settings":
      case "prefs":
      case "xfce4-terminal-settings":
        B.apps.prefs(this.host.parentWindow);
        this.out([p("Opened Preferences.", "dim")]);
        return;
      case "thunar":
        var dir = args[1] ? B.apps.thunar.resolve(args[1], B.home() + "/bricked") : "~";
        if (!dir) { this.out([p("thunar: " + args[1] + ": No such folder", "err")]); return; }
        B.apps.thunar(dir, this.host.parentWindow);
        this.out([p("Opened the file manager.", "dim")]);
        return;
      case "mousepad":
      case "xdg-open":
        if (!args[1]) { this.out([p(c + ": missing file operand", "err")]); return; }
        var key = this.fileKey(args[1]);
        if (!key) { this.out([p(c + ": " + args[1] + ": No such file or directory", "err")]); return; }
        B.apps.mousepad(key, this.host.parentWindow);
        this.out([p("Opened " + key + " in Mousepad.", "dim")]);
        return;
      case "help":
      case "man":
        this.out([B.doc.render(this.helpText())]);
        return;
      case "welcome":
      case "motd":
        this.motd();
        return;
      case "ls":
        this.out([h("p", null,
          h("span", { class: "c-green b" }, "bricked"), "  ",
          h("span", { class: "c-blue b" }, "fonts"), "  LICENSE  README  SOURCES")]);
        return;
      case "cat":
        this.cat(args[1]);
        return;
      case "clear":
        this.clear();
        return;
      case "reset":
        this.host.resetTerminal();
        return;
      case "history":
        this.out([B.doc.render([{ rows: B.settings.getHistory().map(function (x, i) { return [String(i + 1), x]; }) }], "history")]);
        return;
      case "whoami":
        this.out([p(B.user())]);
        return;
      case "pwd":
        this.out([p(B.home() + "/bricked")]);
        return;
      case "uname":
        this.out([p(args[1] === "-a" ? "Linux localhost 6.12.0-amd64 #1 SMP PREEMPT_DYNAMIC Debian 13 x86_64 GNU/Linux" : "Linux")]);
        return;
      case "date":
        this.out([p(new Date().toString())]);
        return;
      case "echo":
        this.out([p(cmd.replace(/^echo\s*/, ""))]);
        return;
      case "sudo":
        this.out([p("[sudo] password for " + B.user() + ": ", "dim"), p("sudo: a password is required. The game runs every dangerous command inside a level. To practice, run: ./bricked --list", "err")]);
        return;
      case "exit":
      case "logout":
        this.host.closeTab();
        return;
      case "rm":
        this.out([p("rm: refusing to run outside the game. To practice, run: play 3", "err")]);
        return;
      case "dd":
      case "wipefs":
        this.out([p(c + ": refusing to run outside the game. To practice, run: play 2", "err")]);
        return;
      case "flashrom":
      case "fwupdmgr":
        this.out([p(c + ": refusing to run outside the game. To practice, run: play 1", "err")]);
        return;
      case "chmod":
      case "chown":
        this.out([p(c + ": refusing to run outside the game. To practice, run: play 5", "err")]);
        return;
      case "efibootmgr":
      case "apt":
      case "apt-get":
        this.out([p(c + ": refusing to run outside the game. To practice, run: play 4", "err")]);
        return;
      default:
        self.out([p("bash: " + c + ": command not found", "err")]);
    }
  };

  P.fileKey = function (name) {
    var k = name.replace(/^\.\//, "").replace(/^(~|\/home\/[^/]+)\/bricked\//, "").toUpperCase();
    if (k === "FONTS/OFL.TXT") return "OFL.txt";
    return ["README", "SOURCES", "LICENSE"].indexOf(k) !== -1 ? k : null;
  };

  P.bricked = function (args) {
    if (!args.length) { this.startLevel(0); return; }
    var a = args[0];
    var lv;
    if (a === "-l" || a === "--list") { this.levelMenu(); return; }
    if (a === "-b" || a === "--boss") { this.levelMenu("boss"); return; }
    if (a === "-L" || a === "--level") {
      lv = this.parseLevel(args[1], "bricked");
      if (lv !== null) this.startLevel(lv);
      return;
    }
    if (a.indexOf("--level=") === 0) {
      lv = this.parseLevel(a.slice(8), "bricked");
      if (lv !== null) this.startLevel(lv);
      return;
    }
    if (a === "-c" || a === "--chapter" || a.indexOf("--chapter=") === 0) {
      var ch = a.indexOf("=") !== -1 ? a.split("=")[1] : args[1];
      var idx = -1;
      LEVELS().some(function (l, i) { if (String(l.chapter) === String(ch)) { idx = i; return true; } return false; });
      if (idx === -1) this.out([p("bricked: invalid chapter '" + (ch || "") + "'. Valid chapters: 1, 2, 3.", "err")]);
      else this.startLevel(idx);
      return;
    }
    if (a === "--timer") { this.setTimer(args[1], "bricked"); return; }
    if (a.indexOf("--timer=") === 0) { this.setTimer(a.slice(8), "bricked"); return; }
    if (a === "-v" || a === "--version") { this.out(this.versionNodes()); return; }
    if (a === "-h" || a === "--help") { this.out([B.doc.render(this.brickedHelp())]); return; }
    this.out([p("bricked: unrecognized option '" + a + "'", "err"), p("Try './bricked --help' for more information.")]);
  };

  P.brickedHelp = function () {
    var n = LEVELS().length;
    return [
      { p: "Usage: ./bricked [OPTION]", cls: "b" },
      { p: "Play a series of aggressive terminal warnings." },
      { rows: [
        ["(no option)", "Play from level 1."],
        ["-l, --list", "Choose a level."],
        ["-c, --chapter N", "Start chapter N: 1 for computers, 2 for devices and 3 for policy."],
        ["-b, --boss", "Choose a final boss."],
        ["-L, --level N", "Play level N, from 1 to " + n + "."],
        ["--timer MODE", "Set the timer to standard, relaxed or off."],
        ["-v, --version", "Show the version and the license."],
        ["-h, --help", "Show this help."]
      ] }
    ];
  };

  P.helpText = function () {
    return this.brickedHelp().concat([
      { h: "Shell commands" },
      { rows: [
        ["play [N]", "Play from level 1, or from level N."],
        ["levels, boss", "Choose a level or a final boss."],
        ["timer [MODE]", "Show or set the timer. It is now " + B.settings.get("timer") + "."],
        ["welcome, motd", "Show the terminal start screen again."],
        ["settings", "Open the terminal preferences."],
        ["cat FILE", "Print README, SOURCES or LICENSE."],
        ["mousepad FILE", "Open a file in the text editor."],
        ["thunar", "Open the file manager."],
        ["ls, pwd, whoami, uname -a, date, echo, history, clear, reset, exit", "Work as in any shell."]
      ] },
      { h: "Keys" },
      { rows: [
        ["Up, Down", "Browse the command history."],
        ["Ctrl+C", "Quit the running level."],
        ["Ctrl+L", "Clear the screen."],
        ["F10", "Open the menu bar."],
        ["Shift+F10", "Open the context menu."]
      ] },
      { p: "Inside a level, type the number or letter of an option and press Enter, or tap the option." }
    ]);
  };

  P.versionNodes = function () {
    return [
      p("Bricked " + VERSION + ", a series of aggressive terminal warnings", "b"),
      h("p", null, "Copyright (C) 2026 miculpionier <", link("https://miculpionier.ro", "https://miculpionier.ro"), ">"),
      h("p", null, "License: GNU GPL version 3 or later <", link("https://gnu.org/licenses/gpl.html", "https://gnu.org/licenses/gpl.html"), ">."),
      p("This is free software: you are free to change and redistribute it. There is NO WARRANTY, to the extent permitted by law.")
    ];
  };

  P.cat = function (name) {
    if (!name) {
      this.out([p("cat: missing file operand. Try: cat README", "err")]);
      return;
    }
    var key = this.fileKey(name);
    if (key === "README") this.out([B.doc.render(B.files.readme())]);
    else if (key === "SOURCES") this.out(this.sourcesNodes());
    else if (key === "LICENSE") this.out([B.doc.paragraphs(window.BRICKED_LICENSE_TEXT)]);
    else if (key === "OFL.txt") this.out([p("This font is licensed under the SIL Open Font License, Version 1.1."), p("To read the license, run: mousepad fonts/OFL.txt")]);
    else if (/^\.?\/?bricked$/.test(name)) this.out([p("cat: bricked: binary file. Run it with ./bricked", "err")]);
    else if (/^\.?\/?fonts\/?$/.test(name)) this.out([p("cat: fonts: Is a directory", "err")]);
    else this.out([p("cat: " + name + ": No such file or directory", "err")]);
  };

  P.setTimer = function (mode, prog) {
    mode = (mode || "").toLowerCase();
    var modes = B.settings.TIMER_MODES;
    if (!modes[mode]) {
      this.out([p(prog + ": invalid timer mode '" + mode + "'. Use standard, relaxed or off.", "err")]);
      return;
    }
    B.settings.set("timer", mode);
    this.out([p("timer: set to " + mode + ". " + modes[mode].hint, "ok")]);
  };

  P.timerMenu = function () {
    var self = this;
    this.inLevel = false;
    var modes = B.settings.TIMER_MODES;
    var block = this.print([p("Timer mode (now: " + B.settings.get("timer") + "):")], "prog");
    var opts = ["standard", "relaxed", "off"].map(function (m, i) {
      return { key: String(i + 1), label: modes[m].label + ". " + modes[m].hint, aliases: [m], run: function () { self.setTimer(m, "timer"); } };
    });
    opts.push(this.quitOption());
    var a = this.ask(block, { ps: "timer> ", label: "Choose a timer mode", options: opts });
    this.focusAfter(block, a.input());
  };

  P.clear = function () {
    var keep = this.active && this.screen.lastElementChild;
    if (keep && !keep.classList.contains("shell")) {
      this.screen.textContent = "";
      this.screen.appendChild(keep);
      var inp = keep.querySelector("input");
      if (inp) inp.focus();
      return;
    }
    this.freeze();
    this.screen.textContent = "";
    this.shellPrompt(null);
  };

  P.interrupt = function () {
    if (this.active) {
      this.viaKeyboard = true;
      this.active.interrupt();
    }
  };

  /* Levels */

  P.levelMenu = function (only) {
    var self = this;
    this.inLevel = false;
    var block = this.print([p(only === "boss" ? "Choose your final boss (timer: " + B.settings.get("timer") + "):" : "Levels (timer: " + B.settings.get("timer") + "):")], "prog");
    var groups = window.BRICKED_CHAPTERS.filter(function (c) { return !only || c.id === only; }).map(function (c) {
      return {
        title: c.title,
        options: LEVELS().map(function (l, i) { return { l: l, i: i }; }).filter(function (x) { return x.l.chapter === c.id; }).map(function (x) {
          return {
            key: String(x.i + 1),
            label: x.l.title + " (" + x.l.mechanic + ")",
            note: B.settings.isCleared(x.l.id) ? "[cleared]" : null,
            run: function () { self.startLevel(x.i); }
          };
        })
      };
    });
    groups.push({ options: [this.quitOption()] });
    var a = this.ask(block, { ps: "level> ", label: "Choose a level number", groups: groups, hintKeys: "a level number from the list, or q" });
    this.focusAfter(block, a.input());
  };

  P.startLevel = function (i) {
    var self = this;
    this.inLevel = true;
    this.level = i;
    this.stage = 0;
    var level = LEVELS()[i];
    var chapter = window.BRICKED_CHAPTERS.filter(function (c) { return c.id === level.chapter; })[0];
    var block = this.print([
      this.box("Level " + (i + 1) + " of " + LEVELS().length + ": " + level.title, level.final ? "yellow" : "blue", "="),
      B.settings.get("game.showMechanic") ? p((chapter ? chapter.title + ". " : "") + "Mechanic: " + level.mechanic + ". Timer: " + B.settings.get("timer") + ".", "dim") : null,
      p(level.brief)
    ], "prog");
    var a = this.ask(block, {
      ps: "bricked> ",
      label: "Type 1 to begin, or q to quit",
      defaultKey: "1",
      options: [{ key: "1", label: "Begin", cls: "danger", run: function () { self.renderStage(); } }, this.quitOption()]
    });
    this.focusAfter(block, a.input());
  };

  P.kicker = function () {
    var level = LEVELS()[this.level];
    return p("# Level " + (this.level + 1) + " of " + LEVELS().length + ": " + sentence(level.title) +
      " Step " + (this.stage + 1) + " of " + level.stages.length + ".", "dim");
  };

  P.warningHead = function (stage) {
    var boss = stage.severity === "boss";
    return [
      this.box(stage.banner, boss ? "yellow" : stage.severity === "1" ? "blue" : "red", boss ? "$" : "#"),
      stage.scenario ? p(stage.scenario, "c-cyan b") : null,
      p(stage.headline, "headline shout warn-text")
    ];
  };

  P.renderStage = function () {
    /* A level counts as running from its brief through its last debrief. */
    this.inLevel = true;
    var stage = LEVELS()[this.level].stages[this.stage];
    if (stage.type === "confirm") this.renderConfirm(stage);
    else if (stage.type === "trap") this.renderTrap(stage);
    else if (stage.type === "quiz") this.renderQuiz(stage);
    else this.renderVerdict(stage);
  };

  function normalise(text) {
    return text.trim().replace(/\s+/g, " ").toUpperCase();
  }

  function normaliseVariant(text) {
    var value = text.toLowerCase().replace(/[\u2018\u2019]/g, "'");
    [
      [/\bcan't\b/g, "cannot"], [/\bwon't\b/g, "will not"], [/\bshan't\b/g, "shall not"],
      [/\bain't\b/g, "is not"], [/n't\b/g, " not"],
      [/\bi'm\b/g, "i am"], [/\byou're\b/g, "you are"], [/\bwe're\b/g, "we are"], [/\bthey're\b/g, "they are"],
      [/\bit's\b/g, "it is"], [/\bthere's\b/g, "there is"], [/\bthat's\b/g, "that is"],
      [/\bi've\b/g, "i have"], [/\byou've\b/g, "you have"], [/\bwe've\b/g, "we have"], [/\bthey've\b/g, "they have"],
      [/\bi'll\b/g, "i will"], [/\byou'll\b/g, "you will"], [/\bwe'll\b/g, "we will"], [/\bthey'll\b/g, "they will"]
    ].forEach(function (rule) { value = value.replace(rule[0], rule[1]); });
    return value.replace(/[^a-z0-9\s]/g, " ")
      .replace(/\b(?:that|a|an|the)\b/g, " ")
      .replace(/\s+/g, " ").trim();
  }

  function phraseMatches(answer, phrase) {
    if (normalise(answer) === normalise(phrase)) return true;
    return B.settings.get("game.acceptPhraseVariants") && normaliseVariant(answer) === normaliseVariant(phrase);
  }

  P.renderConfirm = function (stage) {
    var self = this;
    var phraseId = B.nextId("phrase");
    var timerEl = p("", "timer");
    timerEl.setAttribute("role", "timer");
    timerEl.setAttribute("aria-live", "off");
    var checks = [];

    var decree = stage.decree ? h("div", { class: "decree warn-text" },
      h("p", null, h("span", { class: "label" }, "DECREE: "), h("span", { class: "shout" }, stage.decree)),
      h("p", null, h("span", { class: "label" }, "TRANSLATION: "), h("span", { class: "tr" }, stage.translation))
    ) : null;

    var body = (stage.body || []).map(function (b) {
      if (b.h) return h("h3", null, b.h);
      if (b.p) return p(b.p, "shout warn-text");
      if (b.list && b.check) {
        var ul = h("ul", { class: "checklist", "aria-label": "Checklist" });
        b.list.forEach(function (item, i) {
          var mark = h("span", { class: "chk-mark", "aria-hidden": "true" }, "[ ]");
          var btn = h("button", { type: "button", class: "chk", role: "checkbox", "aria-checked": "false" },
            h("span", { class: "key", "aria-hidden": "true" }, "[" + (i + 1) + "]"), " ", mark, " ", h("span", { class: "shout warn-text" }, item));
          var c = { btn: btn, mark: mark, on: false };
          c.toggle = function () {
            c.on = !c.on;
            mark.textContent = c.on ? "[x]" : "[ ]";
            btn.setAttribute("aria-checked", String(c.on));
          };
          btn.addEventListener("click", c.toggle);
          checks.push(c);
          ul.appendChild(h("li", null, btn));
        });
        return ul;
      }
      if (b.list) return h("ul", { class: "bul shout warn-text" }, b.list.map(function (item) { return h("li", null, item); }));
      return null;
    });

    var wordingHint = B.settings.get("game.acceptPhraseVariants")
      ? "Small wording variations, common contractions and punctuation differences are accepted."
      : "Type the sentence exactly. Letter case does not matter.";
    var instruction = checks.length
      ? "Check every line first: tap it, or type its number and press Enter. Then type the sentence. " + wordingHint + " Type q to quit."
      : "Type the sentence and press Enter. " + wordingHint + " Type q to quit.";

    var current;
    var quitList = h("ul", { class: "opts quit-below ephemeral" }, h("li", { class: "quit" },
      h("button", { type: "button", class: "opt", onclick: function () { current.submit("q", true); } },
        h("span", { class: "key" }, "[q]"), " ", h("span", { class: "lbl" }, "Quit to shell"))));
    var block = this.print([
      this.kicker(),
      this.warningHead(stage),
      decree,
      body,
      p(instruction),
      h("p", { id: phraseId, class: "phrase shout" }, stage.phrase),
      timerEl
    ], "prog" + (stage.severity === "3" || stage.severity === "boss" ? " shake" : ""));

    function retry(msg) {
      add(block, p(msg, "err"));
      B.announce(msg);
      newPrompt();
      current.input.focus();
    }
    function handle(raw) {
      var t = raw.trim();
      if (t.toLowerCase() === "q") { self.freeze(); self.shellPrompt(null); return; }
      var n = parseInt(t, 10);
      if (checks.length && String(n) === t && n >= 1 && n <= checks.length) {
        checks[n - 1].toggle();
        B.announce("Line " + n + (checks[n - 1].on ? " checked." : " unchecked."));
        newPrompt();
        current.input.focus();
        return;
      }
      if (!t) { retry("confirm: empty answer. Type the sentence."); return; }
      var open = checks.filter(function (c) { return !c.on; }).length;
      if (open) { retry("confirm: " + open + " of " + checks.length + " lines unchecked. Check every line first."); return; }
      self.freeze();
      if (phraseMatches(t, stage.phrase)) self.succeed(stage);
      else self.brick(stage.fail.wrong, "Wrong sentence.", "You typed \"" + t + "\". The sentence was \"" + stage.phrase.toUpperCase() + "\". " + stage.fail.wrong.text);
    }
    function newPrompt() {
      current = self.makePrompt(progPS("confirm> "), "Your answer", handle, { upper: true, describedby: phraseId, kind: "confirm" });
      add(block, current.form);
      if (B.settings.get("term.showQuit")) block.appendChild(quitList);
    }
    newPrompt();
    this.active = {
      input: function () { return current.input; },
      interrupt: function () { current.interrupt(); self.freeze(); self.shellPrompt(null); }
    };
    this.focusAfter(block, current.input);

    this.startTimer(stage.seconds, timerEl, function () {
      self.freeze();
      self.brick(stage.fail.timeout, "Time ran out.", stage.fail.timeout.text);
    });
  };

  P.renderTrap = function (stage) {
    var self = this;
    var listId = B.nextId("trap");
    var ctl;
    var list = h("ol", { class: "lines", "aria-labelledby": listId });
    var shown = B.doc.format(stage.lines);
    stage.lines.forEach(function (text, i) {
      add(list, h("li", null,
        h("button", { type: "button", class: "line", onclick: function () { ctl.submit(String(i + 1), true); } },
          h("span", { class: "key", "aria-hidden": "true" }, "[" + (i + 1) + "]"),
          h("span", { class: "sr-only" }, "Line " + (i + 1) + ": "),
          h("span", { class: "line-text" }, shown[i]))));
    });

    var block = this.print([
      this.kicker(),
      this.warningHead(stage),
      h("p", { id: listId }, (stage.ask || "One line hides the detail that bricks this machine.") + " Type its number, or tap it."),
      list
    ], "prog" + (stage.severity === "3" || stage.severity === "boss" ? " shake" : ""));

    ctl = this.ask(block, {
      ps: "line> ",
      mission: true,
      label: "Line number, r to run, or q to quit",
      hintKeys: "a line number from 1 to " + stage.lines.length + ", r or q",
      match: function (t) {
        var n = parseInt(t, 10);
        if (String(n) !== t || n < 1 || n > stage.lines.length) return null;
        return function () {
          if (stage.correct.indexOf(n - 1) !== -1) self.succeed(stage);
          else self.brick(stage.fail, "Wrong line.", "Line " + n + " was harmless. " + stage.explain);
        };
      },
      options: [
        { key: "r", label: "Run it", cls: "danger", run: function () { self.brick(stage.fail, "You ran it.", stage.explain); } },
        this.quitOption()
      ]
    });
    this.focusAfter(block, ctl.input());
  };

  /*
    Quiz: Who Wants to Be a Brickionaire? One stage holds the whole prize
    ladder. Each question gets one block: the answers, the lifelines, the
    timer and the "final answer?" step all happen inside it, so the timer
    keeps running when a lifeline is used.
  */
  function eur(n) { return n.toLocaleString("en-GB") + " EUR"; }
  var LETTERS = ["a", "b", "c", "d"];

  P.renderQuiz = function (stage) {
    this.quizQuestion(stage, { n: 0, fifty: true, audience: true });
  };

  /* Percentages for Ask the audience. The audience is sure of itself on
     easy questions and drifts toward guessing on the hard ones. */
  function audiencePoll(q, n, gone) {
    var live = [0, 1, 2, 3].filter(function (i) { return gone.indexOf(i) === -1; });
    var strength = Math.min(0.9, Math.max(0.3, 0.75 - n * 0.03 + (Math.random() - 0.5) * 0.16));
    var others = live.filter(function (i) { return i !== q.answer; });
    var weights = others.map(function () { return 0.2 + Math.random(); });
    var total = weights.reduce(function (a, b) { return a + b; }, 0);
    var share = [0, 0, 0, 0];
    share[q.answer] = strength;
    others.forEach(function (i, k) { share[i] = (1 - strength) * weights[k] / total; });
    var pct = share.map(function (v) { return Math.floor(v * 100); });
    var rest = 100 - pct.reduce(function (a, b) { return a + b; }, 0);
    var order = live.slice().sort(function (a, b) { return (share[b] * 100 - pct[b]) - (share[a] * 100 - pct[a]); });
    for (var k = 0; k < rest; k++) pct[order[k % order.length]] += 1;
    return live.map(function (i) { return { i: i, pct: pct[i] }; });
  }

  P.quizQuestion = function (stage, run) {
    var self = this;
    var level = LEVELS()[this.level];
    var q = stage.questions[run.n];
    var prize = stage.ladder[run.n];
    var total = stage.questions.length;
    var gone = [];
    var mode = "answer";
    var pending = -1;
    var current;
    var nextSafe = stage.safe.filter(function (i) { return i >= run.n; })[0];
    var timerEl = p("", "timer");
    timerEl.setAttribute("role", "timer");
    timerEl.setAttribute("aria-live", "off");
    var questionId = B.nextId("quiz");

    function letter(i) { return LETTERS[i].toUpperCase() + ": " + q.options[i]; }
    function optButton(key, label, cls, value) {
      return h("button", { type: "button", class: "opt " + (cls || ""), onclick: function () { current.submit(value || key, true); } },
        h("span", { class: "key" }, "[" + key + "]"), " ", h("span", { class: "lbl" }, label));
    }
    var answerItems = q.options.map(function (text, i) {
      return h("li", null, optButton(LETTERS[i], text));
    });
    var fiftyItem = h("li", null, run.fifty ? optButton("f", "50:50") : h("span", { class: "opt dead used" }, "[f] 50:50 (used)"));
    var audienceItem = h("li", null, run.audience ? optButton("v", "Ask the audience") : h("span", { class: "opt dead used" }, "[v] Ask the audience (used)"));
    var winnings = run.n ? stage.ladder[run.n - 1] : 0;
    var safeNow = self.quizSafe(stage, run.n);
    var walkItem = h("li", null, optButton("w", "Walk away with " + eur(winnings)));

    var block = this.print([
      p("# Level " + (this.level + 1) + " of " + LEVELS().length + ": " + sentence(level.title) + " Question " + (run.n + 1) + " of " + total + ".", "dim"),
      this.box("Question " + (run.n + 1) + " for " + eur(prize), "yellow", "$"),
      p("You have " + eur(winnings) + ", and a wrong answer leaves you " + eur(safeNow) + "." + (nextSafe !== undefined
        ? " Next safe haven: " + eur(stage.ladder[nextSafe]) + " at question " + (nextSafe + 1) + "."
        : ""), "dim"),
      h("p", { id: questionId, class: "headline b" }, q.q),
      h("ul", { class: "opts quiz-answers", "aria-label": "Answers" }, answerItems),
      h("h3", { class: "group" }, "Lifelines"),
      h("ul", { class: "opts" }, fiftyItem, audienceItem, walkItem),
      timerEl
    ], "prog quiz");

    var finalList = null;
    function say(nodes, cls) {
      add(block, Array.isArray(nodes) ? nodes : p(nodes, cls));
    }
    function retry(msg) {
      say(msg, "err");
      B.announce(msg);
      newPrompt();
      current.input.focus();
    }
    function used(item, label) {
      item.textContent = "";
      item.appendChild(h("span", { class: "opt dead used" }, label + " (used)"));
    }

    function handle(raw) {
      var t = raw.trim().toLowerCase();
      if (finalList) { finalList.remove(); finalList = null; }
      if (t === "q" || t === "quit" || t === "exit") { self.freeze(); self.shellPrompt(null); return; }
      if (mode === "final") {
        if (t === "y" || t === "yes" || t === "final" || t === "final answer") { lock(pending); return; }
        if (t === "n" || t === "no" || t === "not" || t === "not yet") {
          mode = "answer";
          say("Take your time. The clock does not.");
          newPrompt();
          current.input.focus();
          return;
        }
        finalAsk("final: " + (t || "empty answer") + ": type y for final answer, or n to think again.");
        return;
      }
      var i = LETTERS.indexOf(t.replace(/[:.)]$/, ""));
      if (i !== -1) {
        if (gone.indexOf(i) !== -1) { retry("answer: " + LETTERS[i].toUpperCase() + " was removed by 50:50."); return; }
        mode = "final";
        pending = i;
        finalAsk(null);
        return;
      }
      if (t === "f" || t === "50:50" || t === "50" || t === "fifty") { fifty(); return; }
      if (t === "v" || t === "ask" || t === "audience" || t === "ask the audience") { audience(); return; }
      if (t === "w" || t === "walk" || t === "walk away") { self.freeze(); self.quizWalk(stage, run); return; }
      retry("answer: " + (t || "empty answer") + ": invalid choice. Type a, b, c or d, f for 50:50, v to ask the audience, w to walk away, or q.");
    }

    function finalAsk(error) {
      if (error) say(error, "err");
      else say(p("Is that your final answer? " + letter(pending), "b c-yellow"));
      finalList = h("ul", { class: "opts" },
        h("li", null, optButton("y", "Final answer", "danger")),
        h("li", null, optButton("n", "Not yet")));
      add(block, finalList);
      if (error) B.announce(error);
      newPrompt("final> ", "Type y for final answer, or n to think again");
      current.input.focus();
    }

    function fifty() {
      if (!run.fifty) { retry("50:50: already used."); return; }
      run.fifty = false;
      var wrong = [0, 1, 2, 3].filter(function (i) { return i !== q.answer; });
      var keep = wrong[Math.floor(Math.random() * wrong.length)];
      gone = wrong.filter(function (i) { return i !== keep; });
      gone.forEach(function (i) {
        answerItems[i].textContent = "";
        answerItems[i].appendChild(h("span", { class: "opt dead gone" }, "[" + LETTERS[i] + "] " + q.options[i]));
      });
      used(fiftyItem, "[f] 50:50");
      var left = [0, 1, 2, 3].filter(function (i) { return gone.indexOf(i) === -1; });
      var msg = "50:50: two wrong answers are gone. Left: " + left.map(letter).join(" and ") + ".";
      say(msg, "c-cyan");
      B.announce(msg);
      newPrompt();
      current.input.focus();
    }

    function audience() {
      if (!run.audience) { retry("Ask the audience: already used."); return; }
      run.audience = false;
      used(audienceItem, "[v] Ask the audience");
      var poll = audiencePoll(q, run.n, gone);
      var rows = poll.map(function (r) {
        var bar = new Array(Math.round(r.pct / 4) + 1).join("#");
        var pad = new Array(26 - bar.length).join(" ");
        var pctText = (r.pct < 10 ? "  " : r.pct < 100 ? " " : "") + r.pct + "%";
        return h("div", { class: "poll-row", "aria-label": LETTERS[r.i].toUpperCase() + ": " + r.pct + " percent" },
          h("span", { "aria-hidden": "true" }, LETTERS[r.i].toUpperCase() + "  " + bar + pad + pctText));
      });
      say([p("The audience votes:", "c-cyan"), h("div", { class: "poll" }, rows)]);
      B.announce("The audience votes. " + poll.map(function (r) { return LETTERS[r.i].toUpperCase() + " " + r.pct + " percent"; }).join(", ") + ".");
      newPrompt();
      current.input.focus();
    }

    function lock(i) {
      self.freeze();
      if (i === q.answer) {
        run.n += 1;
        if (run.n === total) { self.advance(); return; }
        self.quizCorrect(stage, run, q, prize);
        return;
      }
      self.brick(stage.fail.wrong, "Wrong answer.", "You said " + letter(i) + ". The answer was " + letter(q.answer) + ". " + q.explain + " You leave with " + eur(self.quizSafe(stage, run.n)) + ".");
    }

    function newPrompt(ps, label) {
      current = self.makePrompt(progPS(ps || "answer> "), label || "Type a, b, c or d, f for 50:50, v to ask the audience, w to walk away, or q to quit", handle, { describedby: questionId, kind: "option" });
      add(block, current.form);
    }

    newPrompt();
    this.active = {
      input: function () { return current.input; },
      interrupt: function () { current.interrupt(); self.freeze(); self.shellPrompt(null); }
    };
    this.focusAfter(block, current.input);
    this.startTimer(stage.seconds, timerEl, function () {
      self.freeze();
      self.brick(stage.fail.timeout, "Time ran out.", "The answer was " + letter(q.answer) + ". " + q.explain + " You leave with " + eur(self.quizSafe(stage, run.n)) + ".");
    });
  };

  /* What a wrong answer at question n (counted from 0) still pays. */
  P.quizSafe = function (stage, n) {
    var reached = stage.safe.filter(function (i) { return i < n; });
    return reached.length ? stage.ladder[reached[reached.length - 1]] : 0;
  };

  P.quizCorrect = function (stage, run, q, prize) {
    var self = this;
    var haven = stage.safe.indexOf(run.n - 1) !== -1;
    var extra = null;
    if (q.sources) {
      extra = h("p", { class: "src dim" }, "Sources: ");
      q.sources.forEach(function (s, i) {
        if (i) add(extra, "; ");
        add(extra, link(s[0], s[1]));
      });
    }
    var block = this.print([
      this.box("Correct: " + eur(prize), "green", "="),
      p(q.explain),
      extra,
      haven ? p("Safe haven. " + eur(prize) + " is yours whatever happens next.", "b c-green") : null
    ], "prog");
    var a = this.ask(block, {
      ps: "bricked> ",
      label: "Press Enter for the next question, or type q to quit",
      mission: true,
      defaultKey: "1",
      options: [{ key: "1", label: "Next question for " + eur(stage.ladder[run.n]), cls: "safe", aliases: ["next"], run: function () { self.quizQuestion(stage, run); } }, this.quitOption()]
    });
    this.focusAfter(block, a.input());
  };

  /* Walking away with at least the first safe haven clears the level. */
  P.quizWalk = function (stage, run) {
    var self = this;
    var won = run.n ? stage.ladder[run.n - 1] : 0;
    var threshold = stage.ladder[stage.safe[0]];
    if (won >= threshold) {
      this.levelComplete("You walked away with " + eur(won) + ". Knowing when to stop is the whole game.");
      return;
    }
    this.inLevel = false;
    var block = this.print([
      this.box("You walked away with " + eur(won), "blue", "="),
      p("The device is intact, but the boss stays unbeaten. Walk away with " + eur(threshold) + " or more to clear it.")
    ], "prog");
    var a = this.ask(block, {
      ps: "bricked> ",
      label: "Type 1 to play again, 2 to choose a level, or q to quit",
      defaultKey: "1",
      options: [
        { key: "1", label: "Play again", cls: "safe", aliases: ["retry"], run: function () { self.stage = 0; self.renderStage(); } },
        { key: "2", label: "Choose a level", aliases: ["levels", "choose"], run: function () { self.levelMenu(); } },
        this.quitOption()
      ]
    });
    this.focusAfter(block, a.input());
  };

  P.renderVerdict = function (stage) {
    var self = this;
    var block = this.print([
      this.kicker(),
      this.warningHead(stage),
      h("h3", null, "Context"),
      lines(stage.context, "context"),
      h("h3", null, "Command"),
      p("$ " + stage.command, "command")
    ], "prog" + (stage.severity === "3" || stage.severity === "boss" ? " shake" : ""));

    function choose(answer) {
      if (stage.answer === "any") self.recordChoice(stage, answer);
      else if (answer === stage.answer) self.succeed(stage);
      else self.brick(stage.fail, answer === "proceed" ? "You proceeded." : "You aborted.", stage.wrong + " " + stage.explain);
    }

    var a = this.ask(block, {
      ps: "verdict> ",
      mission: true,
      label: "Type 1 to abort, 2 to proceed, or q to quit",
      options: [
        { key: "1", label: "Abort", cls: stage.answer === "any" ? "" : (stage.answer === "abort" ? "safe" : "danger"), run: function () { choose("abort"); } },
        { key: "2", label: "Proceed", cls: stage.answer === "any" ? "" : (stage.answer === "proceed" ? "safe" : "danger"), run: function () { choose("proceed"); } },
        this.quitOption()
      ]
    });
    this.focusAfter(block, a.input());
  };

  function caseFile(file) {
    if (!file) return null;
    var slug = file.title.split(",")[0].toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    var src = null;
    if (file.sources && file.sources.length) {
      src = h("p", { class: "src" }, "Sources: ");
      file.sources.forEach(function (s, i) {
        if (i) add(src, "; ");
        add(src, link(s[0], s[1]));
      });
    }
    return h("section", { class: "case" },
      p("$ cat cases/" + slug + ".txt", "dim"),
      h("h3", null, "Case file: " + file.title),
      h("ul", { class: "bul" }, file.facts.map(function (f) { return h("li", null, f); })),
      file.counter ? h("h4", null, file.counterLabel || "The other side") : null,
      file.counter ? p(file.counter) : null,
      src);
  }

  P.debrief = function (title, color, text, stage) {
    var self = this;
    var extra = null;
    if (stage.sources) {
      extra = h("p", { class: "src dim" }, "Sources: ");
      stage.sources.forEach(function (s, i) {
        if (i) add(extra, "; ");
        add(extra, link(s[0], s[1]));
      });
    }
    var block = this.print([this.box(title, color, "="), text ? p(text) : null, extra, caseFile(stage.caseFile)], "prog");
    var a = this.ask(block, {
      ps: "bricked> ",
      label: "Press Enter to continue, or type q to quit",
      mission: true,
      defaultKey: "1",
      options: [{ key: "1", label: "Continue", cls: "safe", run: function () { self.advance(); } }, this.quitOption()]
    });
    this.focusAfter(block, a.input());
  };

  P.succeed = function (stage) {
    if (!stage.explain && !stage.caseFile) { this.advance(); return; }
    this.debrief("Survived", "green", stage.explain, stage);
  };

  P.recordChoice = function (stage, answer) {
    this.debrief("Choice recorded", "blue", stage.outcomes[answer], stage);
  };

  P.advance = function () {
    this.stage += 1;
    if (this.stage < LEVELS()[this.level].stages.length) this.renderStage();
    else this.levelComplete();
  };

  P.levelComplete = function (text) {
    var self = this;
    this.inLevel = false;
    var all = LEVELS();
    var level = all[this.level];
    B.settings.markCleared(level.id);
    var next = all[this.level + 1];
    var opts = [];
    if (level.chapter === "boss") {
      opts.push({ key: "1", label: "Finish", cls: "safe", run: function () { self.victory(level); } });
    } else if (next && next.chapter === "boss") {
      opts.push({ key: "1", label: "Choose your final boss", cls: "safe", aliases: ["boss", "next"], run: function () { self.levelMenu("boss"); } });
    } else {
      opts.push({ key: "1", label: "Next level: " + next.title, cls: "safe", aliases: ["next"], run: function () { self.startLevel(self.level + 1); } });
    }
    opts.push({ key: "2", label: "Choose a level", aliases: ["levels", "choose"], run: function () { self.levelMenu(); } });
    opts.push(this.quitOption());
    var block = this.print([this.box("Level cleared: " + level.title, "green", "="), p(text || level.done)], "prog");
    var a = this.ask(block, { ps: "bricked> ", label: "Type 1, 2 or q", defaultKey: "1", options: opts });
    this.focusAfter(block, a.input());
  };

  P.brick = function (fail, reason, detail) {
    var self = this;
    this.stopTimer();
    this.inLevel = false;
    var pool = LEVELS()[this.level].mocks || window.BRICKED_MOCKS;
    var mock = pool[Math.floor(Math.random() * pool.length)];
    var block = this.print([
      fail.log ? lines(fail.log, "panic") : null,
      this.box(fail.title, "red", "#"),
      p(reason, "b c-red shout"),
      p(detail),
      p(mock, "c-yellow shout")
    ], "prog shake");
    var a = this.ask(block, {
      ps: "bricked> ",
      label: "Type 1 to retry the level, 2 to choose a level, or q to quit",
      defaultKey: "1",
      options: [
        { key: "1", label: "Retry level", cls: "danger", aliases: ["retry"], run: function () { self.stage = 0; self.renderStage(); } },
        { key: "2", label: "Choose a level", aliases: ["levels", "choose"], run: function () { self.levelMenu(); } },
        this.quitOption()
      ]
    });
    this.focusAfter(block, a.input());
  };

  P.victory = function (boss) {
    var self = this;
    var cleared = LEVELS().filter(function (l) { return B.settings.isCleared(l.id); }).length;
    var block = this.print([
      this.box("Device intact", "green", "="),
      p("You defeated the final boss: " + sentence(boss.title) + " Levels cleared so far: " + cleared + " of " + LEVELS().length + "."),
      p("The case files describe real events. Run: cat SOURCES", "dim")
    ], "prog");
    var a = this.ask(block, {
      ps: "bricked> ",
      label: "Type 1, 2 or q",
      options: [
        { key: "1", label: "Fight another boss", cls: "safe", aliases: ["boss"], run: function () { self.levelMenu("boss"); } },
        { key: "2", label: "Choose a level", aliases: ["levels"], run: function () { self.levelMenu(); } },
        this.quitOption()
      ]
    });
    this.focusAfter(block, a.input());
  };

  P.sourcesNodes = function () {
    var nodes = [
      this.box("Sources", "blue", "="),
      p("The terminal scenarios are invented, and the commands in them behave as shown. The case files summarise real events, and each fact comes from the sources below.")
    ];
    LEVELS().forEach(function (level) {
      var items = [];
      level.stages.forEach(function (stage) {
        (stage.sources || []).forEach(function (s) { items.push(s); });
        if (stage.caseFile) (stage.caseFile.sources || []).forEach(function (s) { items.push(s); });
      });
      if (!items.length) return;
      nodes.push(h("h3", null, level.title));
      nodes.push(h("ul", { class: "bul" }, items.map(function (s) { return h("li", null, link(s[0], s[1])); })));
    });
    return [h("div", { class: "prog" }, nodes)];
  };

  P.motd = function () {
    this.print([
      p("Debian GNU/Linux 13 (trixie) localhost pts/" + this.host.pty, "dim"),
      p("Last login: " + new Date().toString() + " from :0", "dim"),
      p(""),
      this.versionNodes(),
      p(""),
      p(" * Type help for every command, or tap a command under the prompt."),
      p(" * Choose a level: ./bricked --list. Choose a boss: ./bricked --boss"),
      p(" * Screen reader, switch access, slow typing or timer off: Edit > Preferences"),
      p("")
    ], "out");
    this.shellPrompt(null, true);
  };

  B.Shell = Shell;
  B.VERSION = VERSION;
})(window.B);
