# Gameplay

Bricked teaches caution by placing realistic warnings around risky choices. Each level is a sequence of stages. A correct response advances the scenario; a wrong response or expired timer prints a fictional failure report. The game does not execute the dangerous commands shown in its stories.

## Chapters and scenarios

| Group | Scenarios |
|---|---|
| Chapter 1: Computers | Firmware flash, disk overwrite, recursive delete, bootloader and kernel removal, permissions, production database. |
| Chapter 2: Devices | Swollen laptop battery, phone bootloader relock, smart fridge, toaster update, heated seats, printer ink restrictions, Windows repair, Linux on a toothbrush, coffee machine, smart bed, washing-machine AI. |
| Chapter 3: Policy | International law, internet shutdown, music ban, Red Star OS, a public-benefit company in financial trouble, social-democratic politics. |
| Final bosses | Imperialist invasion, smart-home uprising, cloud-region outage, forced update at 99 percent, bash history, repair costs with no parts or money, and the Who Wants to Be a Brickionaire? quiz. |

Some levels include case files, source links, and an opposing view where the issue is disputed. Run `cat SOURCES` to see source links used by the scenarios.

See the [scenario catalog](scenarios.md) for the level-by-level list.

## Stage types

- **Timed confirmation:** Read the warning and type the requested sentence. A checklist, when shown, must be completed first. The timer can be made longer or turned off.
- **Trap:** Read the output and select the line that reveals the danger. The surrounding warning may claim that checks passed.
- **Verdict:** Choose whether to abort or proceed. Some policy decisions accept either choice and explain its consequences; other levels have one safe choice.

Failures show a title, an explanation, and a simulated command log. Some successful verdicts show why the choice was safe and continue to a debrief.

## Confirmation wording

By default, the setting **Accept small wording variations** is on. You still type the complete answer yourself. It accepts harmless differences such as an optional word like “that,” common contractions, punctuation, capitalization, and spacing. The words that carry the meaning and their order must still match; spelling mistakes, missing content, or a different answer are not treated as equivalent.

Turn this setting off in Terminal Preferences > Game to require the displayed sentence (case and repeated spaces are still ignored). Anti-paste settings are independent of wording matching.

## Choice colors and hints

Terminal Preferences > Game controls two separate hints:

- **Color safe and dangerous choices** uses green and red labels to indicate which choices are safe or dangerous. Disable it for a less revealing game.
- **Show the level mechanic and timer** displays the stage type and current timer before a level begins.

