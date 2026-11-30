# Getting started

## Open the game

Open `index.html` in a modern browser. The app is static as it has no build step, server requirement, account, or network dependency for normal play. A local web server can be used during development, but is not required to play.

The page opens a simulated Xfce desktop. By default a maximized terminal opens with the welcome screen and a focused prompt. In Terminal Preferences, turn off **Open a terminal automatically at login** to open directly to the desktop instead.

## First steps

At the prompt, try one of these:

| Command | Result |
|---|---|
| `./bricked` | Start the first level. |
| `./bricked --list` | Browse all levels. |
| `./bricked --boss` | Choose a final boss. |
| `help` | Read the shell and game help. |
| `welcome` | Show the welcome screen again. |
| `thunar` | Open the simulated file manager. |
| `settings` | Open terminal preferences. |

Use the Applications menu, desktop icons, panel, and dock to open other windows. The terminal and desktop are simulations; commands never run on your computer.

## Save choice

Settings, cleared-level progress, and command history are kept in this tab by default. The first time an eligible user leaves the page, the browser may ask whether to stay or leave. Choosing **Leave** opts into saving the current data in this browser. Later page exits do not repeat the prompt. You can change this choice at any time in Terminal Preferences > Game > Saved data.

