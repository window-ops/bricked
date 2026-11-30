# Development notes

Bricked is a static browser application built with plain HTML, CSS, and JavaScript. No bundler, framework, package install, or network service is required. Open `index.html` to run it; a local HTTP server can also be used while developing.

## Loading order

`index.html` loads `css/style.css` before the page content; it imports the component stylesheets in source order. Keep that import order because later sheets contain responsive overrides. The page then loads shared DOM helpers, document rendering, settings, settings application, level and file data, menu/window/panel systems, shell and apps, then `main.js`. Keep script dependencies in this order: later scripts use the `window.B` namespace established by earlier scripts.

At startup, the panel is built and the terminal is opened after the initial document layout when `term.openAtLogin` is enabled. Terminal contents are assembled before its window is shown. Apps create windows through `B.wm.create`; pass a `parent` when the new window belongs to another window. Use `centerOnDesktop: true` for a session-level dialog that should ignore the active window's bounds. `onClose` may return `false` to keep a window open and is skipped by forced closes such as Log Out; put timer and listener cleanup in `onDestroy`, which runs on every close.

## Important files

| File | Responsibility |
|---|---|
| `index.html` | Document structure and script load order. |
| `css/style.css` | CSS entry point; preserves the cascade order for the component sheets. |
| `css/base.css`, `desktop.css`, `terminal.css` | Theme/base rules, desktop chrome and windows, terminal and game styles. |
| `css/dialogs.css`, `boot.css`, `settings.css` | Dialogs, firmware/boot screens, settings and wallpaper styles. |
| `css/apps.css`, `responsive.css` | App-specific styling, motion/accessibility rules and responsive overrides. |
| `js/core/util.js` | DOM helpers, namespaced browser storage, keyboard modality and shared utilities. |
| `js/core/doc.js` | Semantic rendering for help, logs, tables, and documents. |
| `js/core/settings.js` | Defaults, validation, preferences, progress, and command history. |
| `js/core/apply.js` | Apply settings and shortcuts to the interface. |
| `js/desktop/menu.js` | Menubars, popup menus, and entry context menus. |
| `js/desktop/wm.js` | Window creation, placement, stacking, focus, moving, resizing, shade, minimize, maximize, and tile. |
| `js/desktop/panel.js` | Panels, desktop icons, window list, clock, menus, and launchers. |
| `js/apps/shell.js` | Shell command dispatch, prompts, timers, and game stage engine. |
| `js/apps/terminal.js` | Terminal window, tabs, menu actions, and terminal-level preferences. |
| `js/apps/thunar.js`, `mousepad.js` | Simulated file manager and read-only document viewer. |
| `js/apps/dialogs.js`, `settings-ui.js` | Dialogs, session greeter, and settings windows. |
| `js/apps/bricking.js` | The Brick this system easter egg in About System: shutdown, firmware splash, read-only Setup, boot menu, GRUB, firmware tool, reboot. |
| `js/data/levels.js`, `levels2.js` | Scenario data and chapter/boss ordering. |
| `js/data/files.js`, `license-text.js` | Simulated files and bundled license text. |

## Adding a level

Add the level object to `js/data/levels.js` or `js/data/levels2.js`, then include it in `BRICKED_LEVELS` in `levels2.js`. Each level has an ID, title, mechanic, brief, stages, and completion text. The stage renderer supports `confirm`, `trap`, `verdict`, and `quiz`.

- A `confirm` stage needs a phrase, time limit, and `fail.timeout` and `fail.wrong` descriptions.
- A `trap` stage needs candidate lines and the index/indices of the dangerous line.
- A `verdict` stage needs its expected answer and failure details. Use `answer: "any"` with an outcome for each choice when both choices should be recorded and explained rather than marked wrong.
- Add a source list and case file for real-world events. Keep the source URLs with the scenario data so `cat SOURCES` can collect them.
- Make warning and failure text clear when read without styling. Use sentence case; CSS supplies visual emphasis.

Confirmation matching is strict about meaningful words and their order. The optional variant mode only normalizes harmless filler words, contractions, punctuation, case, and spacing; it does not use a semantic model or accept spelling errors.

## Adding a preference

Add a default to `DEFAULTS` in `settings.js`, render its control in the owning settings dialog, and apply it from `apply.js` or an `onChange` listener. Preserve type validation in `load()`. Store only app data through `B.store` so all data keys retain the `bricked.` namespace.

