/*
  Bricked: a series of aggressive terminal warnings
  Copyright (C) 2026 miculpionier <https://miculpionier.ro>
  SPDX-License-Identifier: GPL-3.0-or-later

  About System > More Information > Brick this system. The game system
  shuts down with a systemd log, reboots through a firmware splash and GRUB
  into a firmware tool drawn like debian-installer (cdebconf on newt), erases
  its own firmware, fails to boot, restores itself from a backup flash and
  boots back to the LightDM greeter. The desktop is removed when the sequence
  starts. Nothing here touches the real computer.
*/

(function (B) {
  "use strict";

  var h = B.h;
  var KERNEL = "6.12.48+deb13-amd64";
  var GRUB_VERSION = "2.12-9";
  var DEBIAN = "Debian GNU/Linux";
  var TOOL = "Bricked firmware maintenance";
  var GRUB_ENTRIES = [DEBIAN, TOOL, "UEFI Firmware Settings"];
  var NEWT_HELP = "<Tab> moves; <Space> selects; <Enter> activates buttons";

  var running = null;

  function brickSystem() {
    if (running) return;
    var alive = true;
    var timers = [];
    var keyHandler = null;
    var escOwned = false;
    /* Keep the original page nodes intact so the recovered system can return
       to the desktop after the login greeter. */
    var savedPage = document.createDocumentFragment();
    var root = h("div", { class: "brick", role: "dialog", "aria-modal": "true", "aria-label": "Restarting the game system", tabindex: "-1" });

    /* Timing */

    function sleep(ms) {
      return new Promise(function (resolve) {
        timers.push(window.setTimeout(function () { if (alive) resolve(); }, ms));
      });
    }

    /* Keyboard input stays inside the firmware sequence; the removed desktop
       cannot receive shortcuts or focus. */
    function onKeyDown(e) {
      if (!alive) return;
      if (e.key === "Escape" && !escOwned) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }
      var wantsCtrl = keyHandler && keyHandler.ctrlKeys && e.ctrlKey && !e.altKey && !e.metaKey &&
        keyHandler.ctrlKeys.indexOf(e.key.toLowerCase()) !== -1;
      if (isShortcut(e) && !wantsCtrl) return;
      var handled = keyHandler ? keyHandler(e) : false;
      if (handled) e.preventDefault();
      else if (e.key === "Tab") e.preventDefault();
      e.stopPropagation();
    }

    function finish() {
      alive = false;
      running = null;
      timers.forEach(function (t) { window.clearTimeout(t); });
      document.removeEventListener("keydown", onKeyDown, true);
      root.remove();
      document.body.appendChild(savedPage);
    }

    function show(node, label) {
      root.textContent = "";
      root.appendChild(node);
      keyHandler = null;
      escOwned = false;
      if (label) root.setAttribute("aria-label", label);
      if (!root.contains(document.activeElement)) root.focus({ preventScroll: true });
    }

    /* Modifier keys and shortcuts such as Ctrl+C belong to the browser, so
       text on these screens can be selected and copied. */
    function isShortcut(e) {
      return e.ctrlKey || e.metaKey || e.altKey || ["Control", "Shift", "Alt", "Meta", "AltGraph", "CapsLock", "OS"].indexOf(e.key) !== -1;
    }

    function waitKey(test) {
      return new Promise(function (resolve) {
        keyHandler = function (e) {
          if (test && !test(e)) return false;
          keyHandler = null;
          resolve(e);
          return true;
        };
      });
    }

    /* Text console */

    function uptime() {
      var t = performance.now() / 1000;
      var s = Math.floor(t);
      var us = String(Math.floor((t - s) * 1e6));
      while (us.length < 6) us = "0" + us;
      var ss = String(s);
      while (ss.length < 5) ss = " " + ss;
      return "[" + ss + "." + us + "] ";
    }

    function consoleScreen(label) {
      var log = h("div", { class: "vt-log", "aria-hidden": "true" });
      show(h("div", { class: "vt vt-console" }, log), label);
      return log;
    }

    /* "ok" lines get the green systemd status, "-" lines the indent of a
       job in progress, "k" lines a kernel timestamp. */
    function print(log, kind, text) {
      var row = h("div", { class: "vt-row" });
      if (kind === "ok") row.append("[", h("span", { class: "vt-ok" }, "  OK  "), "] " + text);
      else if (kind === "-") row.append("         " + text);
      else if (kind === "k") row.append(uptime() + text);
      else row.append(text);
      log.appendChild(row);
      /* The console fills from the top and scrolls once the screen is full. */
      while (log.children.length > 1 && log.scrollHeight > log.clientHeight) log.removeChild(log.firstChild);
      return row;
    }

    async function scroll(log, lines, ms) {
      for (var i = 0; i < lines.length; i++) {
        print(log, lines[i][0], lines[i][1]);
        await sleep(ms + Math.random() * ms);
      }
    }

    function cursor(log) {
      return log.appendChild(h("div", { class: "vt-row" }, h("span", { class: "vt-cursor" }, "_")));
    }

    /* Stage 1: systemd shuts the session down */

    async function shutdown() {
      var user = B.user();
      var log = consoleScreen("System shutdown");
      B.announce("The game system is shutting down.");
      await sleep(500);
      await scroll(log, [
        ["-", "Stopping session-2.scope - Session 2 of User " + user + "..."],
        ["-", "Stopping lightdm.service - Light Display Manager..."],
        ["-", "Stopping user@1000.service - User Manager for UID 1000..."],
        ["ok", "Stopped lightdm.service - Light Display Manager."],
        ["ok", "Stopped session-2.scope - Session 2 of User " + user + "."],
        ["ok", "Stopped user@1000.service - User Manager for UID 1000."],
        ["ok", "Removed slice user-1000.slice - User Slice of UID 1000."],
        ["ok", "Stopped target graphical.target - Graphical Interface."],
        ["ok", "Stopped target multi-user.target - Multi-User System."],
        ["-", "Stopping bricked-session.service - Bricked Session Host..."],
        ["-", "Stopping NetworkManager.service - Network Manager..."],
        ["ok", "Stopped bricked-session.service - Bricked Session Host."],
        ["ok", "Stopped NetworkManager.service - Network Manager."],
        ["ok", "Stopped target network.target - Network."],
        ["ok", "Stopped systemd-logind.service - User Login Management."],
        ["ok", "Stopped target local-fs.target - Local File Systems."],
        ["-", "Unmounting boot-efi.mount - /boot/efi..."],
        ["-", "Unmounting home.mount - /home..."],
        ["ok", "Unmounted boot-efi.mount - /boot/efi."],
        ["ok", "Unmounted home.mount - /home."],
        ["ok", "Reached target umount.target - Unmount All Filesystems."],
        ["ok", "Reached target shutdown.target - System Shutdown."],
        ["ok", "Reached target final.target - Late Shutdown Services."],
        ["ok", "Finished systemd-reboot.service - System Reboot."],
        ["ok", "Reached target reboot.target - System Reboot."],
        ["k", "systemd-shutdown[1]: Syncing filesystems and block devices."],
        ["k", "systemd-shutdown[1]: Sending SIGTERM to remaining processes..."],
        ["k", "systemd-shutdown[1]: Rebooting."],
        ["k", "reboot: Restarting system"]
      ], 30);
      await sleep(400);
    }

    /* Stage 2: firmware splash. F2 opens Setup and F8 the boot menu;
       browsers reserve F1, F3, F5, F6, F7 and F9 to F12 for themselves,
       so the firmware screens use only F2, F4 and F8.
       both key names can be tapped too. Resolves with "grub" to go on to
       GRUB, or with the index of the entry chosen in the boot menu. */
    async function post(seconds) {
      var pick = null;
      var keys = h("div", { class: "post-keys" });
      function key(name, what) {
        return h("button", { type: "button", class: "post-key", onclick: function () { choose(what); } }, name);
      }
      var choose = function () {};
      keys.append(
        h("span", null, "Press ", key("F2", "setup"), " to enter Setup"),
        h("span", null, "Press ", key("F8", "menu"), " for the Boot Menu"));
      show(h("div", { class: "vt vt-post" },
        h("div", { class: "post-logo", "aria-hidden": "true" }, "BRICKED"),
        h("div", { class: "post-sub" }, "Game System firmware 13.0"),
        keys), "Firmware start screen");
      B.announce("Firmware start screen. Press F2 for Setup or F8 for the boot menu.");
      pick = await Promise.race([
        sleep(seconds * 1000).then(function () { return null; }),
        new Promise(function (resolve) {
          choose = resolve;
          keyHandler = function (e) {
            if (e.key === "F2") { resolve("setup"); return true; }
            if (e.key === "F8") { resolve("menu"); return true; }
            return false;
          };
        })
      ]);
      keyHandler = null;
      choose = function () {};
      if (pick) {
        keys.textContent = pick === "setup" ? "Entering Setup..." : "Entering Boot Menu...";
        B.announce(keys.textContent);
        await sleep(900);
        var result = "grub";
        if (pick === "setup") await setup();
        else {
          result = await bootMenu();
          if (result === "setup") { await setup(); result = "grub"; }
        }
        show(h("div", { class: "vt vt-console" }), "Starting");
        await sleep(400);
        return result;
      }
      show(h("div", { class: "vt vt-console" }), "Starting");
      await sleep(250);
      return "grub";
    }

    /* Firmware popups, shared by Setup and the boot menu. buttons are
       labels; resolves with the index of the button used, or -1 for Esc. */
    function firmwarePopup(host, title, text, buttons, def) {
      return new Promise(function (resolve) {
        var selected = def || 0;
        var els = buttons.map(function (label, i) {
          return h("button", { type: "button", class: "fw-button", onclick: function () { close(i); } }, label);
        });
        var box = h("div", { class: "fw-popup", role: "alertdialog", "aria-label": title },
          h("div", { class: "fw-popup-title" }, title),
          (Array.isArray(text) ? text : [text]).map(function (t) { return h("p", null, t); }),
          h("div", { class: "fw-popup-buttons" }, els));
        var shade = h("div", { class: "fw-shade" }, box);
        host.appendChild(shade);
        var saved = keyHandler;
        var savedEsc = escOwned;
        function paint() { els.forEach(function (el, k) { el.classList.toggle("selected", k === selected); }); }
        function close(i) {
          shade.remove();
          keyHandler = saved;
          escOwned = savedEsc;
          resolve(i);
        }
        escOwned = true;
        keyHandler = function (e) {
          if (e.key === "Escape") { close(-1); return true; }
          if (e.key === "ArrowLeft" || e.key === "ArrowUp" || (e.key === "Tab" && e.shiftKey)) { selected = (selected - 1 + els.length) % els.length; paint(); return true; }
          if (e.key === "ArrowRight" || e.key === "ArrowDown" || e.key === "Tab") { selected = (selected + 1) % els.length; paint(); return true; }
          if (e.key === "Enter" || e.key === " ") { close(selected); return true; }
          return true;
        };
        paint();
        B.announce(title + ". " + (Array.isArray(text) ? text.join(" ") : text) + " " + buttons.join(", ") + ".");
      });
    }

    /* Setup: a read-only firmware setup utility in the classic blue and
       grey style. Every setting can be looked at and none can be changed. */
    function setup(options) {
      options = options || {};
      return new Promise(function (resolve) {
        var READ_ONLY = [
          "This setting is read-only.",
          "Settings on this computer are locked so that no one can change them by accident.",
          "Many people who use a computer have never seen these screens, and a single wrong change in here can stop the computer from starting."
        ];
        var cores = navigator.hardwareConcurrency ? String(navigator.hardwareConcurrency) : "Not reported";
        var memory = navigator.deviceMemory ? navigator.deviceMemory + " GB or more" : "Not reported";
        function two(n) { return (n < 10 ? "0" : "") + n; }
        function date() {
          var d = new Date();
          return "[" + ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][d.getDay()] + " " + d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate()) + "]";
        }
        function time() {
          var d = new Date();
          return "[" + two(d.getHours()) + ":" + two(d.getMinutes()) + ":" + two(d.getSeconds()) + "]";
        }
        function setting(label, value, help) { return { label: label, value: value, help: help, sel: true }; }
        var tabs = [
          { name: "Main", rows: [
            { h: "Firmware Information" },
            { label: "Firmware Vendor", value: "Bricked Game System" },
            { label: "Firmware Version", value: "13.0" },
            { label: "Build Date", value: "2026-11-02" },
            { label: "Access Level", value: "Read-only" },
            { h: "Processor and Memory" },
            { label: "Logical Processors", value: cores },
            { label: "Total Memory", value: memory },
            { h: "" },
            setting("System Date", date, "Set the date. The clock comes from the computer running your browser."),
            setting("System Time", time, "Set the time. Use Tab to move between hours, minutes and seconds.")
          ] },
          { name: "Advanced", rows: [
            { h: "CPU Configuration" },
            setting("Hyper-Threading", "[Enabled]", "Runs two threads on each processor core."),
            setting("Virtualization Technology", "[Enabled]", "Lets virtual machines use the processor's hardware support."),
            { h: "Storage Configuration" },
            setting("SATA Mode", "[AHCI]", "AHCI is the mode Linux expects. Changing it after installation can stop the system from finding its disk."),
            { label: "NVMe Device 1", value: "Samsung SSD 980, 476.9 GB" },
            { h: "USB Configuration" },
            setting("Legacy USB Support", "[Enabled]", "Lets USB keyboards work before the operating system starts."),
            setting("Wake on LAN", "[Disabled]", "Lets a network packet switch the computer on.")
          ] },
          { name: "Boot", rows: [
            { h: "Boot Configuration" },
            setting("Boot Mode", "[UEFI]", "Starts operating systems through UEFI boot entries."),
            setting("Fast Boot", "[Disabled]", "Skips some hardware checks at start. Disabled, so the F2 and F8 keys keep working."),
            setting("Boot Timeout", "[3]", "Seconds to wait for a key before booting."),
            { h: "Boot Option Priorities" },
            setting("Boot Option #1", "[debian]", "The first entry the firmware tries."),
            setting("Boot Option #2", "[UEFI: USB Stick]", "The second entry the firmware tries.")
          ] },
          { name: "Security", rows: [
            { h: "Passwords" },
            setting("Administrator Password", "[Not installed]", "Protects Setup with a password."),
            setting("User Password", "[Not installed]", "Asks for a password before every boot."),
            { h: "Platform Security" },
            setting("Secure Boot", "[Enabled]", "Starts only boot loaders signed with a trusted key."),
            setting("TPM Device", "[Enabled]", "The security chip that holds disk encryption keys and measures the boot."),
            setting("Settings Lock", "[Enabled]", "Keeps every setting read-only. It cannot be switched off from Setup.")
          ] },
          { name: "Save & Exit", rows: [
            { h: "Save Options" },
            { label: "Save Changes and Exit", act: "save", sel: true, help: "Saves the changes and continues the boot." },
            { label: "Discard Changes and Exit", act: "exit", sel: true, help: "Leaves Setup without saving and continues the boot." },
            { label: "Restore Defaults", act: "defaults", sel: true, help: "Loads the default value of every setting." }
          ] }
        ];
        var tab = 0;
        var item = 0;
        var busy = false;
        var screen = h("div", { class: "vt vt-setup" });
        show(screen, "Setup Utility");
        escOwned = true;

        function selectable() { return tabs[tab].rows.filter(function (r) { return r.sel; }); }
        function val(r) { return typeof r.value === "function" ? r.value() : r.value; }
        function current() { return selectable()[item]; }

        function render() {
          screen.textContent = "";
          var tabEls = tabs.map(function (t, i) {
            return h("button", { type: "button", class: "su-tab" + (i === tab ? " selected" : ""), onclick: function () { if (!busy) { tab = i; item = 0; render(); announce(); } } }, t.name);
          });
          var sel = current();
          var rows = tabs[tab].rows.map(function (r) {
            if (r.h !== undefined) return h("div", { class: "su-row su-heading" }, r.h || null);
            var on = r === sel;
            var cls = "su-row" + (r.sel ? " su-item" : " su-info") + (on ? " selected" : "");
            var el = h("div", { class: cls },
              h("span", { class: "su-label" }, r.label),
              r.act ? null : h("span", { class: "su-value" }, val(r)));
            if (r.sel) el.addEventListener("click", function () {
              if (busy) return;
              if (current() === r) activate();
              else { item = selectable().indexOf(r); render(); announce(); }
            });
            return el;
          });
          screen.append(
            h("div", { class: "su-head" },
              h("div", { class: "su-title" }, "Bricked Game System Setup Utility"),
              h("div", { class: "su-tabs", role: "tablist" }, tabEls)),
            h("div", { class: "su-body" },
              h("div", { class: "su-left" }, rows),
              h("div", { class: "su-right" },
                h("div", { class: "su-help" }, sel ? sel.help : ""),
                options.fromGrub ? null : h("div", { class: "su-keys" },
                  ["→←: Select Screen", "↑↓: Select Item", "Enter: Select", "F2: General Help", "F4: Save & Exit", "ESC: Exit"].map(function (k) {
                    return h("div", null, k);
                  })))),
            h("div", { class: "su-foot" }, "Version 13.0. Settings are read-only."));
        }

        function announce() {
          var r = current();
          B.announce(tabs[tab].name + " tab. " + (r ? r.label + (r.act ? "" : ", " + val(r).replace(/[[\]]/g, "")) + ". " + r.help : ""));
        }

        async function popup(title, text, buttons, def) {
          busy = true;
          var i = await firmwarePopup(screen, title, text, buttons, def);
          busy = false;
          return i;
        }

        async function exitAsk(title, text) {
          var i = await popup(title, text, ["Yes", "No"], 0);
          if (i === 0) leave();
        }

        async function activate() {
          var r = current();
          if (!r) return;
          if (r.act === "save") await exitAsk("Save & Exit Setup", ["There are no changes to save.", "Exit Setup and continue the boot?"]);
          else if (r.act === "exit") await exitAsk("Exit Setup", "Quit without saving and continue the boot?");
          else await popup("Setup Notice", READ_ONLY, ["OK"]);
        }

        function leave() {
          keyHandler = null;
          escOwned = false;
          resolve();
        }

        /* The clock on the Main tab runs. */
        function clock() {
          if (!alive || !document.body.contains(screen)) return;
          if (tab === 0 && !busy) screen.querySelectorAll(".su-item .su-value").forEach(function (el, k) {
            el.textContent = k === 0 ? date() : time();
          });
          timers.push(window.setTimeout(clock, 1000));
        }

        keyHandler = function (e) {
          if (busy) return true;
          var n = selectable().length;
          if (e.key === "ArrowRight") { tab = (tab + 1) % tabs.length; item = 0; render(); announce(); return true; }
          if (e.key === "ArrowLeft") { tab = (tab - 1 + tabs.length) % tabs.length; item = 0; render(); announce(); return true; }
          if (e.key === "ArrowDown") { item = (item + 1) % n; render(); announce(); return true; }
          if (e.key === "ArrowUp") { item = (item - 1 + n) % n; render(); announce(); return true; }
          if (e.key === "Home") { item = 0; render(); announce(); return true; }
          if (e.key === "End") { item = n - 1; render(); announce(); return true; }
          if (e.key === "Enter" || e.key === " ") { activate(); return true; }
          if (e.key === "F2") {
            popup("General Help", ["→← select a screen. ↑↓ select an item. Enter shows an item.", "F4 saves and exits. ESC exits.", "Every setting is read-only."], ["OK"]);
            return true;
          }
          if (e.key === "F4") { exitAsk("Save & Exit Setup", ["There are no changes to save.", "Exit Setup and continue the boot?"]); return true; }
          if (e.key === "Escape") { exitAsk("Exit Setup", "Quit without saving and continue the boot?"); return true; }
          return true;
        };

        render();
        announce();
        clock();
      });
    }

    /* F8: the firmware boot menu. Resolves with 0 (debian), 1 (the
       firmware tool) or "setup". */
    function bootMenu() {
      return new Promise(function (resolve) {
        var entries = ["debian", TOOL, "UEFI: USB Stick", "Enter Setup"];
        var selected = 0;
        var busy = false;
        var screen = h("div", { class: "vt vt-bootmenu" });
        var items = entries.map(function (label, i) {
          return h("button", { type: "button", class: "bm-entry", onclick: function () { if (!busy) { selected = i; paint(); pick(); } } }, label);
        });
        screen.appendChild(h("div", { class: "bm-box", role: "menu", "aria-label": "Boot menu" },
          h("div", { class: "bm-title" }, "Please select boot device:"),
          h("div", { class: "bm-list" }, items),
          h("div", { class: "bm-help" }, "↑ and ↓ to move selection", h("br"), "ENTER to select boot device")));
        show(screen, "Boot menu");
        function paint() { items.forEach(function (b, k) { b.classList.toggle("selected", k === selected); }); }
        async function pick() {
          if (selected === 2) {
            busy = true;
            await firmwarePopup(screen, "Boot Failure", "No bootable media found on UEFI: USB Stick.", ["OK"]);
            busy = false;
            keyHandler = keys;
            return;
          }
          keyHandler = null;
          resolve(selected === 3 ? "setup" : selected);
        }
        function keys(e) {
          if (busy) return true;
          if (e.key === "ArrowDown") { selected = (selected + 1) % entries.length; paint(); B.announce(entries[selected]); return true; }
          if (e.key === "ArrowUp") { selected = (selected - 1 + entries.length) % entries.length; paint(); B.announce(entries[selected]); return true; }
          if (e.key === "Enter") { pick(); return true; }
          return false;
        }
        keyHandler = keys;
        paint();
        B.announce("Boot menu. " + entries.join(", ") + ". " + entries[0] + " is selected.");
      });
    }

    /* Stage 3: GRUB. Resolves with the index of the entry that boots. */

    var ROOT_UUID = "7c4e1f0a-3b6d-4f2a-9e1c-5a8b2d6f0e31";
    var T = "        ";
    /* What `e' shows for each entry, as grub-mkconfig writes it. */
    var GRUB_SCRIPTS = [
      [
        "setparams '" + DEBIAN + "'",
        "",
        T + "load_video",
        T + "insmod gzio",
        T + "if [ x$grub_platform = xxen ]; then insmod xzio; insmod lzopio; fi",
        T + "insmod part_gpt",
        T + "insmod ext2",
        T + "search --no-floppy --fs-uuid --set=root " + ROOT_UUID,
        T + "echo 'Loading Linux " + KERNEL + " ...'",
        T + "linux /boot/vmlinuz-" + KERNEL + " root=UUID=" + ROOT_UUID + " ro  quiet",
        T + "echo 'Loading initial ramdisk ...'",
        T + "initrd /boot/initrd.img-" + KERNEL
      ],
      [
        "setparams '" + TOOL + "'",
        "",
        T + "insmod part_gpt",
        T + "insmod ext2",
        T + "search --no-floppy --fs-uuid --set=root " + ROOT_UUID,
        T + "echo 'Loading Linux " + KERNEL + " ...'",
        T + "linux /boot/fwtool/vmlinuz priority=critical bricked.target=/dev/mtd0 quiet",
        T + "echo 'Loading initial ramdisk ...'",
        T + "initrd /boot/fwtool/initrd.gz"
      ]
    ];

    function grub(entries, selected, timeout) {
      return new Promise(function (resolve) {
        var left = timeout;
        var done = false;
        var counting = true;
        var items = [];
        var status = null;

        function drawMenu() {
          items = entries.map(function (label, i) {
            var b = h("button", { type: "button", class: "grub-entry", role: "menuitem", tabindex: "-1" }, label);
            b.addEventListener("click", function () { select(i); boot(); });
            return b;
          });
          var editKey = h("button", { type: "button", class: "grub-key", onclick: function () { edit(); } }, "`e'");
          var cmdKey = h("button", { type: "button", class: "grub-key", onclick: function () { commandLine(); } }, "`c'");
          status = h("div", { class: "grub-status", "aria-live": "polite" });
          show(h("div", { class: "vt vt-grub" },
            h("div", { class: "grub-title" }, "GNU GRUB  version " + GRUB_VERSION),
            h("div", { class: "grub-menu", role: "menu", "aria-label": "GNU GRUB boot menu" }, items),
            h("div", { class: "grub-help" },
              "Use the ↑ and ↓ keys to select which entry is highlighted.",
              h("br"), "Press enter to boot the selected OS, ", editKey, " to edit the commands",
              h("br"), "before booting or ", cmdKey, " for a command-line."),
            status), "GNU GRUB boot menu");
          select(selected);
          keyHandler = menuKeys;
        }
        function select(i) {
          selected = (i + entries.length) % entries.length;
          items.forEach(function (b, k) {
            b.classList.toggle("selected", k === selected);
            b.textContent = (k === selected ? "*" : " ") + entries[k];
          });
          items[selected].focus({ preventScroll: true });
        }
        function tick() {
          if (done || !alive || !counting) return;
          if (left <= 0) { boot(); return; }
          status.textContent = "The highlighted entry will be executed automatically in " + left + "s.";
          left -= 1;
          timers.push(window.setTimeout(tick, 1000));
        }
        /* Like GRUB, a key press ends the countdown and erases its line. */
        function stopCountdown() {
          counting = false;
          if (status) status.textContent = "";
        }
        function boot() {
          if (done) return;
          done = true;
          keyHandler = null;
          resolve(selected);
        }
        /* This GRUB is built without its command line, so that no one
           can make changes by accident. */
        function commandLine() {
          stopCountdown();
          status.textContent = "";
          status.append("error: the command line is disabled on this computer.", h("br"),
            "It is locked so that no one can make unintended changes.");
          B.announce("Error: the command line is disabled on this computer. It is locked so that no one can make unintended changes.");
        }
        async function edit() {
          stopCountdown();
          var r = await grubEditor(GRUB_SCRIPTS[selected] || ["setparams '" + entries[selected] + "'"]);
          if (r === "boot") { boot(); return; }
          drawMenu();
          B.announce("GRUB boot menu. " + entries[selected] + " is highlighted.");
        }
        function menuKeys(e) {
          if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            stopCountdown();
            select(selected + (e.key === "ArrowUp" ? -1 : 1));
            return true;
          }
          if (e.key === "Home" || e.key === "End") {
            stopCountdown();
            select(e.key === "Home" ? 0 : entries.length - 1);
            return true;
          }
          if (e.key === "Enter") { boot(); return true; }
          if (e.key === "e") { edit(); return true; }
          if (e.key === "c") { commandLine(); return true; }
          return false;
        }
        drawMenu();
        B.announce("GRUB boot menu. " + entries[selected] + " is highlighted. Press e to see its commands.");
        tick();
      });
    }

    /* GRUB's entry editor, read-only. The cursor moves as in GRUB; any
       change is refused. Resolves with "boot" (Ctrl-x) or "back" (Esc). */
    function grubEditor(lines) {
      return new Promise(function (resolve) {
        var row = 0;
        var col = 0;
        var box = h("div", { class: "grub-menu grub-editor", role: "textbox", "aria-readonly": "true", "aria-multiline": "true", "aria-label": "GRUB entry commands" });
        var status = h("div", { class: "grub-status", "aria-live": "polite" });
        function finish(r) { keyHandler = null; resolve(r); }
        var bootKey = h("button", { type: "button", class: "grub-key", onclick: function () { finish("boot"); } }, "Ctrl-x");
        var escKey = h("button", { type: "button", class: "grub-key", onclick: function () { finish("back"); } }, "ESC");
        show(h("div", { class: "vt vt-grub" },
          h("div", { class: "grub-title" }, "GNU GRUB  version " + GRUB_VERSION),
          box,
          h("div", { class: "grub-help" },
            "Minimum Emacs-like screen editing is supported. TAB lists",
            h("br"), "completions. Press ", bootKey, " to boot or ", escKey, " to discard",
            h("br"), "edits and return to the GRUB menu."),
          status), "GRUB entry editor");
        escOwned = true;

        /* Columns that fit in the box. Lines that do not fit end in an
           arrow, and the cursor line scrolls sideways, as in GRUB. */
        function width() {
          var probe = h("span", { style: "position:absolute;visibility:hidden;white-space:pre" }, "0000000000");
          box.appendChild(probe);
          var cw = probe.offsetWidth / 10;
          probe.remove();
          var inner = box.clientWidth - parseFloat(getComputedStyle(box).paddingLeft) - parseFloat(getComputedStyle(box).paddingRight);
          return Math.max(10, Math.floor(inner / (cw || 1)));
        }
        function paint() {
          var w = width();
          box.textContent = "";
          lines.forEach(function (text, r) {
            var start = r === row && col >= w - 1 ? col - w + 2 : 0;
            var shown = text.slice(start, start + w - 1);
            var more = text.length > start + w - 1;
            var line = h("div", { class: "grub-line" });
            if (start) line.appendChild(h("span", { class: "grub-more" }, "←"));
            if (r === row) {
              var c = col - start;
              line.append(shown.slice(0, c), h("span", { class: "grub-cursor" }, shown.charAt(c) || " "), shown.slice(c + 1));
            } else line.append(shown);
            if (more) line.appendChild(h("span", { class: "grub-more" }, "→"));
            box.appendChild(line);
          });
        }
        function move(r, c) {
          row = Math.max(0, Math.min(lines.length - 1, r));
          col = Math.max(0, Math.min(lines[row].length, c));
          paint();
        }
        function refuse() {
          status.textContent = "error: this entry is read-only.";
        }
        keyHandler = function (e) {
          if (e.ctrlKey && e.key.toLowerCase() === "x") { finish("boot"); return true; }
          if (e.ctrlKey && e.key.toLowerCase() === "a") { move(row, 0); return true; }
          if (e.ctrlKey && e.key.toLowerCase() === "e") { move(row, lines[row].length); return true; }
          if (e.key === "Escape") { finish("back"); return true; }
          if (e.key === "ArrowUp") { move(row - 1, col); return true; }
          if (e.key === "ArrowDown") { move(row + 1, col); return true; }
          if (e.key === "ArrowLeft") { if (col > 0) move(row, col - 1); else if (row > 0) move(row - 1, lines[row - 1].length); return true; }
          if (e.key === "ArrowRight") { if (col < lines[row].length) move(row, col + 1); else if (row < lines.length - 1) move(row + 1, 0); return true; }
          if (e.key === "Home") { move(row, 0); return true; }
          if (e.key === "End") { move(row, lines[row].length); return true; }
          if (e.key.length === 1 || e.key === "Backspace" || e.key === "Delete" || e.key === "Enter" || e.key === "Tab") { refuse(); return true; }
          return false;
        };
        keyHandler.ctrlKeys = ["x", "a", "e"];
        paint();
        B.announce("GRUB entry editor, read-only. Arrow keys move the cursor. Ctrl-x boots, Escape returns to the menu.");
      });
    }

    async function loadKernel() {
      var log = consoleScreen("Loading Linux");
      print(log, "", "Loading Linux " + KERNEL + " ...");
      await sleep(450);
      print(log, "", "Loading initial ramdisk ...");
      await sleep(600);
    }

    /* Stage 4: the firmware tool, drawn like debian-installer */

    function newtScreen(win, help, label) {
      var screen = h("div", { class: "vt vt-newt" }, win, h("div", { class: "newt-help", "aria-hidden": "true" }, help || ""));
      show(screen, label);
      return screen;
    }

    function newtWindow(title, body, id) {
      return h("div", { class: "newt-window" },
        h("div", { class: "newt-frame" },
          h("div", { class: "newt-title", id: id || null },
            h("span", { class: "newt-line", "aria-hidden": "true" }, "┤ "),
            title,
            h("span", { class: "newt-line", "aria-hidden": "true" }, " ├")),
          body));
    }

    function newtProgress(title) {
      var fill = h("div", { class: "newt-bar-fill" });
      var pct = h("span", { class: "newt-bar-pct" }, "0%");
      var bar = h("div", { class: "newt-bar", role: "progressbar", "aria-label": title, "aria-valuemin": "0", "aria-valuemax": "100", "aria-valuenow": "0" }, fill, pct);
      var info = h("p", { class: "newt-info" }, " ");
      newtScreen(newtWindow(title, h("div", { class: "newt-body" }, bar, info)), "", title);
      return {
        set: function (value, text) {
          value = Math.max(0, Math.min(100, Math.round(value)));
          fill.style.width = value + "%";
          pct.textContent = value + "%";
          bar.setAttribute("aria-valuenow", String(value));
          if (text) info.textContent = text;
        }
      };
    }

    async function runProgress(title, steps, total) {
      var p = newtProgress(title);
      B.announce(title + ".");
      for (var i = 0; i < steps.length; i++) {
        p.set((i / steps.length) * 100, steps[i]);
        await sleep(total / steps.length);
      }
      p.set(100);
      await sleep(350);
    }

    /* A cdebconf question. Buttons are { label, value, left }; the default
       button gets the focus. Resolves with the value of the button used. */
    function newtDialog(title, paragraphs, buttons, def) {
      return new Promise(function (resolve) {
        var titleId = B.nextId("newt-title");
        var bodyId = titleId + "-body";
        var row = h("div", { class: "newt-buttons" });
        var leftGroup = h("span", { class: "newt-buttons-left" });
        var rightGroup = h("span", { class: "newt-buttons-right" });
        row.append(leftGroup, rightGroup);
        var els = buttons.map(function (b) {
          var el = h("button", { type: "button", class: "newt-button" }, "<" + b.label + ">");
          el.addEventListener("click", function () { keyHandler = null; resolve(b.value); });
          (b.left ? leftGroup : rightGroup).appendChild(el);
          return el;
        });
        var win = newtWindow(title, h("div", { class: "newt-body", id: bodyId },
          paragraphs.map(function (p) {
            return typeof p === "string" ? h("p", null, p) : p;
          }), row), titleId);
        var screen = newtScreen(win, NEWT_HELP, title);
        screen.setAttribute("role", "alertdialog");
        screen.setAttribute("aria-labelledby", titleId);
        screen.setAttribute("aria-describedby", bodyId);
        /* newt draws the selected button itself, so the selection stays
           visible when a click elsewhere takes the browser focus away. */
        var selected = Math.max(0, buttons.map(function (b) { return b.value; }).indexOf(def));
        function select(i, focus) {
          selected = (i + els.length) % els.length;
          els.forEach(function (el, k) { el.classList.toggle("selected", k === selected); });
          if (focus) els[selected].focus({ preventScroll: true });
        }
        els.forEach(function (el, k) {
          el.addEventListener("focus", function () { select(k, false); });
        });
        keyHandler = function (e) {
          if (e.key === "Tab") { select(selected + (e.shiftKey ? -1 : 1), true); return true; }
          if (e.key === "ArrowRight" || e.key === "ArrowDown") { select(selected + 1, true); return true; }
          if (e.key === "ArrowLeft" || e.key === "ArrowUp") { select(selected - 1, true); return true; }
          if (e.key === "Enter" || e.key === " ") { els[selected].click(); return true; }
          return false;
        };
        select(selected, true);
      });
    }

    async function firmwareTool() {
      await runProgress("Loading additional components", [
        "Retrieving libc6-udeb",
        "Retrieving libpci3-udeb",
        "Retrieving libusb-1.0-0-udeb",
        "Retrieving flashrom-udeb",
        "Retrieving efivar-udeb",
        "Retrieving bricked-fwtool-udeb",
        "Configuring flashrom-udeb",
        "Configuring bricked-fwtool-udeb"
      ], 2000);
      await runProgress("Detecting hardware", [
        "Probing the SPI controller...",
        "Reading the flash descriptor..."
      ], 700);
      var answer = await newtDialog("[!!] Erase system firmware", [
        "If you continue, the firmware flash listed below will be erased with no backup.",
        "WARNING: This erases the UEFI firmware, the variable store and every boot entry. The computer will not start again until the firmware is written back.",
        h("p", { class: "newt-indent" }, "SPI flash /dev/mtd0, W25Q256, 32 MiB, banks A and B"),
        "Erase the firmware?"
      ], [
        { label: "Go Back", value: "back", left: true },
        { label: "Yes", value: "yes" },
        { label: "No", value: "no" }
      ], "no");
      if (answer !== "yes") return false;
      await runProgress("Erasing firmware", [
        "Erasing flash bank A...",
        "Erasing flash bank A...",
        "Erasing the UEFI variable store...",
        "Erasing flash bank B...",
        "Erasing flash bank B...",
        "Verifying the erase..."
      ], 3300);
      await newtDialog("[!!] Finish the firmware erase", [
        h("p", { class: "newt-heading" }, "Firmware erase complete"),
        "The firmware is erased, so it is time to boot into nothing. There is no installation media to remove, and there is no system left to start.",
        "Choose <Continue> to reboot."
      ], [{ label: "Continue", value: "go" }], "go");
      return true;
    }

    async function toolReboot() {
      var log = consoleScreen("Restarting");
      B.announce("Restarting.");
      await sleep(300);
      print(log, "k", "reboot: Restarting system");
      await sleep(700);
    }

    /* Stage 5: nothing left to boot */

    async function dead() {
      var log = consoleScreen("No bootable device");
      var c = cursor(log);
      await sleep(1200);
      c.remove();
      print(log, "", "No bootable device.");
      print(log, "", "Insert boot media and press any key.");
      log.appendChild(h("div", { class: "vt-row vt-note" }, "The game system is bricked. Your own computer and its firmware are untouched."));
      cursor(log);
      B.announce("SYSTEM BRICKED. No bootable device. Press any key to recover, or Escape to return to the desktop.");
      var tapped = new Promise(function (resolve) {
        root.addEventListener("click", function once() {
          var sel = window.getSelection();
          if (sel && String(sel).length) return;
          root.removeEventListener("click", once);
          resolve();
        });
      });
      await Promise.race([waitKey(function (e) { return !e.repeat && e.key !== "Tab"; }), tapped]);
      keyHandler = null;
    }

    /* Stage 6: the backup flash restores the main one */

    async function recover() {
      var log = consoleScreen("Firmware recovery");
      B.announce("Recovering the firmware from the backup flash.");
      print(log, "", "Main firmware checksum error.");
      await sleep(350);
      print(log, "", "Booting from the backup firmware...");
      await sleep(350);
      var row = print(log, "", "Restoring the main firmware from backup...   0%");
      for (var p = 10; p <= 100; p += 10) {
        await sleep(80);
        row.textContent = "Restoring the main firmware from backup... " + (p < 100 ? " " : "") + p + "%";
      }
      print(log, "", "Firmware restored. Restarting.");
      await sleep(500);
    }

    /* Stage 7: Debian boots and LightDM starts */

    async function bootDebian() {
      await loadKernel();
      var log = consoleScreen("Starting Debian");
      B.announce("Debian is starting.");
      var welcome = print(log, "", "");
      welcome.append("Welcome to ", h("span", { class: "vt-bold" }, "Debian GNU/Linux 13 (trixie)"), "!");
      print(log, "", "");
      await sleep(250);
      await scroll(log, [
        ["ok", "Created slice system-getty.slice - Slice /system/getty."],
        ["ok", "Started systemd-journald.service - Journal Service."],
        ["ok", "Finished systemd-fsck-root.service - File System Check on Root Device."],
        ["ok", "Started systemd-udevd.service - Rule-based Manager for Device Events and Files."],
        ["ok", "Mounted boot-efi.mount - /boot/efi."],
        ["ok", "Mounted home.mount - /home."],
        ["ok", "Reached target local-fs.target - Local File Systems."],
        ["ok", "Reached target sysinit.target - System Initialization."],
        ["ok", "Started NetworkManager.service - Network Manager."],
        ["ok", "Reached target network.target - Network."],
        ["ok", "Started systemd-logind.service - User Login Management."],
        ["ok", "Started bricked-session.service - Bricked Session Host."],
        ["ok", "Reached target multi-user.target - Multi-User System."],
        ["-", "Starting lightdm.service - Light Display Manager..."],
        ["ok", "Started lightdm.service - Light Display Manager."],
        ["ok", "Reached target graphical.target - Graphical Interface."]
      ], 40);
      await sleep(500);
    }

    function toGreeter() {
      keyHandler = null;
      B.session.end();
      root.classList.add("fading");
      timers.push(window.setTimeout(finish, 400));
      document.removeEventListener("keydown", onKeyDown, true);
    }

    /* The splash, then GRUB, unless the boot menu picked an entry. */
    async function startBoot(seconds, grubDefault, grubTimeout) {
      var r = await post(seconds);
      if (r === "grub") return grub(GRUB_ENTRIES, grubDefault, grubTimeout);
      return r;
    }

    async function rebootToSetup() {
      show(h("div", { class: "vt vt-console" }), "Firmware restart");
      B.announce("Restarting the system to enter UEFI Firmware Settings.");
      await sleep(450);

      var progress = h("div", { class: "post-sub" }, "Initializing system hardware...");
      var splash = h("div", { class: "vt vt-post" },
        h("div", { class: "post-logo", "aria-hidden": "true" }, "BRICKED"),
        h("div", { class: "post-sub" }, "Game System firmware 13.0"),
        progress);
      show(splash, "Firmware splash, restarting to UEFI Firmware Settings");
      B.announce("Firmware splash. Initializing system hardware.");
      await sleep(1350);
      progress.textContent = "Opening UEFI Firmware Settings...";
      B.announce("Opening UEFI Firmware Settings.");
      await sleep(500);
      await setup({ fromGrub: true });
    }

    async function rebootFromSetupToGrub() {
      show(h("div", { class: "vt vt-console" }), "Firmware restart");
      B.announce("Restarting after firmware setup.");
      await sleep(450);

      var progress = h("div", { class: "post-sub" }, "Starting Debian boot manager...");
      var splash = h("div", { class: "vt vt-post" },
        h("div", { class: "post-logo", "aria-hidden": "true" }, "BRICKED"),
        h("div", { class: "post-sub" }, "Game System firmware 13.0"),
        progress);
      show(splash, "Firmware splash, starting the boot manager");
      B.announce("Firmware splash. Starting the Debian boot manager.");
      await sleep(1500);
      show(h("div", { class: "vt vt-console" }), "Starting");
      await sleep(250);
      return grub(GRUB_ENTRIES, 0, 4);
    }

    async function run() {
      await shutdown();
      /* grub-reboot made the firmware tool the entry for this one boot. */
      var choice = await startBoot(2.5, 1, 4);
      while (true) {
        if (choice === 2) {
          await rebootToSetup();
          choice = await rebootFromSetupToGrub();
          continue;
        }
        if (choice === 1) {
          await loadKernel();
          var erased = await firmwareTool();
          await toolReboot();
          if (erased) {
            await dead();
            await recover();
          }
          choice = await startBoot(2, 0, 4);
          continue;
        }
        break;
      }
      await bootDebian();
      toGreeter();
    }

    running = {};
    /* Detach the desktop instead of destroying it: it stays unavailable
       throughout the firmware sequence and is restored only at completion. */
    while (document.body.firstChild) savedPage.appendChild(document.body.firstChild);
    document.body.appendChild(root);
    document.addEventListener("keydown", onKeyDown, true);
    root.focus({ preventScroll: true });
    /* The desktop fades out before the console takes over. */
    requestAnimationFrame(function () { root.classList.add("on"); });
    run();
  }

  B.apps = B.apps || {};
  B.apps.brickSystem = brickSystem;
})(window.B);
