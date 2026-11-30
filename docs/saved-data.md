# Saved data and privacy

Bricked stores its preferences, cleared-level IDs, and command history in browser storage. It has no account service and does not send this data to a server.

## Storage choices

- **Keep for this tab only** uses `sessionStorage`. Data ends with the browser tab.
- **Remember on this device** uses `localStorage`. Data remains in that browser until cleared.

When switching modes, Bricked moves its known data keys between the two stores. Local keys use the `bricked.` prefix so they do not conflict with other programs on the same site: `bricked.prefs`, `bricked.cleared`, and `bricked.history`. The `bricked.storage` marker in local storage remembers a choice to keep data on this device. In tab-only mode, preferences, progress, history, and the one-time leave-prompt state use session storage.

The first eligible page exit in tab-only mode asks whether to stay or leave. Choosing Leave closes the tab and its temporary data ends with it. Choosing Stay shows a hint that links to the storage setting. The browser controls the exact wording and appearance of its before-unload prompt.

## Clearing data

In Terminal Preferences > Game, **Forget cleared levels** clears completion progress and **Clear command history** erases the stored shell history. The browser's site-data controls can remove all Bricked data. Clearing all data does not erase it from other browser profiles or devices.

Logging out closes windows and shows the greeter; it does not delete stored data. If all progress and history are deleted, the user can still log out normally.

