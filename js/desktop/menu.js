/*
  Bricked: a series of aggressive terminal warnings
  Copyright (C) 2026 miculpionier <https://miculpionier.ro>
  SPDX-License-Identifier: GPL-3.0-or-later

  Accessible popup menus, submenus and menu bars, following the WAI-ARIA
  menu pattern. Like GTK, a menu opened with the pointer highlights nothing
  until the pointer or a key moves; a menu opened with the keyboard
  highlights its first item.
  Items: { label, icon, action, disabled, checked, separator, submenu }
*/

(function (B) {
  "use strict";

  var h = B.h;
  var stack = [];
  var outsideBound = false;
  var HOVER_DELAY = 180;

  function closeFrom(level, returnFocus) {
    while (stack.length > level) {
      var m = stack.pop();
      m.el.remove();
      if (m.onClose) m.onClose();
      if (stack.length === level && returnFocus && m.returnTo && document.body.contains(m.returnTo)) m.returnTo.focus();
    }
    if (!stack.length && outsideBound) {
      document.removeEventListener("pointerdown", outside, true);
      outsideBound = false;
    }
  }

  function closeAll(returnFocus) {
    closeFrom(0, returnFocus);
  }

  function outside(e) {
    for (var i = 0; i < stack.length; i++) {
      if (stack[i].el.contains(e.target)) return;
      if (i === 0 && stack[0].anchor && stack[0].anchor.contains(e.target)) return;
    }
    closeAll(false);
  }

  function open(items, opts) {
    opts = opts || {};
    var level = opts.level || 0;
    closeFrom(level, false);
    var byKeyboard = opts.byKeyboard !== undefined ? opts.byKeyboard : document.documentElement.classList.contains("kbd");
    var el = h("div", { class: "menu-popup", role: "menu", "aria-label": opts.label || null, tabindex: "-1" });
    var entries = [];
    var hoverTimer = null;

    items.forEach(function (item) {
      if (item.separator) {
        el.appendChild(h("div", { class: "menu-sep", role: "separator" }));
        return;
      }
      var role = typeof item.checked === "boolean" ? "menuitemcheckbox" : "menuitem";
      var node = h("div", {
        class: "menu-item" + (item.disabled ? " disabled" : "") + (item.submenu ? " has-sub" : ""),
        role: role,
        tabindex: "-1",
        "aria-disabled": item.disabled ? "true" : null,
        "aria-checked": role === "menuitemcheckbox" ? String(item.checked) : null,
        "aria-haspopup": item.submenu ? "menu" : null,
        "aria-expanded": item.submenu ? "false" : null
      },
      h("span", { class: "menu-icon", "aria-hidden": "true" },
        role === "menuitemcheckbox" ? h("span", { class: "check" + (item.checked ? " on" : "") }) : (item.icon ? B.icon(16, item.icon) : null)),
      h("span", { class: "menu-label" }, item.label),
      item.submenu ? h("span", { class: "menu-arrow", "aria-hidden": "true" }) : null);
      var entry = { item: item, node: node };
      node.addEventListener("click", function () { activate(entry, false); });
      node.addEventListener("pointerenter", function () {
        node.focus();
        window.clearTimeout(hoverTimer);
        hoverTimer = window.setTimeout(function () {
          if (item.submenu && !item.disabled) openSub(entry, false);
          else closeFrom(level + 1, false);
        }, HOVER_DELAY);
      });
      el.appendChild(node);
      entries.push(entry);
    });

    function openSub(entry, kbd) {
      var r = entry.node.getBoundingClientRect();
      entry.node.setAttribute("aria-expanded", "true");
      open(entry.item.submenu, {
        level: level + 1,
        label: entry.item.label,
        x: r.right - 2,
        y: r.top - 4,
        alignRightEdge: r.left + 2,
        byKeyboard: kbd,
        returnTo: entry.node,
        onClose: function () { entry.node.setAttribute("aria-expanded", "false"); }
      });
    }

    function activate(entry, kbd) {
      if (entry.item.disabled) return;
      if (entry.item.submenu) { openSub(entry, kbd); return; }
      closeAll(!entry.item.keepFocus);
      if (entry.item.action) entry.item.action();
    }

    function focusable() {
      return entries.filter(function (e) { return !e.item.disabled; });
    }

    function move(delta) {
      var list = focusable();
      if (!list.length) return;
      var i = -1;
      list.forEach(function (e, k) { if (e.node === document.activeElement) i = k; });
      var j = i === -1 ? (delta > 0 ? 0 : list.length - 1) : (i + delta + list.length) % list.length;
      list[j].node.focus();
    }

    el.addEventListener("keydown", function (e) {
      var cur = null;
      entries.forEach(function (en) { if (en.node === document.activeElement) cur = en; });
      if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
      else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
      else if (e.key === "Home") { e.preventDefault(); var fh = focusable(); if (fh.length) fh[0].node.focus(); }
      else if (e.key === "End") { e.preventDefault(); var f = focusable(); if (f.length) f[f.length - 1].node.focus(); }
      else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeFrom(level, true); }
      else if (e.key === "Tab") { closeAll(false); }
      else if (e.key === "ArrowRight") {
        e.preventDefault();
        if (cur && cur.item.submenu && !cur.item.disabled) openSub(cur, true);
        else if (stack[0] && stack[0].onRight) stack[0].onRight();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        if (level > 0) closeFrom(level, true);
        else if (opts.onLeft) opts.onLeft();
      } else if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (cur) activate(cur, true);
      }
    });

    document.body.appendChild(el);
    // Positions arrive in screen pixels; the body may be zoomed by the interface scale.
    var z = B.scale ? B.scale() : 1;
    var vw = window.innerWidth / z;
    var vh = window.innerHeight / z;
    var w = el.offsetWidth;
    var ht = el.offsetHeight;
    var x = (opts.x || 0) / z;
    var y = (opts.y || 0) / z;
    if (opts.anchor) {
      var r = opts.anchor.getBoundingClientRect();
      x = r.left / z;
      y = opts.above ? r.top / z - ht : r.bottom / z;
      if (y + ht > vh && r.top / z - ht >= 0) y = r.top / z - ht;
    }
    if (x + w > vw && opts.alignRightEdge !== undefined) x = opts.alignRightEdge / z - w;
    x = Math.max(0, Math.min(x, vw - w));
    y = Math.max(0, Math.min(y, vh - ht));
    el.style.left = x + "px";
    el.style.top = y + "px";

    if (!outsideBound) {
      document.addEventListener("pointerdown", outside, true);
      outsideBound = true;
    }

    stack.push({ el: el, anchor: opts.anchor || null, returnTo: opts.returnTo || opts.anchor || null, onClose: opts.onClose, onRight: opts.onRight });

    var list = focusable();
    if (byKeyboard && list.length) list[opts.focusLast ? list.length - 1 : 0].node.focus();
    else el.focus();
    return el;
  }

  function isOpenFor(anchor) {
    return stack.length > 0 && stack[0].anchor === anchor;
  }

  /*
    menubar(container, menus): menus is a list of { label, key, items: function }.
    key is the mnemonic letter shown underlined.
  */
  function menubar(container, menus, label) {
    container.setAttribute("role", "menubar");
    container.setAttribute("aria-label", label || "Menu");
    var buttons = [];

    menus.forEach(function (m, i) {
      var text = m.label;
      var k = m.key ? text.toLowerCase().indexOf(m.key.toLowerCase()) : -1;
      var content = k >= 0 ? [text.slice(0, k), h("u", null, text.charAt(k)), text.slice(k + 1)] : [text];
      var btn = h("div", { class: "menubar-item", role: "menuitem", "aria-haspopup": "menu", "aria-expanded": "false", tabindex: i === 0 ? "0" : "-1" }, content);
      btn.addEventListener("click", function () {
        if (isOpenFor(btn)) closeAll(false);
        else openAt(i, false, false);
      });
      btn.addEventListener("pointerenter", function () {
        if (stack.length && buttons.indexOf(stack[0].anchor) !== -1 && stack[0].anchor !== btn) openAt(i, false, false);
      });
      btn.addEventListener("keydown", function (e) {
        if (e.key === "ArrowRight") { e.preventDefault(); focusAt(i + 1); }
        else if (e.key === "ArrowLeft") { e.preventDefault(); focusAt(i - 1); }
        else if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") { e.preventDefault(); openAt(i, false, true); }
        else if (e.key === "ArrowUp") { e.preventDefault(); openAt(i, true, true); }
        else if (e.key === "Escape" && m.onEscape) { e.preventDefault(); m.onEscape(); }
      });
      container.appendChild(btn);
      buttons.push(btn);
    });

    function focusAt(i) {
      var n = buttons.length;
      var j = (i + n) % n;
      buttons.forEach(function (b, k) { b.setAttribute("tabindex", k === j ? "0" : "-1"); });
      buttons[j].focus();
    }

    function openAt(i, last, kbd) {
      var n = buttons.length;
      var j = (i + n) % n;
      var btn = buttons[j];
      buttons.forEach(function (b, k) { b.setAttribute("tabindex", k === j ? "0" : "-1"); b.setAttribute("aria-expanded", "false"); });
      btn.setAttribute("aria-expanded", "true");
      open(menus[j].items(), {
        anchor: btn,
        label: menus[j].label,
        focusLast: last,
        byKeyboard: kbd,
        onLeft: function () { openAt(j - 1, false, true); },
        onRight: function () { openAt(j + 1, false, true); },
        onClose: function () { btn.setAttribute("aria-expanded", "false"); }
      });
    }

    return { focusFirst: function () { focusAt(0); }, openAt: function (i) { openAt(i, false, true); }, buttons: buttons };
  }

  /* The GTK entry menu for text fields and text views. */
  function entry(field, pos) {
    var ro = field.readOnly || field.disabled;
    var s = field.selectionStart;
    var e = field.selectionEnd;
    var hasSel = typeof s === "number" && s !== e;
    var selected = hasSel ? field.value.slice(s, e) : "";
    function put(text) {
      field.focus();
      /* Number fields have no text selection, so a paste replaces the value. */
      if (typeof field.selectionStart === "number") field.setRangeText(text, field.selectionStart, field.selectionEnd, "end");
      else field.value = text.trim();
      field.dispatchEvent(new Event("input", { bubbles: true }));
      field.dispatchEvent(new Event("change", { bubbles: true }));
    }
    function copy() {
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(selected).catch(function () {});
    }
    open([
      { label: "Cut", icon: "edit-cut", disabled: ro || !hasSel, action: function () { copy(); put(""); } },
      { label: "Copy", icon: "edit-copy", disabled: !hasSel, action: copy },
      { label: "Paste", icon: "edit-paste", disabled: ro, keepFocus: true, action: function () {
        if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(put, function () { field.focus(); });
      } },
      { label: "Delete", icon: "edit-delete", disabled: ro || !hasSel, action: function () { put(""); } },
      { separator: true },
      { label: "Select All", disabled: !field.value, keepFocus: true, action: function () { field.focus(); field.select(); } }
    ], { x: pos.x, y: pos.y, label: "Edit", returnTo: field });
  }

  B.menu = { open: open, close: closeAll, menubar: menubar, isOpenFor: isOpenFor, entry: entry };
})(window.B);
