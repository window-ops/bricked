# Desktop, windows, and applications

The desktop is modeled on Xfce and Greybird. It contains a top panel, desktop icons, a window layer, and a bottom dock. It is an interface simulation rather than a Linux desktop session.

## Panels and desktop

- The top panel has Applications, a scrollable window list, clock, and session menu. When the list overflows, left and right arrows show where more windows are available; use the arrows, the mouse wheel, or Left/Right keys to scroll.
- The dock has Show Desktop, application launchers, and a Home-folder menu. Its hide behavior is configurable.
- Desktop icons are File System, Home, and Trash. Activate them with the configured single- or double-click behavior. A middle click on the desktop opens the window list.
- Application shortcuts default to Ctrl+Alt+T for a terminal and Ctrl+Alt+D to show the desktop.

## Window behavior

Title bars have app-menu, shade, minimize, maximize, and close controls, arranged by the Window Manager button layout. Hovering changes button icon color; a backdrop highlight is optional. Double-clicking the app icon does not close the window. Double-clicking elsewhere on the title bar uses the configured maximize, shade, minimize, or no-action setting.

Drag a title bar to move a window; drag the lower-right grip to resize it. New windows that match an open window's size are offset so they do not completely cover it. Windows can snap to other windows and screen edges. With tiling enabled, dropping at the left or right edge tiles half the desktop; dropping at the top maximizes. Shade collapses a window to its title bar while retaining the bottom frame edge. On small screens, normal windows maximize.

Dialogs normally center over their parent window. A few session-level dialogs, such as Log Out, center on the desktop independently of whichever window is active. A child dialog is not allowed to appear outside the desktop work area.

## Included applications

- **Terminal:** tabbed shell and game.
- **Thunar File Manager:** browse the simulated file tree; Back, Forward, Up, Home, and Places navigate it. Protected system folders are shown as inaccessible.
- **Mousepad:** read-only viewer for bundled documents.
- **Settings Manager:** searches and opens desktop and terminal settings.
- **About System:** Debian 13 system details and the purpose-built Bricked Game System edition.
- **About Bricked, Help, and Log Out:** game credits, contextual help, and a simulated LightDM-style greeter.

Logging out closes open windows and shows the greeter. The username can be changed in Settings > User Account or at the greeter. Cancel on the greeter signs in with the saved username. Logging out does not erase settings, cleared levels, or history.

