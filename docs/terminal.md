# Terminal and command reference

The terminal imitates `xfce4-terminal`, but its shell is a small command interpreter written for the game. It does not launch operating-system commands or modify files on the computer.

## Commands

| Command | What it does |
|---|---|
| `./bricked` or `bricked` | Start at the first level. |
| `./bricked --list`, `./bricked -l` | Open the level chooser. |
| `./bricked --chapter N`, `./bricked -c N` | Start the selected chapter: `1` Computers, `2` Devices, `3` Policy. |
| `./bricked --boss`, `./bricked -b` | Choose a final boss. |
| `./bricked --level N`, `./bricked -L N`, `play N` | Start level number `N`. Level numbers start at 1. |
| `play`, `start` | Start from level 1. |
| `levels`, `boss` | Open the level or final-boss chooser. |
| `--timer MODE`, `timer MODE` | Set the timer to `standard`, `relaxed`, or `off`. `timer` without a mode opens a chooser. |
| `settings`, `prefs` | Open terminal preferences. |
| `thunar` | Open the simulated file manager at Home. |
| `mousepad FILE`, `cat FILE` | Open or print `README`, `SOURCES`, or `LICENSE`. `mousepad fonts/OFL.txt` opens the font license. |
| `ls`, `pwd`, `whoami`, `uname -a`, `date`, `echo TEXT`, `history` | Show simulated shell information or saved command history. |
| `clear`, `reset` | Clear the terminal screen, or reset the current terminal session. |
| `welcome`, `motd` | Show the terminal welcome screen again. |
| `help`, `man` | Show help. `./bricked --help` shows game options; `./bricked --version` shows version and license information. |
| `exit`, `logout` | Close the current terminal tab. |

Commands such as `rm`, `dd`, `wipefs`, `flashrom`, `chmod`, `chown`, `apt`, and `sudo` are refused at the shell. To practice their scenarios, use the corresponding game levels.

## Keys and typing

| Key | Action |
|---|---|
| Up / Down | Browse command history at the shell prompt. |
| Ctrl+C | Quit the active game prompt. |
| Ctrl+L | Clear the terminal. |
| F10 | Open the menu bar. |
| Shift+F10 or Context Menu | Open the context menu. |
| Left / Right | Move the text cursor within the answer. |
| Enter | Submit a command or answer. |
| `q` | Quit from a game prompt or chooser when offered. |
| Delete while focused on a terminal tab | Close that tab. |

Each terminal window has its own tabs. The menubar, tab context menu, and close controls can open, switch, move, and close tabs. Closing a tab with a level in progress asks for confirmation when that preference is enabled.

## Simulated files

The file manager has a fixed in-memory file tree. It includes Home, Desktop, `~/bricked`, sample text files, and fonts. System folders appear locked. This is a teaching surface, not a view of the host computer's files.

