/*
  Bricked: a series of aggressive terminal warnings
  Copyright (C) 2026 miculpionier <https://miculpionier.ro>
  SPDX-License-Identifier: GPL-3.0-or-later

  The files in ~/bricked, as shown by cat, Thunar and Mousepad.
*/

(function (B) {
  "use strict";

  var OFL = "Copyright 2020 The JetBrains Mono Project Authors (https://github.com/JetBrains/JetBrainsMono) JetBrainsMono-Italic[wght].ttf: Copyright 2020 The JetBrains Mono Project Authors (https://github.com/JetBrains/JetBrainsMono)\n\nThis Font Software is licensed under the SIL Open Font License, Version 1.1.\nThis license is copied below, and is also available with a FAQ at:\nhttp://scripts.sil.org/OFL\n\n\n-----------------------------------------------------------\nSIL OPEN FONT LICENSE Version 1.1 - 26 February 2007\n-----------------------------------------------------------\n\nPREAMBLE\nThe goals of the Open Font License (OFL) are to stimulate worldwide\ndevelopment of collaborative font projects, to support the font creation\nefforts of academic and linguistic communities, and to provide a free and\nopen framework in which fonts may be shared and improved in partnership\nwith others.\n\nThe OFL allows the licensed fonts to be used, studied, modified and\nredistributed freely as long as they are not sold by themselves. The\nfonts, including any derivative works, can be bundled, embedded,\nredistributed and/or sold with any software provided that any reserved\nnames are not used by derivative works. The fonts and derivatives,\nhowever, cannot be released under any other type of license. The\nrequirement for fonts to remain under this license does not apply\nto any document created using the fonts or their derivatives.\n\nDEFINITIONS\n\"Font Software\" refers to the set of files released by the Copyright\nHolder(s) under this license and clearly marked as such. This may\ninclude source files, build scripts and documentation.\n\n\"Reserved Font Name\" refers to any names specified as such after the\ncopyright statement(s).\n\n\"Original Version\" refers to the collection of Font Software components as\ndistributed by the Copyright Holder(s).\n\n\"Modified Version\" refers to any derivative made by adding to, deleting,\nor substituting -- in part or in whole -- any of the components of the\nOriginal Version, by changing formats or by porting the Font Software to a\nnew environment.\n\n\"Author\" refers to any designer, engineer, programmer, technical\nwriter or other person who contributed to the Font Software.\n\nPERMISSION & CONDITIONS\nPermission is hereby granted, free of charge, to any person obtaining\na copy of the Font Software, to use, study, copy, merge, embed, modify,\nredistribute, and sell modified and unmodified copies of the Font\nSoftware, subject to the following conditions:\n\n1) Neither the Font Software nor any of its individual components,\nin Original or Modified Versions, may be sold by itself.\n\n2) Original or Modified Versions of the Font Software may be bundled,\nredistributed and/or sold with any software, provided that each copy\ncontains the above copyright notice and this license. These can be\nincluded either as stand-alone text files, human-readable headers or\nin the appropriate machine-readable metadata fields within text or\nbinary files as long as those fields can be easily viewed by the user.\n\n3) No Modified Version of the Font Software may use the Reserved Font\nName(s) unless explicit written permission is granted by the corresponding\nCopyright Holder. This restriction only applies to the primary font name as\npresented to the users.\n\n4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font\nSoftware shall not be used to promote, endorse or advertise any\nModified Version, except to acknowledge the contribution(s) of the\nCopyright Holder(s) and the Author(s) or with their explicit written\npermission.\n\n5) The Font Software, modified or unmodified, in part or in whole,\nmust be distributed entirely under this license, and must not be\ndistributed under any other license. The requirement for fonts to\nremain under this license does not apply to any document created\nusing the Font Software.\n\nTERMINATION\nThis license becomes null and void if any of the above conditions are\nnot met.\n\nDISCLAIMER\nTHE FONT SOFTWARE IS PROVIDED \"AS IS\", WITHOUT WARRANTY OF ANY KIND,\nEXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF\nMERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT\nOF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE\nCOPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,\nINCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL\nDAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING\nFROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM\nOTHER DEALINGS IN THE FONT SOFTWARE.\n";

  function readme() {
    return [
      { h: "Bricked " + B.VERSION },
      { p: "Bricked is a series of dangerous jobs, each behind a warning that shouts. Some warnings tell the truth, some lie, and some speak the language of ministries and boardrooms." },
      { h: "Chapters" },
      { rows: [
        ["Chapter 1, Computers", "Firmware, disks, rm -rf, boot, permissions and databases."],
        ["Chapter 2, Devices", "Batteries, phones, fridges, toasters, cars and printers."],
        ["Chapter 3, Policy", "Treaties, shutdowns, bans, a PBC and a party in crisis."],
        ["Final boss", "Choose one of six."]
      ] },
      { h: "Stage types" },
      { rows: [
        ["Timed confirmation", "Type the sentence before the timer ends. By default, small wording variations are accepted; the words that carry the meaning must still match. Checklists must be fully checked first."],
        ["Trap", "Select the line that hides the danger."],
        ["Verdict", "Abort or proceed. Aborting a harmless command fails too. Political choices are recorded and never fail, but breaking democratic rules does."]
      ] },
      { h: "Getting started" },
      { p: "Run ./bricked --list to choose a level, or ./bricked --boss to choose a boss. Edit > Preferences sets the timer, the clipboard rules and the look of the terminal. The Settings submenu of the Applications menu holds the desktop settings, including the window buttons. Run help to see every command." }
    ];
  }

  function sources() {
    var blocks = [{ h: "Sources" }, { p: "The case files summarise real events. Each fact comes from these sources." }];
    window.BRICKED_LEVELS.forEach(function (level) {
      var items = [];
      level.stages.forEach(function (stage) {
        (stage.sources || []).forEach(function (s) { items.push(s); });
        if (stage.caseFile) (stage.caseFile.sources || []).forEach(function (s) { items.push(s); });
      });
      if (!items.length) return;
      blocks.push({ h: level.title });
      blocks.push({ rows: items.map(function (s) { return [s[0], s[1]]; }) });
    });
    return blocks;
  }

  function text(key) {
    if (key === "README") return B.doc.text(readme());
    if (key === "SOURCES") return B.doc.text(sources());
    if (key === "LICENSE") return window.BRICKED_LICENSE_TEXT;
    if (key === "OFL.txt") return OFL;
    return "";
  }

  B.files = { readme: readme, sources: sources, text: text };
})(window.B);
