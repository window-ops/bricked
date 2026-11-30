# Bricked: a series of aggressive terminal warnings

This is a manual copy of the repository on [GitLab](https://gitlab.com/window-ops-web/bricked). Full documentation is in [`docs/`](docs/ABOUT.md), including the command reference, level catalog, settings, gameplay, saved-data behavior, accessibility, and development notes.

Bricked Beta is a browser game set on a simulated Xfce desktop. A maximized xfce4-terminal opens at a shell prompt. Each level puts a dangerous job in front of you, wraps it in a warning that shouts, and shows you how the machine (or the country) dies when you get it wrong.

## How to play

Open `index.html` in a browser. No server, build step or network connection is needed, and the game runs from a local folder (`file://`).

| Command | What it does |
|---|---|
| `./bricked` | Play from level 1. |
| `./bricked --list` | Choose a level. `levels` does the same. |
| `./bricked --chapter 2` | Start a chapter. |
| `./bricked --boss` | Choose a final boss. `boss` does the same. |
| `./bricked --level 12` | Play level 12. `play 12` does the same. |
| `./bricked --timer off` | Set the timer to standard, relaxed or off. |
| `settings` | Open the terminal preferences. |
| `cat FILE`, `mousepad FILE`, `thunar` | Read README, SOURCES or LICENSE, or open the file manager. |
| `ls`, `pwd`, `whoami`, `uname -a`, `date`, `echo`, `history`, `clear`, `reset`, `exit` | Work as in any shell. |

| Key | What it does |
|---|---|
| Up, Down | Browse the command history. |
| Ctrl+C | Quit the running level. |
| Ctrl+L | Clear the screen. |
| F10 | Open the menu bar. |
| Shift+F10 | Open the context menu. |
| Delete, on a tab | Close the tab. |

| Stage type | How it works |
|---|---|
| Timed confirmation | Type the sentence shown before the timer runs out. By default, small wording variations are accepted; the words that carry the meaning must still match. Checklists must be fully checked first: tap a line, or type its number. |
| Trap | The warning claims that every check passed. Select the line that hides the danger. |
| Verdict | Choose Abort or Proceed. Aborting a harmless command also fails. Political choices in the Policy chapter are recorded with their precedents and never fail, but breaking democratic rules does. |

Each failure prints the log of what happened, under a title that names it.

## Levels

| Chapter | Levels |
|---|---|
| Chapter 1, Computers | Firmware flash, disk overwrite, recursive delete, bootloader and kernel removal, permissions, production database. |
| Chapter 2, Devices | Swollen laptop battery, phone bootloader relock, smart fridge, toaster update, heated seat subscription, printer ink DRM, Windows Automatic Repair, Linux on a toothbrush, coffee machine, smart bed, washing machine AI. |
| Chapter 3, Policy | International law, internet shutdown, music ban, Red Star OS, a public benefit corporation in the red, a social democratic party in crisis. |
| Final boss, choose one | The imperialist invasion, the smart home uprising, a cloud region outage, a forced update at 99 percent, your own bash history, no parts left and no money, Who Wants to Be a Brickionaire? |

Real cases come with a case file, the opposing view where there is a debate, and sources (`cat SOURCES`).

## Desktop

The layout follows Xfce's own defaults from xfce4-panel `migrate/default.xml`.

- The top panel is 26 px high and dark. It holds the Applications menu (with Accessories, Settings and System submenus), the window buttons, the clock and the session menu. The bottom dock is 48 px high and holds Show Desktop, Terminal, File Manager and the Home folder menu. The pager, notification area, web browser and app finder of the real default are left out, since nothing here would answer them.
- The desktop shows File System, Home and Trash. A mouse click selects an icon, and a double click, Enter or a tap opens it. A middle click on the desktop opens the window list.
- Windows use Greybird colors, drawn with CSS gradients and transparent SVG buttons, so they stay sharp at any zoom and on high density screens. Hovering a window button changes the glyph itself, as in Greybird. Drag a window by its title bar, resize it from the bottom right corner, or drag it to a screen edge to tile it. The window menu offers minimize, maximize, shade, Always on Top and close.
- Context menus work as in Xfce: the terminal menu (with Open Link and Copy Link Address on links), the window menu, the desktop menu, icon menus, panel plugin menus, Thunar menus and the GTK Cut, Copy, Paste, Delete and Select All menu in text fields. Elsewhere nothing opens, and the browser's menu never appears.
- Focus rings appear only after keyboard navigation, as in GTK. The terminal prompt has focus at start.
- The cursors are Adwaita, the GTK default, with double size images for high density screens.
- You are an ordinary user, named `user` by default. Log Out leads to a LightDM style greeter where you can log in under another name. Thunar shows the system folders `/bin`, `/boot`, `/etc`, `/lost+found`, `/root` and `/usr` locked, and does not open them.
- Help > Contents opens the manual in its own window. Help, README, logs and command output are built from headings, paragraphs and tables, so they wrap on any screen. Column output, such as lsblk, is laid out as a table.
- Warning banners are boxes sized to their title, closed on both sides, at most 72 columns, and wrapped inside the box on narrow terminals.
- With JavaScript turned off, the page shows a notice modeled on the Android verified boot warning.

## Settings

Xfce Terminal Settings (Edit > Preferences) has five tabs:

| Tab | Settings |
|---|---|
| General | Scrollback length, scrollbar position, confirmation before closing a running level, and whether Quit to shell shows below the prompt during a level. |
| Appearance | Terminal text size, cursor shape and blinking, background opacity. |
| Colors | Color presets from xfce4-terminal. |
| Clipboard | Paste into confirm prompts, paste into every prompt, copying warning text, drag and drop. All are off by default. |
| Game | Timer, choice colors, level hints, confirmation wording, storage choice, and controls to clear progress or history. |

The Settings submenu of the Applications menu opens the desktop settings:

| Dialog | Settings |
|---|---|
| Settings Manager | Every dialog below, with a search field. |
| Appearance | Theme (follow the system, light, dark, high contrast), Adwaita or system cursor, interface font size, interface scale. |
| User Account | Username shown in terminal prompts and the login screen. |
| Desktop | Wallpaper (the ten wallpapers Xfce ships and twelve contest entries), desktop icon size, single click to open. |
| Keyboard | Application shortcuts for the terminal and for showing the desktop. |
| Panel | Dock hiding, 24 hour clock, date in the clock. |
| Window Manager | Title font size and alignment, window button layout (drag the buttons as in Xfce), optional hover backdrop, focus model, title bar double click, snapping and tiling. |
| Window Manager Tweaks | Compositor on or off, shadows, opacity of inactive, moving, resizing and popup windows, animations, and reduced-motion override. |

Settings, cleared levels and command history are kept in sessionStorage by default, so they end with the tab. In the Game tab you can choose to remember them on this device, in localStorage. Local keys use the `bricked.` namespace.

## Accessibility

- Every prompt is a real labeled text field. The visible line and block cursor are drawn next to it and hidden from assistive technology. Tapping anywhere in the terminal focuses the prompt and opens the phone keyboard.
- Every printed option, trap line and checklist line is a real button, and checklist lines are checkboxes with their state announced.
- Menus follow the WAI-ARIA menu pattern with arrow keys, Home, End and Escape. Settings dialogs and terminal tabs follow the tabs pattern. The window button editor works with the arrow keys.
- Warnings are written in sentence case and shouted with CSS, so screen readers read words and do not spell them out. Banner rules, prompt strings and window decoration are hidden from assistive technology.
- A polite live region announces timer warnings, invalid answers, paste refusals and new sections.
- The timer can be turned off. Answers ignore letter case and extra spaces.
- A high contrast theme, an interface scale and separate text sizes for the terminal and the interface are in the settings.
- Touch screens get larger targets, and on small screens every window is maximized.
- Animations stop under `prefers-reduced-motion` and when effects are turned off. The terminal cursor is exempt, since its blinking has its own setting. Focus stays visible in forced colors mode.

## Files

| Path | Contents |
|---|---|
| `index.html` | The page. |
| `docs/` | Markdown guides for gameplay, commands, settings, saved data, accessibility, development, and licenses. |
| `css/style.css` | CSS entry point; imports the ordered component stylesheets in `css/`. |
| `css/base.css`–`css/responsive.css` | Theme/base, desktop, terminal, dialogs, boot screens, settings, apps and responsive styles. |
| `js/core/util.js` | DOM and storage helpers. |
| `js/core/doc.js` | Help, logs and tables without preformatted text. |
| `js/core/settings.js` | Settings, progress and history. |
| `js/core/apply.js` | Applies settings to the page, color presets, wallpapers, shortcuts and the user name. |
| `js/data/levels.js` | Chapter 1 levels and the invasion boss. |
| `js/data/levels2.js` | Chapters 2 and 3, the other bosses, the quiz boss and the chapter order. |
| `js/data/files.js` | README, SOURCES and the font license. |
| `js/data/license-text.js` | GPL text for Mousepad and cat. |
| `js/desktop/menu.js` | Popup menus and menu bars. |
| `js/desktop/wm.js` | Window manager. |
| `js/desktop/panel.js` | Top panel, dock and desktop icons. |
| `js/apps/shell.js` | Shell and game engine. |
| `js/apps/terminal.js` | xfce4-terminal. |
| `js/apps/thunar.js` | File manager. |
| `js/apps/mousepad.js` | Text viewer and the manual window. |
| `js/apps/dialogs.js` | GTK building blocks, terminal settings, About, Log Out and the greeter. |
| `js/apps/bricking.js` | The Brick this system easter egg: shutdown log, firmware splash with a read-only Setup and a boot menu, GRUB, the installer-style firmware tool and the reboot. |
| `js/apps/settings-ui.js` | Settings Manager and the desktop settings dialogs. |
| `js/main.js` | Boot. |
| `fonts/` | JetBrains Mono and `OFL.txt`. |
| `icons/` | elementary-xfce icons, `LICENSE` and `AUTHORS`. |
| `cursors/` | Adwaita cursors at two sizes and their licences. |
| `backgrounds/` | Xfce wallpapers, Xfce contest entries and `CREDITS.md`. |
| `LICENSE` | GNU General Public License, version 3. |

To add a level, add an object to `js/data/levels2.js` and put it in the chapter list at the end of that file. Stage types are `confirm`, `trap`, `verdict` and `quiz`. A trap stage can set `ask`, the sentence above its lines. A quiz stage holds `questions` (each with `q`, four `options`, the `answer` index and `explain`), a prize `ladder`, the `safe` question indices and `seconds` per question. Every stage needs a `fail` object with a `title` and a `log`, and confirm stages have one for `timeout` and one for `wrong`. A verdict with `answer: "any"` needs `outcomes` for `abort` and `proceed`, and records the choice. Column output in trap lines and context lines lines up when its fields are separated by two or more spaces.

## Licenses

The game code (HTML, CSS and JavaScript) is free software: you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation, either version 3 of the License, or (at your option) any later version. It is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See `LICENSE`.

Bundled third party files keep their own licences:

| Part | Author and source | License | Notes |
|---|---|---|---|
| `icons/` | elementary-xfce, Shimmer Project | GNU GPL version 3 | See `icons/LICENSE` and `icons/AUTHORS`. |
| `cursors/` | Adwaita, GNOME Project, adwaita-icon-theme 46.0 | GNU LGPL version 3 or CC BY-SA 3.0 | See `cursors/COPYING`. |
| `backgrounds/` | Xfce artists, xfdesktop and the Xfce wallpaper contests | CC BY-SA 4.0 | See `backgrounds/CREDITS.md`. |
| `fonts/` | JetBrains Mono, The JetBrains Mono Project Authors | SIL Open Font License 1.1 | See `fonts/OFL.txt`. |
| Window colors | Greybird, Shimmer Project | GPL version 2 or later, or CC BY-SA 3.0 | Only the color values are used. The title bars and buttons are drawn in CSS and SVG. |
