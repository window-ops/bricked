# Settings reference

Open terminal preferences with **Edit > Preferences** or `settings`. Open desktop settings from **Applications > Settings**. Changes apply immediately and are stored under the app's `bricked.` storage namespace.

## Terminal Preferences

### General

| Setting | Effect |
|---|---|
| Scrollback | Maximum number of terminal output blocks retained; unlimited is available. |
| Scrollbar | Place it at the right or left, or hide it. |
| Confirm closing a running level | Ask before closing a terminal or tab with a level in progress. |
| Show “Quit to shell” | Show a button below game prompts. It disappears when that prompt is resolved. Typing `q` and Ctrl+C remain available. |
| Open a terminal automatically at login | Open the maximized welcome terminal when the page or simulated session starts. |

### Appearance and Colors

Set the terminal font size, block/I-beam/underline cursor, cursor blinking, and background opacity. Tango follows the light or dark style. Other presets use their own palette in either style. Transparency requires compositing to be enabled.

### Clipboard

The four optional rules block pasting into confirmation prompts, block pasting into every prompt, block copying warning text, or block drag-and-drop. They are off by default for people who rely on assistive technology.

### Game

| Setting | Default | Effect |
|---|---:|---|
| Timer | Standard | Timed stages use the standard time. Relaxed gives three times as long; Off removes the timer. |
| Color safe and dangerous choices | On | Uses green and red to indicate which answer is right or wrong. |
| Show the level mechanic and timer | On | Shows stage type and timer before a level begins. |
| Accept small wording variations | On | Accepts optional filler words, common contractions, punctuation, case, and spacing differences while still requiring the player to type the answer. |
| Saved data | This tab only | Choose tab-only `sessionStorage` or persistent browser `localStorage`. |

The Game tab also has separate actions to forget cleared levels and clear command history. Both ask for confirmation.

## Desktop Settings

| Dialog | Settings |
|---|---|
| Appearance | Follow system, Greybird/light, Greybird-dark, or high contrast; Adwaita or system cursor; interface font size and scale. |
| User Account | Username used in the terminal and greeter. Names are lowercase, begin with a letter or underscore, and may contain digits, hyphens, or underscores. `root` is disabled. |
| Desktop | The ten wallpapers Xfce ships, twelve Xfce contest entries, icon size, and single-click activation. |
| Panel | Dock hiding, 24-hour clock, and date display. |
| Keyboard | Change the terminal and Show Desktop shortcuts. |
| Window Manager | Title size and alignment, button layout, focus model, snapping, tiling, and title-bar double-click action. |
| Window Manager Tweaks | Compositing, popup/dock/window shadows, opacity, animations, and reduced-motion override. |

By default, safe and dangerous titlebar button hovers change only the icon color; **Show a background highlight on hover** adds a backdrop. Animations respect the system reduced-motion preference unless the override is enabled. The terminal cursor has its own blink setting.

