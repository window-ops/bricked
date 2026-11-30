# Scenario catalog

Levels are listed in the order used by the chooser. `./bricked --level N` starts a level directly; `./bricked --list` shows the same order in the game.

## Chapter 1: Computers

| Level | Title | Main challenge |
|---:|---|---|
| 1 | Firmware flash | Check the device and type confirmations before rewriting its startup software. |
| 2 | Disk overwrite | Find the wrong target disk in command output. |
| 3 | Recursive delete | Decide when a recursive delete is unsafe. |
| 4 | Bootloader and kernel removal | Spot the misleading command that removes startup files. |
| 5 | Permissions | Distinguish a narrow permission fix from changes that lock users out. |
| 6 | Production database | Inspect the target before a database operation. |

## Chapter 2: Devices

| Level | Title | Main challenge |
|---:|---|---|
| 7 | Swollen laptop battery | Recognize a battery that should not be charged or punctured. |
| 8 | Phone bootloader relock | Check device state before relocking its bootloader. |
| 9 | Smart fridge to normal fridge | Find the risky instruction and choose how to proceed. |
| 10 | Toaster update mid toast | Decide whether it is safe to interrupt an update. |
| 11 | Unsubscribe the heated seats | Evaluate a subscription cancellation and what it controls. |
| 12 | Printer ink DRM | Identify cartridge restrictions in the printer output. |
| 13 | Disrupting Windows Automatic Repair | Choose whether to stop automatic repair. |
| 14 | Linux on a toothbrush | Find the hidden risk in the device output. |
| 15 | Coffee machine rm -rf | Decide whether a destructive-looking command is appropriate. |
| 16 | Smart bed offline | Choose how to respond when a connected bed loses service. |
| 17 | Disable the washing machine AI | Type the confirmation to turn off the machine's AI features. |

## Chapter 3: Policy

| Level | Title | Main challenge |
|---:|---|---|
| 18 | A minor customary violation of international law | Judge a choice against international rules and its consequences. |
| 19 | Internet shutdown | Evaluate actions during a network shutdown. |
| 20 | Music ban | Read the warning around a music restriction. |
| 21 | Installing Red Star OS | Find the concern in the operating-system information. |
| 22 | A public benefit corporation in the red | Consider the company's public purpose and financial position. |
| 23 | The social democrats' last stand | Evaluate political choices and their precedents. |

## Final bosses

| Level | Title | Main challenge |
|---:|---|---|
| 24 | The imperialist invasion | Navigate a multi-stage political and historical scenario. |
| 25 | The smart home uprising | Respond to a multi-stage connected-home failure. |
| 26 | Cloud region outage | Work through a multi-stage cloud outage. |
| 27 | Forced update at 99 percent | Handle a forced update near completion. |
| 28 | Your own bash history | Find the danger in shell history. |
| 29 | No parts left, and you are poor | Balance repair choices against cost and available parts. |
| 30 | Who Wants to Be a Brickionaire? | Answer fifteen quiz questions with two lifelines, or walk away with your winnings. |

Real-world scenarios can include a case file, source links, and a counterargument. The game renders each stage from data in `js/data/levels.js` and `js/data/levels2.js`.
