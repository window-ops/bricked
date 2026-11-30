# Accessibility

Bricked uses HTML controls for prompts, choices, checklists, menus, tabs, and settings rather than drawing the entire interface into a canvas.

- Prompts are labeled text fields. Their visible terminal line and cursor are separate from the input used by keyboards and assistive technology.
- Choices and trap lines are buttons. Checklist items expose checked state.
- Menus support arrow keys, Home, End, and Escape. Terminal tabs support Left/Right and Delete. The titlebar layout editor supports keyboard movement.
- A live region announces errors, timer warnings, paste refusals, and new sections.
- The timer can be disabled. The player can hide choice colors and the mechanic/timer hint.
- The high-contrast theme, interface scaling, and separate interface and terminal text sizes can improve readability.
- Touch devices receive larger targets; narrow screens maximize windows.
- Animations honor the system reduced-motion setting. The optional override allows effects despite that setting. Terminal cursor blinking is controlled separately.
- Color is not the only means of interacting: choices retain labels and can be submitted by typing their keys.

Clipboard blocking is optional and off by default because it can interfere with assistive tools. Focus rings appear after keyboard navigation and remain available in forced-colors mode.

