/*
  Bricked: a series of aggressive terminal warnings
  Copyright (C) 2026 miculpionier <https://miculpionier.ro>
  SPDX-License-Identifier: GPL-3.0-or-later

  Documents without preformatted text. Help, README, logs and licenses are
  built from headings, paragraphs and term lists, so they wrap to any screen.

  A document is a list of blocks:
    { h: "Heading" }
    { p: "A paragraph." }
    { rows: [["term", "description"], ...] }
*/

(function (B) {
  "use strict";

  var h = B.h;

  function render(blocks, cls) {
    var wrap = h("div", { class: "doc " + (cls || "") });
    blocks.forEach(function (b) {
      if (b.h) wrap.appendChild(h("h3", { class: "doc-h" }, b.h));
      else if (b.p) wrap.appendChild(h("p", { class: "doc-p" + (b.cls ? " " + b.cls : "") }, b.p));
      else if (b.rows) {
        var dl = h("dl", { class: "doc-rows" });
        b.rows.forEach(function (r) {
          dl.appendChild(h("div", { class: "doc-row" }, h("dt", null, r[0]), h("dd", null, r[1])));
        });
        wrap.appendChild(dl);
      }
    });
    return wrap;
  }

  /* The same document as plain text, for files opened in Mousepad. */
  function text(blocks) {
    var out = [];
    blocks.forEach(function (b, i) {
      if (i) out.push("");
      if (b.h) out.push(b.h.toUpperCase());
      else if (b.p) out.push(b.p);
      else if (b.rows) b.rows.forEach(function (r) { out.push(r[0] + ": " + r[1]); });
    });
    return out.join("\n") + "\n";
  }

  /*
    Command output without preformatted text. Two or more consecutive lines
    whose fields are separated by two or more spaces form a table: each
    field goes to the column of the first line it overlaps, columns get the
    width of their widest field, and a column whose fields end where its
    heading ends is aligned right, as lsblk aligns SIZE. Other lines keep
    their runs of spaces as no-break spaces, and every line still wraps.
  */
  function fields(line) {
    var out = [];
    var re = /\S+(?: \S+)*/g;
    var m;
    while ((m = re.exec(line))) out.push({ text: m[0], s: m.index, e: m.index + m[0].length });
    return out;
  }

  function isRow(line) {
    return !/^\s*\$ /.test(line) && fields(line).length >= 2;
  }

  function layout(block) {
    var head = fields(block[0]);
    var rows = block.map(function (line) {
      var cells = [];
      var last = -1;
      fields(line).forEach(function (f) {
        var best = -1;
        var score = -Infinity;
        head.forEach(function (c, i) {
          var overlap = Math.min(f.e, c.e) - Math.max(f.s, c.s);
          var sc = overlap > 0 ? overlap : -1000 - Math.abs((f.s + f.e) - (c.s + c.e));
          if (sc > score) { score = sc; best = i; }
        });
        if (best <= last) best = last + 1;
        if (best >= head.length) { cells[head.length - 1].text += "  " + f.text; return; }
        cells[best] = { text: f.text, s: f.s, e: f.e };
        last = best;
      });
      return cells;
    });
    var width = head.map(function (c, i) {
      return rows.reduce(function (m, r) { return Math.max(m, r[i] ? r[i].text.length : 0); }, 0);
    });
    var right = head.map(function (c, i) {
      var ends = 0;
      var starts = 0;
      rows.slice(1).forEach(function (r) {
        if (!r[i]) return;
        if (r[i].e === c.e) ends++;
        if (r[i].s === c.s) starts++;
      });
      return ends > starts;
    });
    return rows.map(function (r) {
      var span = h("span", { class: "cols" });
      head.forEach(function (c, i) {
        if (i === head.length - 1 && !r[i]) return;
        var cell = h("span", { class: "col" + (right[i] ? " right" : "") }, r[i] ? r[i].text : "");
        if (i < head.length - 1) cell.style.minWidth = width[i] + "ch";
        span.appendChild(cell);
      });
      return span;
    });
  }

  function keepSpaces(line) {
    return line.replace(/ {2,}|^ /g, function (m) { return new Array(m.length + 1).join("\u00a0"); }) || "\u00a0";
  }

  /* One node per line: a row of columns, or the line with its spacing kept. */
  function format(list) {
    var out = [];
    var i = 0;
    while (i < list.length) {
      var j = i;
      while (j < list.length && isRow(list[j])) j++;
      if (j - i >= 2) {
        out = out.concat(layout(list.slice(i, j)));
        i = j;
      } else {
        out.push(keepSpaces(list[i]));
        i++;
      }
    }
    return out;
  }

  /* Output lines, such as logs: one wrapping line each. */
  function lines(list, cls) {
    var wrap = h("div", { class: "out-lines " + (cls || "") });
    format(list).forEach(function (node) { wrap.appendChild(h("p", { class: "out-line" }, node)); });
    return wrap;
  }

  /* Hard-wrapped plain text, such as a license, reflowed into paragraphs. */
  function paragraphs(textBody, cls) {
    var wrap = h("div", { class: "doc " + (cls || "") });
    String(textBody).split(/\n\s*\n/).forEach(function (para) {
      var t = para.split("\n").map(function (x) { return x.trim(); }).filter(Boolean).join(" ");
      if (t) wrap.appendChild(h("p", { class: "doc-p" }, t));
    });
    return wrap;
  }

  B.doc = { render: render, text: text, lines: lines, format: format, paragraphs: paragraphs };
})(window.B);
