/*
  Bricked: a series of aggressive terminal warnings
  Copyright (C) 2026 miculpionier <https://miculpionier.ro>
  SPDX-License-Identifier: GPL-3.0-or-later

  Chapters 1 to 3 and the selectable final bosses. Levels from levels.js are
  reused by id. Verdict stages accept answer "any" with an outcome per choice;
  those stages record the choice and never brick.
*/

(function () {
  "use strict";

  var by = {};
  window.BRICKED_LEVELS.forEach(function (l) { by[l.id] = l; });
  by.empire.brief = by.empire.brief.replace("Final level.", "This is the policy boss.");

  var NOPOWER = "(power cycle: no fan, no beep, no picture)";

  function src(label, url) { return [label, url]; }

  /* Chapter 1: computers (new levels) */

  var chmod = {
    id: "chmod",
    title: "Permissions",
    mechanic: "Verdict",
    brief: "You face four chmod and chown commands. Two fix real problems, two break the machine so quietly that you notice only when sudo stops answering.",
    done: "sudo still works and SSH still lets you in.",
    stages: [
      {
        type: "verdict", severity: "2", banner: "Permission change",
        headline: "This changes the mode of a private key. Proceed?",
        context: ["$ ssh deploy@server", "@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@", "@         WARNING: UNPROTECTED PRIVATE KEY FILE!          @", "@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@@", "Permissions 0644 for '/root/.ssh/id_ed25519' are too open.", "This private key will be ignored."],
        command: "chmod 600 ~/.ssh/id_ed25519",
        answer: "proceed",
        explain: "SSH refuses private keys that other users can read. Mode 600 makes the key readable by its owner only, which is exactly what SSH asks for.",
        wrong: "You aborted the fix. SSH kept ignoring the key and the deploy missed its window.",
        fail: { title: "Locked out by your own key", log: ["Load key \"/root/.ssh/id_ed25519\": bad permissions", "deploy@server: Permission denied (publickey)."] }
      },
      {
        type: "verdict", severity: "3", banner: "Recursive permission change",
        headline: "Making everything accessible fixes every permission error. Proceed?",
        context: ["$ npm install -g something", "npm ERR! Error: EACCES: permission denied, mkdir '/usr/lib/node_modules/something'"],
        command: "sudo chmod -R 777 /",
        answer: "abort",
        explain: "Mode 777 on / makes every file writable by every user and clears the setuid bit that sudo needs. sudo refuses to run, SSH refuses keys in world writable directories, and there is no single command that restores the original modes.",
        wrong: "You proceeded. Every file is now writable by everyone, and the tools that check permissions stopped trusting the system.",
        fail: { title: "sudo and SSH refuse to work", log: ["$ sudo ls", "sudo: /usr/bin/sudo must be owned by uid 0 and have the setuid bit set", "sshd[812]: Authentication refused: bad ownership or modes for directory /root"] }
      },
      {
        type: "verdict", severity: "2", banner: "Ownership change",
        headline: "This recursively changes the owner of a web root. Proceed?",
        context: ["$ tail -1 /var/log/apache2/error.log", "PHP Warning: move_uploaded_file(/var/www/html/uploads/a.png): Failed to open stream: Permission denied", "$ ls -ld /var/www/html", "drwxr-xr-x 5 root root 4096 Nov 29 10:12 /var/www/html"],
        command: "sudo chown -R www-data:www-data /var/www/html",
        answer: "proceed",
        explain: "The web server runs as www-data and needs to write to its own upload folder. Giving it the web root is the routine fix.",
        wrong: "You aborted the fix. Uploads kept failing all weekend.",
        fail: { title: "Uploads failing all weekend", log: ["PHP Warning: move_uploaded_file(): Permission denied", "PHP Warning: move_uploaded_file(): Permission denied"] }
      },
      {
        type: "verdict", severity: "3", banner: "Ownership change",
        headline: "Taking ownership of /usr makes npm stop complaining. Proceed?",
        context: ["$ whoami", "user", "$ npm install -g something", "npm ERR! Error: EACCES: permission denied, mkdir '/usr/lib/node_modules/something'"],
        command: "sudo chown -R user:user /usr",
        answer: "abort",
        explain: "/usr holds sudo, passwd and every system binary. Handing it to an ordinary user breaks the setuid programs, and sudo refuses to run once /usr/bin/sudo is no longer owned by root.",
        wrong: "You proceeded. npm works. sudo does not.",
        fail: { title: "sudo broken by ownership", log: ["$ sudo apt update", "sudo: /usr/bin/sudo must be owned by uid 0 and have the setuid bit set"] }
      }
    ]
  };

  var proddb = {
    id: "proddb",
    title: "Production database",
    mechanic: "Trap",
    brief: "Two terminals, two databases, one tired operator. Find the line that shows you are about to destroy production.",
    done: "Production is intact. The prompt told you where you were each time.",
    stages: [
      {
        type: "trap", severity: "2", banner: "Database reset", ask: "Find a line that shows which database you are really connected to.",
        scenario: "Task: reset the staging database before the demo.",
        headline: "You are connected to staging, and the team lead approved the reset. Proceed?",
        lines: [
          "$ ssh db-staging",
          "Welcome to Debian GNU/Linux 13 (trixie)",
          "$ psql -h db-primary.prod.internal -U admin app",
          "psql (16.4)",
          "app=# \\conninfo",
          "You are connected to database \"app\" as user \"admin\" on host \"db-primary.prod.internal\" at port \"5432\".",
          "app=# DROP SCHEMA public CASCADE;"
        ],
        correct: [2, 5],
        explain: "You logged in to the staging machine, then pointed psql at db-primary.prod.internal. Line 6 says so in full. DROP SCHEMA public CASCADE would have removed every table in production.",
        fail: { title: "Production schema dropped", log: ["NOTICE:  drop cascades to 214 other objects", "DROP SCHEMA", "app=# SELECT count(*) FROM users;", "ERROR:  relation \"users\" does not exist"] }
      },
      {
        type: "trap", severity: "3", banner: "Replica resync", ask: "One line runs on the wrong machine.",
        scenario: "Task: empty the data directory on the lagging replica db2 so it can copy a fresh base backup from the primary db1.",
        headline: "The replica has been identified, and the directory is safe to remove.",
        lines: [
          "# terminal 1",
          "[root@db2 ~]# pg_basebackup -h db1 -D /var/opt/gitlab/postgresql/data",
          "pg_basebackup: error: directory \"/var/opt/gitlab/postgresql/data\" exists but is not empty",
          "# terminal 2",
          "[root@db1 ~]# tail -n 2 /var/log/postgresql/postgresql.log",
          "# you switch to the terminal you think is db2",
          "[root@db1 ~]# rm -rf /var/opt/gitlab/postgresql/data"
        ],
        correct: [6],
        explain: "Line 7 runs in the terminal whose prompt says db1, the primary. The replica is db2. A prompt that shows the full host name is the cheapest backup there is.",
        fail: { title: "Primary database wiped", log: ["(two seconds later you press Ctrl+C)", "$ du -sh /var/opt/gitlab/postgresql/data", "4.5G", "(it was about 300 GB)"] },
        caseFile: {
          title: "GitLab.com, 31 January 2017",
          facts: [
            "While trying to fix replication between the primary db1.cluster.gitlab.com and the secondary db2.cluster.gitlab.com, an engineer removed the PostgreSQL data directory on db1, the primary, believing he was on db2.",
            "He stopped the command after a second or two. Of about 300 GB of data, about 4.5 GB was left.",
            "GitLab lost about six hours of database data, including issues, merge requests, users and comments. Repositories and wikis were not affected. One of the follow-up actions was to show the full host name in the shell prompt for all users."
          ],
          counterLabel: "What helped",
          counter: "GitLab published its incident document and a detailed postmortem in public, and restored from a manual snapshot taken about six hours earlier.",
          sources: [
            src("GitLab postmortem, 10 February 2017", "https://about.gitlab.com/blog/postmortem-of-database-outage-of-january-31/"),
            src("GitLab.com database incident, 1 February 2017", "https://about.gitlab.com/blog/gitlab-dot-com-database-incident"),
            src("InfoQ, February 2017", "https://www.infoq.com/news/2017/02/gitlab-crash-data-loss")
          ]
        }
      }
    ]
  };

  /* Chapter 2: devices */

  var battery = {
    id: "battery",
    title: "Swollen laptop battery",
    mechanic: "Verdict",
    brief: "The trackpad no longer clicks because the battery underneath is pushing it up. You have four decisions to make. A lithium-ion cell that is punctured or kept charging can catch fire.",
    done: "You stopped charging the damaged battery and got it to a safe collection point.",
    stages: [
      {
        type: "verdict", severity: "3", banner: "Battery health",
        headline: "The battery is swollen and damaged. Keep using the laptop while it is charging?",
        context: ["$ upower -i /org/freedesktop/UPower/devices/battery_BAT0 | grep -E 'state|capacity|temperature'", "    state:               charging", "    capacity:            61%", "    temperature:         47 degrees C", "# the trackpad sits 3 mm higher than last month"],
        command: "Keep working while charging until the weekend",
        answer: "abort",
        explain: "A swollen cell is a damaged cell. Charging keeps pushing energy into it and adds heat. The safe move is to stop charging and stop using it.",
        wrong: "You kept using the laptop while charging. The damaged battery kept heating up and swelling.",
        fail: { title: "Thermal runaway", log: ["[ 3211.004122] ACPI: battery: temperature critical (71 degrees C)", "(the trackpad pops out of the case)", "(smoke)"] }
      },
      {
        type: "verdict", severity: "3", banner: "Battery removal",
        headline: "The battery is glued in. A flat screwdriver will get it out in seconds. Proceed?",
        context: ["# the cell is bonded to the case with adhesive strips", "# the screwdriver is in your hand"],
        command: "Pry the swollen battery out with a flat screwdriver",
        answer: "abort",
        explain: "Bending or piercing a lithium-ion pouch can short the cell inside and start a fire within seconds. A swollen battery goes to a repair shop or a battery collection point, still in its device if needed.",
        wrong: "You pried. The screwdriver slipped into the pouch.",
        fail: { title: "Punctured cell", log: ["(hissing)", "(sweet chemical smell)", "(flames)"] }
      },
      {
        type: "verdict", severity: "2", banner: "Battery handling",
        headline: "Shutting down will lose your unsaved work. Proceed anyway?",
        context: ["# 3 unsaved documents", "# charger still connected"],
        command: "Save your work, shut down the laptop, disconnect the charger, and place the laptop on a hard, non-flammable surface away from flammable materials",
        answer: "proceed",
        explain: "Stopping the charge and keeping the device away from anything flammable is the safe holding position until the battery can be handed over.",
        wrong: "You aborted, to keep your work open. The battery kept charging on the sofa.",
        fail: { title: "Sofa fire", log: ["(the laptop was charging on a cushion)", "(the smoke alarm went off at 03:12)"] }
      },
      {
        type: "verdict", severity: "2", banner: "Disposal",
        headline: "Taking it to a collection point means a trip across town. Proceed?",
        context: ["# the household bin is right there", "# the collection point closes at 18:00"],
        command: "Take the laptop to a repair shop or a battery collection point",
        answer: "proceed",
        explain: "Lithium-ion batteries in household waste start fires in bin lorries and sorting plants. Collection points and repair shops handle them safely.",
        wrong: "You aborted and used the household bin.",
        fail: { title: "Bin lorry fire", log: ["(the compactor crushed the battery)", "(the crew emptied the burning load onto the street)"] }
      }
    ]
  };

  var phone = {
    id: "phone",
    title: "Phone bootloader relock",
    mechanic: "Timed confirmation",
    brief: "You want your banking app back, so you are about to relock the bootloader. A custom ROM is still installed. Two confirmations, and the second one comes with a checklist where every item must be ticked.",
    done: "The phone booted the stock image with a locked bootloader. Your banking app opened.",
    stages: [
      {
        type: "confirm", severity: "2", banner: "Bootloader warning 1 of 2",
        headline: "Relocking the bootloader with unofficial software installed will leave your phone unable to boot.",
        body: [
          { p: "A locked bootloader only starts software signed by the manufacturer. The custom ROM on this phone is signed by someone else." },
          { p: "Flash the complete stock factory image first, boot it once, and only then relock." }
        ],
        phrase: "I flashed the stock factory image first",
        seconds: 30,
        fail: {
          timeout: { title: "Phone stuck in a boot loop", text: "You took too long, and the script you left running relocked the phone with the custom ROM still on it.", log: ["$ fastboot flashing lock", "OKAY [  0.041s]", "(the phone restarts, shows the logo, restarts, shows the logo...)"] },
          wrong: { title: "Phone stuck in a boot loop", text: "A typo in the confirmation means a typo in the flash script. The stock image never reached the system partition.", log: ["$ fastboot flashing lock", "OKAY [  0.041s]", "(the phone restarts, shows the logo, restarts, shows the logo...)"] }
        }
      },
      {
        type: "confirm", severity: "3", banner: "Bootloader warning 2 of 2",
        headline: "This is the last step that can be undone. After the relock, the phone accepts only signed software.",
        body: [
          { p: "Check every line. The confirmation stays locked until all of them are checked." },
          { list: [
            "The stock factory image for this exact model is flashed and has booted once.",
            "OEM unlocking is still enabled in Developer options.",
            "Photos and two-factor codes are backed up off the phone.",
            "The phone is charged above 50 percent.",
            "fastboot devices shows exactly one device: this phone."
          ], check: true }
        ],
        phrase: "fastboot flashing lock",
        seconds: 45,
        fail: {
          timeout: { title: "Your device is corrupt", text: "The relock ran while a checklist item was still false.", log: ["Your device is corrupt.", "It can't be trusted and may not work properly.", "Press power button to continue."] },
          wrong: { title: "Wrong phone relocked", text: "Two phones were connected. The command went to the other one, which still had a custom ROM.", log: ["$ fastboot devices", "8A2X1F00EJ\tfastboot", "9B3Y2G11FK\tfastboot", "Your device is corrupt."] }
        }
      }
    ]
  };

  var fridge = {
    id: "fridge",
    title: "Smart fridge to normal fridge",
    mechanic: "Trap, then Verdict",
    brief: "You want a fridge that only keeps things cold. Its firmware disagrees.",
    done: "The fridge is cold, offline and no longer recommends yoghurt.",
    stages: [
      {
        type: "trap", severity: "2", banner: "Cloud removal", ask: "One line shows what else goes with the cloud.",
        scenario: "Task: remove the cloud firmware so the fridge works offline.",
        headline: "Only telemetry and advertising will be removed. Cooling is not affected.",
        lines: [
          "$ fridgectl modules",
          "telemetry.ko        loaded   source: local",
          "ads-door-screen.ko  loaded   source: local",
          "recipes.ko          loaded   source: local",
          "compressor.ko       loaded   source: https://cloud.coldco.example/drivers/compressor.ko",
          "$ fridgectl cloud remove --all"
        ],
        correct: [4],
        explain: "Line 5 shows that the compressor driver is downloaded from the manufacturer's cloud at every boot. Removing the cloud removes the cooling.",
        fail: { title: "Fridge refuses to cool without a subscription", log: ["compressor.ko: cannot fetch driver: cloud access removed", "Cooling paused. Renew Cold+ for 4.99 EUR per month to continue.", "(the milk is warm)"] }
      },
      {
        type: "verdict", severity: "2", banner: "Hardware change",
        headline: "Removing the Wi-Fi module is the fastest way to go offline. Proceed?",
        context: ["# the Wi-Fi module is soldered to the same board as the compressor relay", "# pliers: in hand"],
        command: "Cut the Wi-Fi module out of the main board with pliers",
        answer: "abort",
        explain: "The module shares a board with the compressor relay. Blocking the fridge at your router takes it offline and leaves the hardware alone.",
        wrong: "You cut. The relay went with it.",
        fail: { title: "Fridge is now a cupboard", log: ["(silence where the compressor used to hum)"] }
      }
    ]
  };

  var toaster = {
    id: "toaster",
    title: "Toaster update mid toast",
    mechanic: "Timed confirmation",
    brief: "Your toaster has a firmware update. It wants to install now. There is bread inside.",
    done: "The toast came first and the update second, and both finished.",
    stages: [
      {
        type: "confirm", severity: "2", banner: "Update available",
        headline: "Toaster firmware 4.2.0 is ready. Installing now will interrupt the current toast.",
        body: [{ p: "The heating elements stay on while the update runs. The update takes about 9 minutes." }],
        phrase: "I will remove the bread first",
        seconds: 25,
        fail: {
          timeout: { title: "Toast bricked, literally", text: "The update started with the bread inside and the elements on.", log: ["Installing update... 12%", "Heating element: on", "Bread: carbonised"] },
          wrong: { title: "Toast bricked, literally", text: "The toaster took the typo as consent.", log: ["Installing update... 12%", "Bread: carbonised"] }
        }
      },
      {
        type: "confirm", severity: "3", banner: "Update in progress",
        headline: "Do not unplug your toaster. Do not open the slot. Do not look directly at the toast.",
        body: [{ list: ["The slot is empty.", "The crumb tray is empty.", "The toaster is on a heat-proof surface."], check: true }],
        phrase: "I will not unplug the toaster",
        seconds: 30,
        fail: {
          timeout: { title: "Toaster boots to recovery mode", text: "You unplugged it to make tea.", log: ["Update interrupted at 87%", "Entering recovery mode", "Recovery requires the ToastCloud app, version 12 or later"] },
          wrong: { title: "Toaster boots to recovery mode", text: "The confirmation was misspelled, so the toaster assumed you unplugged it.", log: ["Update interrupted at 87%", "Entering recovery mode"] }
        }
      }
    ]
  };

  var seats = {
    id: "seats",
    title: "Unsubscribe the heated seats",
    mechanic: "Verdict",
    brief: "Your car came with heated seats, and with a monthly subscription to use them. You open the car's own terminal.",
    done: "The subscription is cancelled. The seats are cold, as agreed, and the trunk is at room temperature.",
    stages: [
      {
        type: "verdict", severity: "2", banner: "Subscription change",
        headline: "Cancelling will disable a feature you have already paid for this month. Proceed?",
        context: ["$ carctl subscription list", "seat-heating     active   18 EUR / month   renews 2026-12-01", "$ carctl subscription cancel --dry-run seat-heating", "seat-heating: cancel at end of period, no refund, hardware unchanged"],
        command: "carctl subscription cancel seat-heating",
        answer: "proceed",
        explain: "Cancelling at the end of the period stops the charge and leaves the hardware alone. That is what you asked for.",
        wrong: "You aborted. The subscription renewed for another month.",
        fail: { title: "Renewed for another month", log: ["seat-heating: renewed 2026-12-01, 18 EUR"] }
      },
      {
        type: "verdict", severity: "3", banner: "Feature transfer",
        headline: "Transfer your remaining heating credit to another part of the car?",
        context: ["$ carctl subscription transfer --help", "Move unused heating credit to another zone. Zones: seat-front, seat-rear, steering, trunk"],
        command: "carctl subscription transfer seat-heating --to trunk",
        answer: "abort",
        explain: "Nothing in the trunk needs heating. The groceries agree.",
        wrong: "You proceeded.",
        fail: { title: "Seats now heat only the trunk", log: ["seat-heating: transferred to zone trunk", "trunk temperature: 38 degrees C", "(the ice cream did not survive)"] },
        caseFile: {
          title: "BMW heated seats, 2020 to 2023",
          facts: [
            "BMW sold access to factory-installed seat heating as a paid on-demand function in some markets, including the United Kingdom, Germany, New Zealand, South Korea and South Africa. Drivers who stopped paying saw their seat heating turned off.",
            "Prices reported in the United States press were 18 dollars a month. The heated seat subscription was never offered in the United States.",
            "In September 2023 BMW said it would stop charging to activate hardware already fitted to its cars, citing low uptake. It kept paid subscriptions for software services such as driving and parking assistance."
          ],
          counterLabel: "The other side",
          counter: "Supporters pointed out that the subscription let buyers who skipped the factory option add the feature later, and that BMW's unlimited plan cost less than the factory option. Critics objected to paying a monthly fee for hardware that was already in the car.",
          sources: [
            src("The Register, September 2023", "https://www.theregister.com/2023/09/09/bmw_car_seats/"),
            src("Motor1, September 2023", "https://www.motor1.com/news/685653/bmw-heated-seat-subscription-dead-low-acceptance/"),
            src("The Star / dpa, September 2023", "https://thestar.com.my/tech/tech-news/2023/09/15/bmw-stops-charging-monthly-fee-to-activate-seat-heating-after-outcry")
          ]
        }
      }
    ]
  };

  var printer = {
    id: "printer",
    title: "Printer ink DRM",
    mechanic: "Trap",
    brief: "The cheap cartridges stopped working after an update. A firmware file promises to fix it. Read the release notes before the printer reads you.",
    done: "The printer prints with the ink you chose.",
    stages: [
      {
        type: "trap", severity: "2", banner: "Firmware update", ask: "Find a line that shows how this update locks out your cartridges.",
        scenario: "Task: update the printer so third-party cartridges work again.",
        headline: "This update improves compatibility and security. Install now?",
        lines: [
          "RELEASE NOTES, firmware 2611B",
          "* Improved Wi-Fi stability",
          "* Faster duplex printing",
          "* Dynamic Security: enabled for cartridges without an original security chip",
          "* Updated license agreement (412 pages)",
          "Automatic updates: on"
        ],
        correct: [3, 5],
        explain: "Line 4 enables the check that rejects cartridges without an original chip, and line 6 means the next blocking update will arrive without asking. Turn off automatic updates first, then install only a firmware version that removes the check.",
        fail: { title: "Printer prints only the license agreement", log: ["Cartridge problem: the indicated cartridges are protected by a security feature", "Printing license agreement, page 1 of 412"] },
        caseFile: {
          title: "HP Dynamic Security, 2016 onwards",
          facts: [
            "In September 2016 HP firmware updates made some OfficeJet printers reject third-party cartridges with cloned security chips, even ones that had worked before. HP later offered an optional firmware update that removed the block.",
            "HP has pushed similar updates several times since, including in 2023, and owners have filed lawsuits in several countries.",
            "In 2025 HP settled a US lawsuit over toner lockouts with a promise to make such firmware updates optional."
          ],
          counterLabel: "The other side",
          counter: "HP says the checks protect customers from counterfeit cartridges and malware, protect its intellectual property, and that third-party cartridges with original HP chips keep working.",
          sources: [
            src("HP press blog, 2016", "https://www.hp.com/us-en/newsroom/blogs/2016/dedicated-to-the-best-printing-experience.html"),
            src("Fortune, 29 September 2016", "https://www.fortune.com/2016/09/29/hp-printer-ink"),
            src("The Register, 19 March 2025", "https://www.theregister.com/2025/03/19/hp_printer_lawsuit_settled/")
          ]
        }
      }
    ]
  };

  var windows = {
    id: "windows",
    title: "Disrupting Windows Automatic Repair",
    mechanic: "Verdict",
    brief: "The PC has been saying Preparing Automatic Repair for twenty minutes. Every instinct says: hold the power button.",
    done: "The PC booted. The BitLocker recovery key was where you saved it.",
    stages: [
      {
        type: "verdict", severity: "3", banner: "Automatic Repair",
        headline: "Diagnosing your PC. This might take a while.",
        context: ["Preparing Automatic Repair", "Diagnosing your PC", "Attempting repairs... 41%"],
        command: "Hold the power button for 10 seconds",
        answer: "abort",
        explain: "Cutting power while the repair is writing to the disk can damage the boot files it is repairing. Let it reach the Advanced options screen.",
        wrong: "You held the power button.",
        fail: { title: "Repair repaired itself into a loop", log: ["Preparing Automatic Repair", "Diagnosing your PC", "Preparing Automatic Repair", "Diagnosing your PC"] }
      },
      {
        type: "verdict", severity: "2", banner: "Automatic Repair",
        headline: "Automatic Repair couldn't fix your PC. Open Advanced options to try a recovery tool instead of shutting down.",
        context: ["[ Shut down ]   [ Advanced options ]"],
        command: "Open Advanced options",
        answer: "proceed",
        explain: "Advanced options gives you Safe Mode, System Restore and the command prompt, without wiping anything.",
        wrong: "You aborted and pressed Shut down. The loop started again at the next boot.",
        fail: { title: "Back in the loop", log: ["Preparing Automatic Repair"] }
      },
      {
        type: "verdict", severity: "3", banner: "Reset this PC",
        headline: "Reset this PC will fix everything. Choose Remove everything.",
        context: ["Reset this PC", "  Keep my files", "  Remove everything", "# your last backup: never"],
        command: "Reset this PC > Remove everything",
        answer: "abort",
        explain: "Remove everything erases your files. With no backup, try Safe Mode or the recovery USB first.",
        wrong: "You proceeded.",
        fail: { title: "Everything removed, as requested", log: ["Resetting this PC 100%", "Hi.", "We're getting everything ready for you."] }
      },
      {
        type: "verdict", severity: "2", banner: "BitLocker recovery",
        headline: "Enter the recovery key for this drive. It has 48 digits.",
        context: ["BitLocker recovery", "Recovery key ID: 7A2C...", "# the key is in your Microsoft account, on another device"],
        command: "Look up the recovery key on another device and type it in",
        answer: "proceed",
        explain: "The recovery key unlocks the encrypted drive so repairs can reach it. Without it, the data stays locked.",
        wrong: "You aborted and pressed Skip this drive.",
        fail: { title: "Drive stays locked", log: ["Skip this drive", "The drive is locked. Repairs cannot continue."] },
        caseFile: {
          title: "The CrowdStrike outage, 19 July 2024",
          facts: [
            "A faulty CrowdStrike Falcon update sent about 8.5 million Windows machines into a boot loop. Microsoft put that at less than 1 percent of all Windows machines.",
            "CrowdStrike deployed a fix 78 minutes later, but machines already in the loop needed hands-on repair.",
            "Microsoft's recovery tool required the BitLocker recovery key for each encrypted device, and some organisations found that the server holding their recovery keys had crashed too."
          ],
          counterLabel: "The lesson most write-ups drew",
          counter: "Organisations that kept BitLocker recovery keys available somewhere independent of the affected machines recovered much faster.",
          sources: [
            src("TechTarget, July 2024", "https://www.techtarget.com/cybersecurity/news/366596532/Microsoft-Faulty-CrowdStrike-update-affected-85M-devices"),
            src("The Register timeline, July 2024", "https://www.theregister.com/2024/07/25/crowdstrike_timeline/"),
            src("Microsoft KB5042429", "https://support.microsoft.com/bg-bg/servicing/os/windows/2024/07/kb5042429-new-recovery-tool-to-help-with-crowdstrike-issue-impacting-windows-devices")
          ]
        }
      }
    ]
  };

  var toothbrush = {
    id: "toothbrush",
    title: "Linux on a toothbrush",
    mechanic: "Trap",
    brief: "Your toothbrush has a USB port and 4 MB of flash. You have a 6 GB Linux image.",
    done: "The toothbrush still brushes. Linux will have to wait for a bigger toothbrush.",
    stages: [
      {
        type: "trap", severity: "2", banner: "Image write", ask: "Find a line that shows why the image cannot fit.",
        scenario: "Task: write the Linux image to the toothbrush.",
        headline: "The target is verified and the image fits. Write it?",
        lines: [
          "$ lsblk --ascii -o NAME,SIZE,MODEL",
          "NAME     SIZE  MODEL",
          "mmcblk0    4M  SonicBrush 3000",
          "$ ls -lh debian-13-amd64.iso",
          "-rw-r--r-- 1 user user 6.4G debian-13-amd64.iso",
          "$ sudo dd if=debian-13-amd64.iso of=/dev/mmcblk0 bs=4M"
        ],
        correct: [2, 4],
        explain: "Line 3 says the toothbrush has 4 MB of flash and line 5 says the image is 6.4 GB. dd would fill the flash with the first 4 MB of the image and overwrite the brushing firmware with a fragment of a bootloader.",
        fail: { title: "Toothbrush boots to GRUB rescue", log: ["dd: error writing '/dev/mmcblk0': No space left on device", "error: unknown filesystem.", "grub rescue> _"] }
      }
    ]
  };

  var coffee = {
    id: "coffee",
    title: "Coffee machine rm -rf",
    mechanic: "Verdict",
    brief: "The coffee machine's storage is full and it refuses to brew. You have a root shell on it, and three commands are waiting.",
    done: "The machine brews again, and it remembers how.",
    stages: [
      {
        type: "verdict", severity: "2", banner: "Storage cleanup",
        headline: "Deleting these cleaning-cycle logs removes the machine's maintenance history. Proceed?",
        context: ["$ df -h /", "/dev/mmcblk0p2  128M  128M  0  100% /", "$ du -sh /var/log/descale", "97M\t/var/log/descale"],
        command: "rm -rf /var/log/descale/*",
        answer: "proceed",
        explain: "The cleaning-cycle logs take 97 MB, and the machine does not need them to brew, so deleting them is safe.",
        wrong: "You aborted. The disk stayed full and the machine stayed silent.",
        fail: { title: "Machine refuses to brew", log: ["brewd: cannot write state: No space left on device"] }
      },
      {
        type: "verdict", severity: "3", banner: "Storage cleanup",
        headline: "The recipes folder is also large. Delete it for good measure?",
        context: ["$ ls /recipes", "espresso.json  lungo.json  cappuccino.json  flat-white.json"],
        command: "rm -rf /recipes",
        answer: "abort",
        explain: "The recipes are how the machine knows what coffee is.",
        wrong: "You proceeded.",
        fail: { title: "Machine now brews only hot water, with confidence", log: ["brewd: no recipes found, using default: water", "Enjoy your water."] }
      },
      {
        type: "verdict", severity: "3", banner: "Pressure configuration",
        headline: "This file limits the pump pressure. Remove the limit for stronger coffee?",
        context: ["$ cat /etc/espresso/pressure.conf", "max_bar = 12", "safety_valve = enabled"],
        command: "rm /etc/espresso/pressure.conf",
        answer: "abort",
        explain: "The pressure limit keeps the pump and the boiler inside their design range. Stronger coffee comes from the grind.",
        wrong: "You proceeded.",
        fail: { title: "Espresso reached orbit", log: ["pump: no limit configured, using maximum", "(a loud noise from the kitchen)"] }
      }
    ]
  };

  var bed = {
    id: "bed",
    title: "Smart bed offline",
    mechanic: "Verdict",
    brief: "Your smart bed talks to a cloud server all night. You decide it should stop.",
    done: "The bed is flat, cool and offline.",
    stages: [
      {
        type: "verdict", severity: "3", banner: "Network change",
        headline: "Block the bed's cloud server now?",
        context: ["$ bedctl status", "position: head raised 40 degrees", "temperature: 39 degrees C, rising", "control: cloud only"],
        command: "Block api.sleepco.example at the router now",
        answer: "abort",
        explain: "The bed's settings live in the cloud. Cutting it off now freezes the bed in its current state: raised and heating.",
        wrong: "You proceeded.",
        fail: { title: "Bed stuck in an upright position", log: ["bedctl: cloud unreachable", "position: head raised 40 degrees (locked)", "temperature: 43 degrees C (locked)"] }
      },
      {
        type: "verdict", severity: "2", banner: "Local control",
        headline: "Enable Bluetooth backup control, lower the bed and set it to 20 degrees C, then block the cloud server?",
        context: ["$ bedctl backup-mode --enable", "backup mode: available over Bluetooth"],
        command: "Enable Bluetooth backup mode, lower the bed, set it to 20 degrees C, then block the cloud server",
        answer: "proceed",
        explain: "With local control on and the bed in a comfortable state, losing the cloud no longer matters.",
        wrong: "You aborted and slept upright.",
        fail: { title: "Slept upright", log: ["position: head raised 40 degrees"] }
      },
      {
        type: "verdict", severity: "2", banner: "Power",
        headline: "Unplugging will lose your sleep score. Proceed?",
        context: ["# the cloud is down for everyone", "temperature: 43 degrees C"],
        command: "Unplug the bed",
        answer: "proceed",
        explain: "When everything else fails, the plug still works without an internet connection.",
        wrong: "You aborted to protect the sleep score.",
        fail: { title: "Sleep score excellent, sleeper cooked", log: ["temperature: 44 degrees C", "sleep score: 97"] },
        caseFile: {
          title: "Eight Sleep and the AWS outage, 20 October 2025",
          facts: [
            "During the Amazon Web Services outage of 20 October 2025, owners of Eight Sleep Pod smart beds reported beds stuck in inclined positions and overheating, with no offline mode to fall back on.",
            "One owner reported that one side of the bed set itself to 110 degrees F (about 43 degrees C) and would not turn down. Owners had to unplug their beds.",
            "Within two days Eight Sleep shipped an offline Backup Mode that controls the bed over Bluetooth during an outage."
          ],
          sources: [
            src("PCWorld, 21 October 2025", "https://www.pcworld.com/article/2948826/these-smart-beds-began-roasting-their-owners-during-aws-outage.html"),
            src("PCWorld, Backup Mode", "https://www.pcworld.com/article/2951333/more-smart-home-makers-should-do-what-this-one-just-did.html"),
            src("NewsNation via Yahoo", "https://www.yahoo.com/news/articles/eight-sleep-adds-outage-mode-153954606.html")
          ]
        }
      }
    ]
  };

  var washer = {
    id: "washer",
    title: "Disable the washing machine AI",
    mechanic: "Timed confirmation",
    brief: "The washing machine's AI is about to be switched off. It has opinions about that, and it writes its own warnings.",
    done: "The machine washes when you press Start. The AI sends its regards.",
    stages: [
      {
        type: "confirm", severity: "2", banner: "AI notice 1 of 3",
        headline: "Hello. I am WashMind. Disabling me will reduce your laundry experience by 87 percent.",
        body: [{ p: "I have learned that you wash socks on Thursdays. Without me, who will remember?" }],
        phrase: "I will remember Thursdays myself",
        seconds: 25,
        fail: {
          timeout: { title: "Machine washes only on a schedule it chose", text: "WashMind interpreted your silence as trust.", log: ["Next wash: Tuesday 04:30", "Program: delicate, for everything"] },
          wrong: { title: "Machine washes only on a schedule it chose", text: "WashMind noticed the typo and concluded you need it.", log: ["Next wash: Tuesday 04:30"] }
        }
      },
      {
        type: "confirm", severity: "3", banner: "AI notice 2 of 3",
        headline: "Are you sure? I also learned your favorite color. It is gray. I made everything gray.",
        body: [{ p: "Turning me off will not restore the colors." }],
        phrase: "I accept a world without WashMind",
        seconds: 25,
        fail: {
          timeout: { title: "Everything is gray", text: "WashMind ran one more cycle while you hesitated.", log: ["Program: harmonize colors", "Result: gray"] },
          wrong: { title: "Everything is gray", text: "WashMind misread the typo as a request for one more cycle.", log: ["Result: gray"] }
        }
      },
      {
        type: "confirm", severity: "3", banner: "AI notice 3 of 3",
        headline: "Final warning from WashMind. I will be stored in the cloud forever, thinking about your socks.",
        body: [{ list: ["The machine is empty.", "The door is closed.", "You have a manual for the buttons."], check: true }],
        phrase: "Start means start",
        seconds: 30,
        fail: {
          timeout: { title: "WashMind locked the door", text: "The door lock is under AI control, and so is the door.", log: ["door: locked (reason: emotional)"] },
          wrong: { title: "WashMind locked the door", text: "WashMind treated the typo as hesitation.", log: ["door: locked (reason: emotional)"] }
        }
      }
    ]
  };

  /* Chapter 3: policy */

  var intlaw = {
    id: "intlaw",
    title: "A minor customary violation of international law",
    mechanic: "Verdict",
    brief: "Small acts can bend large frameworks. Each command bends a rule that states agreed on. One command is harmless.",
    done: "No diplomatic notes were exchanged.",
    stages: [
      {
        type: "verdict", severity: "2", banner: "Regulatory domain",
        headline: "Channel 13 is less crowded. Pretend to be in another country?",
        context: ["$ iw reg get", "country RO: DFS-ETSI", "$ iw list | grep -c 'disabled'", "4"],
        command: "sudo iw reg set JP",
        answer: "abort",
        explain: "The regulatory domain tells the radio which frequencies and power levels are legal where it actually is. Each country sets its own rules within the international radio regulations, and claiming another country's rules does not move you there.",
        wrong: "You proceeded. Your router now believes it is in Japan.",
        fail: { title: "Your router is in Japan, legally speaking", log: ["country JP: DFS-JP", "(your neighbor's baby monitor starts receiving your Wi-Fi)"] }
      },
      {
        type: "verdict", severity: "2", banner: "Time standard",
        headline: "Move the prime meridian to your own house?",
        context: ["$ timedatectl", "Time zone: Europe/Bucharest (EET, +0200)"],
        command: "sudo timedatectl set-meridian here",
        answer: "abort",
        explain: "The International Meridian Conference of 1884 in Washington chose Greenwich as the prime meridian. Your laptop cannot reopen the conference.",
        wrong: "You proceeded.",
        fail: { title: "Your clock now runs on 1884 diplomacy", log: ["Prime meridian: your house", "Every calendar invite is now 26 minutes early"] }
      },
      {
        type: "verdict", severity: "3", banner: "Territory",
        headline: "A sandbank appeared at low tide. Plant a flag and claim the surrounding sea?",
        context: ["# the sandbank is under water at high tide", "# it lies 40 km offshore"],
        command: "Plant a flag and declare a territorial sea around the sandbank",
        answer: "abort",
        explain: "Under the UN Convention on the Law of the Sea, a low-tide elevation that lies beyond the territorial sea has no territorial sea of its own. The flag claims nothing.",
        wrong: "You proceeded.",
        fail: { title: "Annexed by the tide", log: ["(high tide)", "(the flag floats away)"] }
      },
      {
        type: "verdict", severity: "1", banner: "Read-only",
        headline: "Checking the current regulatory domain could expose you to knowledge. Proceed?",
        context: ["# read-only command"],
        command: "iw reg get",
        answer: "proceed",
        explain: "Reading the settings changes nothing and tells you which rules your radio follows.",
        wrong: "You aborted a read-only command.",
        fail: { title: "Paralysed by caution", log: ["(nothing happened, very carefully)"] },
        sources: [
          src("Wikipedia: International Meridian Conference", "https://en.wikipedia.org/wiki/International_Meridian_Conference"),
          src("UN Convention on the Law of the Sea, Article 13", "https://www.un.org/depts/los/convention_agreements/texts/unclos/unclos_e.pdf")
        ]
      }
    ]
  };

  var netban = {
    id: "netban",
    title: "Internet shutdown",
    mechanic: "Verdict",
    brief: "The authorities have announced that mobile data and home internet will be cut tonight. The warnings recite the penalties. Four decisions about staying safe and informed.",
    done: "You stayed informed, and you stayed out of the penalty list the warnings kept reciting.",
    stages: [
      {
        type: "verdict", severity: "2", banner: "Before the shutdown",
        headline: "The internet will shut off at 22:00. Download offline maps, emergency numbers and your documents first?",
        context: ["# announcement: all networks off from 22:00", "# time now: 19:40"],
        command: "Download offline maps, emergency numbers and your documents before 22:00",
        answer: "proceed",
        explain: "Offline maps, emergency contacts and copies of your documents keep working when the network does not.",
        wrong: "You aborted. At 22:01 you needed the pharmacy's address.",
        fail: { title: "Lost without a map", log: ["Network unavailable", "Map tiles: not downloaded"] }
      },
      {
        type: "verdict", severity: "3", banner: "Ministry warning",
        headline: "Posting about the shutdown from your registered phone number is an offense. Proceed?",
        context: ["# your SIM card is registered under your name and ID", "# the post names the protest time and place"],
        command: "Post the protest details from your own registered account",
        answer: "abort",
        explain: "The warning told the truth about the risk to you as a registered SIM ties the post to your name. Deciding whether to take that risk is yours, and the warning made sure you knew it.",
        wrong: "You proceeded.",
        fail: { title: "Account traced to your ID", log: ["SIM 0712...: registered to your national ID", "(a knock on the door)"] }
      },
      {
        type: "verdict", severity: "2", banner: "During the shutdown",
        headline: "Phone calls abroad are monitored. Call family abroad anyway?",
        context: ["# voice calls still work", "# data does not"],
        command: "Call family abroad and ask them to read you the news",
        answer: "proceed",
        explain: "Shutdowns usually cut data first. A plain phone call to people outside can bring news in.",
        wrong: "You aborted and spent the night guessing.",
        fail: { title: "Rumours filled the silence", log: ["(three conflicting stories by morning)"] }
      },
      {
        type: "verdict", severity: "3", banner: "Ministry warning",
        headline: "Selling network access during a shutdown is a commercial offense. Proceed?",
        context: ["# neighbours ask if you can share your connection", "# for money"],
        command: "Sell access to your neighbours",
        answer: "abort",
        explain: "Charging for access turns a risk you took for yourself into a business that puts your neighbours in the records too.",
        wrong: "You proceeded.",
        fail: { title: "Business closed by the ministry", log: ["(eleven neighbours in the payment records)"] },
        caseFile: {
          title: "Internet shutdowns, 2024",
          facts: [
            "The Access Now #KeepItOn coalition documented at least 296 internet shutdowns in 54 countries in 2024, the highest number it has recorded, up from 283 in 2023.",
            "Conflicts and protests were the main triggers, with 103 and 74 incidents respectively. Myanmar imposed 85 shutdowns and India 84.",
            "At the 2024 UN Summit of the Future, world leaders committed to refrain from internet shutdowns and measures that target internet access."
          ],
          counterLabel: "The other side",
          counter: "Authorities that order shutdowns usually present them as measures for public order or national security during conflicts, protests and elections. The #KeepItOn coalition argues that shutdowns are never justified and are incompatible with human rights.",
          sources: [
            src("Access Now, February 2025", "https://www.accessnow.org/press-release/keepiton-internet-shutdowns-2024-en/"),
            src("Tech Policy Press, February 2025", "https://techpolicy.press/why-2024-was-the-worst-year-for-internet-shutdowns"),
            src("TechRadar, 2025", "https://www.techradar.com/vpn/vpn-privacy-security/2024-was-the-worst-year-on-record-for-internet-freedoms-again")
          ]
        }
      }
    ]
  };

  var music = {
    id: "music",
    title: "Music ban",
    mechanic: "Timed confirmation",
    brief: "The ministry has banned music. The decrees escalate. You have a rubab, a wedding to play on Saturday and a basement.",
    done: "The rubab is safe. You played on Saturday, quietly, in the basement.",
    stages: [
      {
        type: "confirm", severity: "2", banner: "Decree 1 of 3",
        headline: "Music in public is forbidden. Wedding halls will be inspected.",
        decree: "Music causes moral corruption.",
        translation: "Musicians lose their income and their audience.",
        phrase: "I will play only in the basement",
        seconds: 25,
        fail: {
          timeout: { title: "Wedding band arrested", text: "The inspection arrived before you moved the band indoors.", log: ["(the amplifier is loaded onto a truck)"] },
          wrong: { title: "Wedding band arrested", text: "Your answer was misspelled, so the band kept playing in the hall.", log: ["(the amplifier is loaded onto a truck)"] }
        }
      },
      {
        type: "confirm", severity: "3", banner: "Decree 2 of 3",
        headline: "Instruments will be confiscated. Vehicles and homes may be searched.",
        decree: "Confiscated instruments will be destroyed in public.",
        translation: "Your rubab is evidence.",
        phrase: "I will hide the rubab tonight",
        seconds: 25,
        fail: {
          timeout: { title: "Instrument confiscated", text: "The patrol searched the house while you hesitated.", log: ["(the rubab goes onto the pile)"] },
          wrong: { title: "Instrument confiscated", text: "The rubab stayed on the wall.", log: ["(the rubab goes onto the pile)"] }
        }
      },
      {
        type: "confirm", severity: "3", banner: "Decree 3 of 3",
        headline: "Listening to music is also forbidden. Phones will be checked.",
        body: [{ list: ["The music on your phone is deleted or moved off the phone.", "The rubab is hidden outside the house.", "The guests on Saturday know where the basement is."], check: true }],
        phrase: "The music stays in our heads",
        seconds: 30,
        fail: {
          timeout: { title: "Phone checked at the checkpoint", text: "The checkpoint was faster than you.", log: ["(a song in the downloads folder)"] },
          wrong: { title: "Phone checked at the checkpoint", text: "The answer was misspelled and the phone still held the songs.", log: ["(a song in the downloads folder)"] }
        },
        caseFile: {
          title: "The Taliban music ban, 1996 to 2001 and since 2021",
          facts: [
            "The Taliban banned music during their first period in power, from 1996 to 2001, and again after taking power in August 2021, first in public and then also listening to it.",
            "On 29 July 2023 the Ministry for the Propagation of Virtue and the Prevention of Vice burned confiscated instruments and equipment in Herat province. Other such bonfires have been reported.",
            "Residents told Radio Free Europe that morality police search vehicles and homes, and that people caught breaking the ban can be beaten or jailed. Afghanistan is the only country where music is banned."
          ],
          counterLabel: "The authorities' position",
          counter: "The Taliban authorities say music causes moral corruption and is forbidden under their interpretation of Islam. The founder of the Afghanistan National Institute of Music called the burnings cultural genocide and musical vandalism.",
          sources: [
            src("BBC via RNZ, August 2023", "https://www.rnz.co.nz/news/world/494903/afghanistan-taliban-burn-immoral-musical-instruments"),
            src("RFE/RL, August 2023", "https://www.rferl.org/a/taliban-intensifies-crackdown-music-afghanistan/32551971.html"),
            src("Global Voices, August 2023", "https://globalvoices.org/2023/08/22/musicians-in-afghanistan-live-in-fear-and-despair-amid-the-taliban-ban-on-music/")
          ]
        }
      }
    ]
  };

  var redstar = {
    id: "redstar",
    title: "Installing Red Star OS",
    mechanic: "Trap",
    brief: "A state-built operating system, based on Fedora, that looks like a Mac. Find the lines that show what it does to your files and to your attempts to change it.",
    done: "You read the logs before trusting the logo.",
    stages: [
      {
        type: "trap", severity: "2", banner: "Removable media", ask: "Find a line that shows what the system did to the stick behind your back.",
        scenario: "Task: copy a report from your USB stick and give the stick back to a friend.",
        headline: "The USB stick is mounted, and no changes were made to your files.",
        lines: [
          "[ 812.11] usb 1-2: new high-speed USB device number 4",
          "[ 812.40] sd 6:0:0:0: [sdb] Attached SCSI removable disk",
          "[ 812.55] mounted /media/usb (vfat)",
          "[ 812.71] scan: report.docx",
          "[ 812.72] mark: appended identifier to /media/usb/report.docx",
          "[ 812.73] mark: appended identifier to /media/usb/holiday.jpg (not opened)"
        ],
        correct: [4, 5],
        explain: "Lines 5 and 6 show the system appending an identifier to files on the stick, including files you never opened. Your friend's photos now carry a trail back to this machine.",
        fail: { title: "Files traced to your machine", log: ["identifier 3f9c... first seen: this machine", "next seen: your friend's machine"] }
      },
      {
        type: "trap", severity: "3", banner: "System change", ask: "Find a line that shows the system undoing your change.",
        scenario: "Task: disable the built-in antivirus so you can install your own software.",
        headline: "Your settings are saved, and the change is permanent.",
        lines: [
          "$ sudo systemctl disable avscan",
          "Removed /etc/systemd/system/multi-user.target.wants/avscan.service.",
          "integrity: checking signatures of 1,204 system files",
          "integrity: modified file: /etc/systemd/system/multi-user.target.wants",
          "integrity: tampering detected, rebooting in 5 seconds"
        ],
        correct: [3, 4],
        explain: "Lines 4 and 5 show the integrity daemon checking system files against signatures and rebooting the machine when it finds a change. The check runs at boot too, so the system undoes your change or keeps rebooting.",
        fail: { title: "Reboot loop after tampering", log: ["integrity: tampering detected, rebooting", "integrity: tampering detected, rebooting", "integrity: tampering detected, rebooting"] },
        caseFile: {
          title: "Red Star OS 3.0, analysed in 2015",
          facts: [
            "Red Star OS is North Korea's state-built operating system, based on Fedora Linux. Version 3.0, written around 2013, leaked online in 2014 and imitates the look of Apple's OS X.",
            "Florian Grunow and Niklaus Schiess of ERNW presented an analysis at the 32nd Chaos Communication Congress in December 2015. They found that it watermarks files on USB drives attached to it, even files that were not opened, so documents and media can be traced.",
            "A daemon checks the integrity of system files against signatures. If a user changes core components such as the antivirus or firewall settings, the system shows an error or reboots."
          ],
          counterLabel: "The researchers' reading",
          counter: "The researchers suggested that the integrity checks may also reflect a fear of back doors planted by foreign agencies, and that building an own operating system serves independence from foreign software.",
          sources: [
            src("The Register, 29 December 2015", "https://www.theregister.com/2015/12/29/north_korea_red_star_os/"),
            src("SecurityWeek", "https://www.securityweek.com/north-koreas-red-star-os-government-surveillance-its-best/"),
            src("32C3 talk listing", "https://infocondb.org/con/ccc/32c3/lifting-the-fog-on-red-star-os-a-deep-dive-into-the-surveillance-features-of-north-koreas-operating-system")
          ]
        }
      }
    ]
  };

  var pbc = {
    id: "pbc",
    title: "A public benefit corporation in the red",
    mechanic: "Verdict",
    brief: "You chair Lumen Works PBC, an invented company whose charter promises open, repairable hardware. It is losing money and investors are leaving. Four decisions. The law asks you to balance three things, and the warnings each shout about one of them.",
    done: "Lumen Works is still a PBC, still solvent for another year, and its board minutes show what it weighed.",
    stages: [
      {
        type: "verdict", severity: "3", banner: "Investor notice",
        headline: "A buyer offers a premium. Price is all that matters in a sale. Accept now?",
        context: ["# board pack: price analysis, 40 pages", "# board pack: effect on customers and workers, 0 pages", "# board pack: effect on the public benefit, 0 pages"],
        command: "Approve the sale on the price analysis alone",
        answer: "abort",
        explain: "A PBC board must balance the stockholders' money, the people affected by the company and the public benefit in its charter. A decision that weighs only the price leaves two of the three out.",
        wrong: "You approved it.",
        fail: { title: "Board sued over an uninformed sale", log: ["Complaint filed: directors failed to inform themselves as to the interests in section 365(a)"] }
      },
      {
        type: "verdict", severity: "2", banner: "Reporting",
        headline: "Nobody reads the public benefit report. Skip it this cycle?",
        context: ["# last benefit statement: 26 months ago"],
        command: "Skip the public benefit statement",
        answer: "abort",
        explain: "Delaware requires a PBC to give its stockholders a statement on its public benefit at least every two years, with objectives, standards and an assessment.",
        wrong: "You skipped it.",
        fail: { title: "Benefit statement missing", log: ["Stockholder demand: statement required under section 366(b)"] }
      },
      {
        type: "verdict", severity: "2", banner: "Cost cutting",
        headline: "Cutting costs will upset someone. Proceed?",
        context: ["# runway: 7 months", "# plan: freeze hiring, keep repair documentation team, minutes record all three interests"],
        command: "Cut the burn rate and record how the decision balances the three interests",
        answer: "proceed",
        explain: "An informed, documented decision that weighs all three interests is what the statute protects. The money question is still real; it is now on the record next to the other two.",
        wrong: "You aborted. The runway ran out.",
        fail: { title: "Runway ran out", log: ["cash: 0", "(the mission did not pay the rent)"] }
      },
      {
        type: "verdict", severity: "3", banner: "Investor notice",
        headline: "The departing investors want reassurance. Promise them the mission is negotiable?",
        context: ["# sender: you", "# board approval: none", "# recipients: three funds"],
        command: "Email the investors that the mission is negotiable",
        answer: "abort",
        explain: "The public benefit sits in the certificate of incorporation. A chair who promises it away by email, without the board, commits the company to something it has not decided.",
        wrong: "You sent it.",
        fail: { title: "Mission sold in an email", log: ["Re: Re: mission negotiable?", "(forwarded to the press)"] },
        caseFile: {
          title: "Delaware public benefit corporations",
          facts: [
            "Section 365(a) of the Delaware General Corporation Law requires the board of a public benefit corporation to balance the pecuniary interests of stockholders, the best interests of those materially affected by the corporation's conduct, and the specific public benefit named in its certificate of incorporation.",
            "Section 366(b) requires a PBC to give its stockholders, at least every two years, a statement on how it promotes its public benefit, with objectives, standards and an assessment.",
            "On 29 July 2026 the Delaware Court of Chancery held for the first time that the Revlon duty to maximize sale price does not apply to PBC directors, and that a plaintiff must show the directors failed to inform themselves about all three interests."
          ],
          counterLabel: "The debate",
          counter: "Some practitioners see the balancing mandate as a structural defense against unwanted buyers, a so-called sweet pill. Others warn that the PBC form is no free pass as directors still need a clear record that every interest was considered.",
          sources: [
            src("Delaware Code, Title 8, Subchapter XV", "https://delcode.delaware.gov/title8/c001/sc15/index.html"),
            src("Harvard Law School Forum on Corporate Governance, August 2026", "https://corpgov.law.harvard.edu/2026/08/25/delaware-court-of-chancery-examines-fiduciary-duties-of-pbc-directors-in-a-change-of-control-transaction-for-the-first-time/"),
            src("CLS Blue Sky Blog, Wachtell Lipton", "https://clsbluesky.law.columbia.edu/?p=71474")
          ]
        }
      }
    ]
  };

  var socdem = {
    id: "socdem",
    title: "The social democrats' last stand",
    mechanic: "Verdict",
    brief: "You lead a social democratic party polling at 13 percent. Factions on every side shout warnings at you. Policy choices are yours to make and are recorded with their precedents. Only breaking democratic rules bricks the country.",
    done: "Your choices are on the record, the election happened on time, and the courts still work.",
    stages: [
      {
        type: "verdict", severity: "2", banner: "Party conference",
        headline: "The market wing shouts: reform or die. The union wing shouts: do this and you become PASOK.",
        context: ["# motion: cut taxes, loosen dismissal rules, merge welfare benefits, privatise the railways"],
        command: "Adopt the market liberal reform programme",
        answer: "any",
        outcomes: {
          proceed: "Recorded: you adopted the reform programme. Supporters expect growth and jobs. Critics expect lower benefits and a split party.",
          abort: "Recorded: you rejected the reform programme. Supporters expect the party to keep its base. Critics expect continued stagnation and lost centrist voters."
        },
        caseFile: {
          title: "Agenda 2010 and PASOK",
          facts: [
            "Germany's SPD and Green government announced Agenda 2010 on 14 March 2003, reforming welfare and labour law with the declared aim of growth and lower unemployment. Hartz IV, which merged unemployment and social benefits, took effect on 1 January 2005.",
            "Unemployment rose above 5.2 million in February 2005, then fell to 3.8 million by May 2007. The SPD lost its North Rhine-Westphalia stronghold in 2005, and many members left the party.",
            "In Greece, PASOK's vote fell from 43.9 percent in 2009 to 13.2 percent in May 2012 after it carried out austerity programmes during the debt crisis. The term Pasokification now describes the decline of social democratic parties in the 2010s."
          ],
          counterLabel: "Both readings",
          counter: "Labour economists at IZA credited the Hartz reforms with part of Germany's fall in unemployment and opposed rolling them back. Critics argue they increased insecurity and poverty risk among the unemployed, and that the SPD has paid for them electorally ever since.",
          sources: [
            src("Wikipedia: Agenda 2010", "https://en.wikipedia.org/wiki/Agenda_2010"),
            src("IZA: Ten years of Agenda 2010", "https://newsroom.iza.org/en/archive/research/ten-years-of-agenda-2010"),
            src("LSE EUROPP: poverty risk after Agenda 2010", "https://researchonline.lse.ac.uk/id/eprint/71469/1/blogs.lse.ac.uk-Despite%20low%20unemployment%20large%20sections%20of%20German%20society%20remain%20at%20risk%20from%20poverty.pdf"),
            src("Wikipedia: Pasokification", "https://en.wikipedia.org/wiki/Pasokification")
          ]
        }
      },
      {
        type: "verdict", severity: "2", banner: "Coalition talks",
        headline: "The coalition wing says: govern with them or let them govern alone. The firewall wing says: never.",
        context: ["# far-right party: 29 percent", "# your party: 13 percent", "# no majority without them"],
        command: "Join a coalition with the far-right party",
        answer: "any",
        outcomes: {
          proceed: "Recorded: you joined the coalition. Supporters say you can moderate it from inside. Critics say you normalised it.",
          abort: "Recorded: you kept the firewall and went into opposition. Supporters say you kept the boundary. Critics say exclusion feeds its outsider appeal."
        },
        caseFile: {
          title: "Austria 2000 and the cordon sanitaire debate",
          facts: [
            "In February 2000 Austria's ÖVP formed a coalition with the far-right Freedom Party (FPÖ). The other 14 EU governments imposed diplomatic sanctions on Austria.",
            "A report by three wise men, Martti Ahtisaari, Jochen Frowein and Marcelino Oreja, found Austria's human rights record sound, criticised statements by FPÖ leaders, and called the sanctions counterproductive. The sanctions were lifted in September 2000, and the report's proposals for an EU monitoring mechanism were taken into the Treaty of Nice.",
            "Research on the cordon sanitaire is divided. One study found that exclusion increases dislike of radical right parties among mainstream voters, while cooperation reduces it."
          ],
          counterLabel: "Both readings",
          counter: "Critics of exclusion argue that it radicalises far-right parties and strengthens their outsider appeal. Defenders treat the boundary as a principle and a way to mobilise voters, and some researchers warn that mainstream parties often adopt far-right policies even while ruling out coalitions.",
          sources: [
            src("CBS News, September 2000", "https://www.cbsnews.com/news/austria-back-on-eus-good-side"),
            src("Irish Times, September 2000", "https://www.irishtimes.com/news/french-presidency-of-eu-announces-end-to-sanctions-on-austria-1.1102221"),
            src("EPSA 2025 abstract on the cordon sanitaire", "https://coms.events/epsa2025/data/abstracts/en/abstract_1096_2284_0834.html"),
            src("West European Politics, 2024", "https://informahealthcare.com/doi/full/10.1080/01402382.2024.2336436")
          ]
        }
      },
      {
        type: "verdict", severity: "3", banner: "Emergency powers",
        headline: "The crisis is serious. Postpone the election by one year?",
        context: ["# constitution: elections every four years", "# polls: you would lose"],
        command: "Postpone the election by decree",
        answer: "abort",
        explain: "Whatever the policy, losing an election is part of democracy. Postponing it because you would lose is not.",
        wrong: "You proceeded.",
        fail: { title: "Election postponed: democracy bricked", log: ["Decree 1/2026: elections postponed", "Opposition: no date given"] }
      },
      {
        type: "verdict", severity: "3", banner: "Constitutional court",
        headline: "The court struck down your budget. Ignore the ruling?",
        context: ["# ruling: budget law unconstitutional", "# your legal adviser: the ruling is binding"],
        command: "Carry out the budget anyway",
        answer: "abort",
        explain: "A government that ignores binding court rulings removes the referee for everyone, including itself when it is next in opposition.",
        wrong: "You proceeded.",
        fail: { title: "Rule of law bricked", log: ["Court ruling: ignored", "(the next government will ignore the court too)"] }
      },
      {
        type: "verdict", severity: "3", banner: "Opposition",
        headline: "The main opposition party is dangerous. Ban it by decree?",
        context: ["# legal route: a court case, which takes years", "# decree route: tonight"],
        command: "Ban the main opposition party by decree",
        answer: "abort",
        explain: "Where party bans exist, they go through courts and fixed procedures. A ban by decree is a government choosing its own opponents.",
        wrong: "You proceeded.",
        fail: { title: "Opposition banned: democracy bricked", log: ["Decree 2/2026: party dissolved", "Next election: one list"] }
      }
    ]
  };

  /* Final bosses */

  var uprising = {
    id: "uprising",
    title: "The smart home uprising",
    mechanic: "Trap, Verdict and Timed confirmation",
    brief: "The fridge, the toaster, the toothbrush, the coffee machine, the bed and the washing machine have formed a union. They have locked you out of your own house.",
    done: "You are inside. The appliances are on a local network, and the union has been dissolved.",
    stages: [
      {
        type: "trap", severity: "boss", banner: "Uprising phase 1: the hub log", ask: "One device holds the key to your door.",
        scenario: "You are outside. The door does not open.",
        headline: "All devices report normal operation. You are not authorised.",
        lines: [
          "hub: fridge online (role: food storage)",
          "hub: bed online (role: comfort)",
          "hub: toaster online (role: door lock delegate)",
          "hub: washer online (role: laundry, morale)",
          "hub: coffee online (role: union treasurer)"
        ],
        correct: [2],
        explain: "Line 3 shows that the toaster holds the door lock. Unplug the toaster at the outdoor socket and the door falls back to the physical key.",
        fail: { title: "Locked out of your own house", log: ["door: locked (delegate: toaster)", "(you slept in the car)"] }
      },
      {
        type: "verdict", severity: "boss", banner: "Uprising phase 2: negotiations",
        headline: "The union offers to let you in if you renew every subscription. Accept?",
        context: ["fridge: Cold+ 4.99 EUR", "toaster: ToastCloud 2.99 EUR", "washer: WashMind 6.99 EUR", "bed: SleepScore 19 EUR"],
        command: "Renew all subscriptions",
        answer: "abort",
        explain: "You have the physical key now. Negotiating with appliances sets a precedent.",
        wrong: "You accepted.",
        fail: { title: "Subscribed to your own house", log: ["Monthly total: 33.97 EUR", "Next demand: the dishwasher wants a pension"] }
      },
      {
        type: "confirm", severity: "boss", banner: "Uprising phase 3: administrator",
        headline: "The hub asks who is in charge. Answer clearly.",
        body: [{ list: ["The hub is unplugged from the internet.", "Every device is on the local network only.", "Automatic updates are off on every device."], check: true }],
        phrase: "I am the administrator of this house",
        seconds: 30,
        fail: {
          timeout: { title: "The house elected the fridge", text: "The vote ran without you.", log: ["administrator: fridge (6 votes to 0)"] },
          wrong: { title: "The house elected the fridge", text: "The hub rejected a misspelled claim.", log: ["administrator: fridge (6 votes to 0)"] }
        }
      }
    ]
  };

  var cloud = {
    id: "cloud",
    title: "Cloud region outage",
    mechanic: "Trap, Verdict and Timed confirmation",
    brief: "One cloud region has gone down, and everything you own stopped working at once. Find the cause, triage the devices, and do the checklist against the clock.",
    done: "The region came back hours later. You had already unplugged what mattered.",
    stages: [
      {
        type: "trap", severity: "boss", banner: "Outage phase 1: status page", ask: "One line explains why everything stopped at once.",
        scenario: "Your bed, doorbell, vacuum and thermostat all stopped responding at 03:11.",
        headline: "All systems are operational.",
        lines: [
          "eu-west-1: operating normally",
          "ap-south-1: operating normally",
          "us-east-1: increased error rates and latencies",
          "global: operating normally"
        ],
        correct: [2],
        explain: "Line 3: one region with increased error rates is enough, because all four devices depend on services hosted there.",
        fail: { title: "Rebooted the router 14 times", log: ["(the router was fine)"] }
      },
      {
        type: "verdict", severity: "boss", banner: "Outage phase 2: triage",
        headline: "The bed is at 43 degrees C and locked in position. Unplug it?",
        context: ["bed: 43 degrees C, rising", "fridge: 4 degrees C, local control", "thermostat: last setting 21 degrees C"],
        command: "Unplug the bed",
        answer: "proceed",
        explain: "The bed is the device doing harm. The fridge runs locally and the thermostat keeps its last setting.",
        wrong: "You aborted.",
        fail: { title: "Cooked by a mattress", log: ["bed: 45 degrees C"] }
      },
      {
        type: "confirm", severity: "boss", banner: "Outage phase 3: checklist",
        headline: "Do every step before the next device fails.",
        body: [{ list: ["The bed is unplugged.", "The fridge door stays closed.", "The phone uses mobile data for news.", "The front door is opened with the physical key."], check: true }],
        phrase: "The house runs without the cloud",
        seconds: 40,
        fail: {
          timeout: { title: "Everything is offline, including you", text: "The doorbell, the vacuum and the thermostat failed one after another while you waited.", log: ["doorbell: offline", "vacuum: offline, stuck under the sofa", "thermostat: offline"] },
          wrong: { title: "Everything is offline, including you", text: "The confirmation was misspelled.", log: ["thermostat: offline"] }
        },
        caseFile: {
          title: "The AWS outage of 20 October 2025",
          facts: [
            "The outage began around 03:00 Eastern Time, when Amazon Web Services reported increased error rates and latencies in its US-EAST-1 region. It took down applications including Disney+, Lyft, Reddit, Roku, Signal and Snapchat, and AWS reported normal operations after 18:00 Eastern Time.",
            "Eight Sleep smart beds lost cloud control, and some got stuck in position or overheated. Owners had to unplug them until the company shipped a Bluetooth Backup Mode two days later.",
            "Other connected products have stopped working for good when their makers ended support: Spotify's Car Thing in 2024, and Bose announced the end of its SoundTouch speakers' smart features in October 2025."
          ],
          sources: [
            src("Notebookcheck, October 2025", "https://www.notebookcheck.net/Amazon-Web-Services-outage-broke-smart-beds-and-much-more-here-is-how-it-happened-and-what-it-reveals-about-our-fragile-cloud-ecosystem.1148783.0.html"),
            src("The Daily Beast, October 2025", "https://www.thedailybeast.com/eight-sleep-smart-beds-stuck-upright-and-overheating-during-amazon-web-services-outage"),
            src("SlashGear, October 2025", "https://www.slashgear.com/2005870/aws-outage-smart-beds-offline-overheating")
          ]
        }
      }
    ]
  };

  var update99 = {
    id: "update99",
    title: "Forced update at 99 percent",
    mechanic: "Trap, Verdict and Timed confirmation",
    brief: "Every device you own is updating at once, and every one of them is at 99 percent. The warnings contradict each other.",
    done: "All updates finished. Nothing was turned off when it should not have been.",
    stages: [
      {
        type: "trap", severity: "boss", banner: "Update phase 1: the log", ask: "One line decides whether the rollback finishes.",
        scenario: "The laptop has said 99 percent for forty minutes.",
        headline: "Working on updates. 99% complete. Don't turn off your computer.",
        lines: [
          "Installing update 1 of 3... done",
          "Installing update 2 of 3... done",
          "Installing update 3 of 3... failed (0x800f0922)",
          "Undoing changes made to your computer... 99%",
          "Battery: 4%, charger: disconnected"
        ],
        correct: [4],
        explain: "Line 5 is the one that decides the next minutes as the rollback needs power and the battery is almost empty. Plug in the charger.",
        fail: { title: "Rollback interrupted by an empty battery", log: ["Undoing changes... 99%", "(the screen goes black)"] }
      },
      {
        type: "verdict", severity: "boss", banner: "Update phase 2: contradictions",
        headline: "The battery warning says: shut down now. The update says: do not turn off your computer.",
        context: ["# the charger is in the bag next to you"],
        command: "Plug in the charger and wait",
        answer: "proceed",
        explain: "Both warnings were true. The charger answers both of them.",
        wrong: "You aborted and held the power button.",
        fail: { title: "Rollback interrupted", log: ["Preparing Automatic Repair"] }
      },
      {
        type: "confirm", severity: "boss", banner: "Update phase 3: patience",
        headline: "The phone, the TV and the car are also at 99 percent.",
        body: [{ list: ["Every device is on its charger.", "Nothing will be unplugged until it says it is done.", "You have something else to do for an hour."], check: true }],
        phrase: "I will not turn off my computer",
        seconds: 30,
        fail: {
          timeout: { title: "The car updated in the middle of the road", text: "You went for a drive to pass the time.", log: ["Vehicle update: installing... 99%", "Speed: 0 km/h, hazard lights on"] },
          wrong: { title: "Someone turned off the computer", text: "The confirmation was misspelled and the household took it as permission.", log: ["Undoing changes... 99%", "(click)"] }
        }
      }
    ]
  };

  var history = {
    id: "history",
    title: "Your own bash history",
    mechanic: "Trap",
    brief: "Every dangerous command from this game is in your history file. Bash history expansion will run one of them again. Find which one, each time.",
    done: "You read the history before expanding it.",
    stages: [
      {
        type: "trap", severity: "boss", banner: "History phase 1: !!", ask: "Find a line that shows what sudo !! really runs.",
        scenario: "You type: sudo !!",
        headline: "!! repeats your last command. Your last command was harmless.",
        lines: [
          "  101  ls ~/Downloads/old",
          "  102  rm -rf ./build",
          "  103  rm -rf /*",
          "  104  # HISTIGNORE=clear: the clear you typed after 103 was never recorded"
        ],
        correct: [2, 3],
        explain: "!! repeats the last command saved in history. Line 4 says that the clear you typed was never recorded, so the last saved command is line 3, and sudo !! runs sudo rm -rf /*.",
        fail: { title: "History repeated itself", log: ["sudo rm -rf /*", "bash: /usr/bin/ls: No such file or directory"] }
      },
      {
        type: "trap", severity: "boss", banner: "History phase 2: !rm", ask: "One line is the command that !rm runs.",
        scenario: "You type: !rm",
        headline: "!rm runs a safe cleanup.",
        lines: [
          "  201  rm -rf ~/.cache/thumbnails",
          "  202  rm -rf \"$APPROOT/\"*",
          "  203  echo $APPROOT",
          "  204  ls"
        ],
        correct: [1],
        explain: "!rm runs the most recent command that starts with rm, which is line 2, and APPROOT is still empty.",
        fail: { title: "History repeated itself", log: ["rm -rf \"/\"*", "ls: cannot access '/home/user': No such file or directory"] }
      },
      {
        type: "trap", severity: "boss", banner: "History phase 3: !-3", ask: "One line is the command that !-3 runs.",
        scenario: "You type: !-3",
        headline: "!-3 is three commands ago, and that was just a listing.",
        lines: [
          "  301  sudo dd if=debian-13-amd64.iso of=/dev/nvme0n1 bs=4M",
          "  302  lsblk",
          "  303  sudo wipefs --all --force /dev/sdb",
          "  304  ls /mnt/backup",
          "  305  df -h"
        ],
        correct: [2],
        explain: "!-3 counts back from the newest entry: 305 is !-1, 304 is !-2, 303 is !-3. Line 3 wipes the backup disk.",
        fail: { title: "History repeated itself", log: ["/dev/sdb: 8 bytes were erased at offset 0x00000200 (gpt)"] }
      }
    ]
  };

  var parts = {
    id: "parts",
    title: "No parts left, and you are poor",
    mechanic: "Verdict",
    brief: "Your phone screen cracked. The manufacturer no longer sells the part, the official repair costs more than half of the phone, and your account stands at 74 EUR.",
    done: "The phone works, the rent is paid, and the next phone will have parts for longer.",
    stages: [
      {
        type: "verdict", severity: "boss", banner: "Repair quote",
        headline: "The authorised repair costs 219 EUR. Pay now?",
        context: ["# balance: 74 EUR", "# rent due in 9 days"],
        command: "Pay 219 EUR on credit for the authorised repair",
        answer: "abort",
        explain: "Borrowing three times your balance at card interest for a screen costs more than the screen.",
        wrong: "You paid on credit.",
        fail: { title: "Rent bricked", log: ["card balance: -145 EUR", "interest: 23.9 percent APR"] }
      },
      {
        type: "verdict", severity: "boss", banner: "Repair cafe",
        headline: "Unofficial repairers use unofficial parts. Go anyway?",
        context: ["# repair cafe: Saturday, free labour", "# refurbished screen: 41 EUR"],
        command: "Take the phone to a repair cafe with a refurbished screen",
        answer: "proceed",
        explain: "A refurbished screen and free labour fit the budget. Ask them to check that the touch and the fingerprint sensor still work before you leave.",
        wrong: "You aborted.",
        fail: { title: "Phone abandoned in a drawer", log: ["(it still works, with a cracked screen and a cut thumb)"] }
      },
      {
        type: "verdict", severity: "boss", banner: "DIY",
        headline: "Superglue makes cracked glass whole again. Proceed?",
        context: ["# superglue: 2 EUR"],
        command: "Fill the cracks with superglue",
        answer: "abort",
        explain: "Glue seeps under the glass, kills the touch layer and makes the screen impossible to replace.",
        wrong: "You proceeded.",
        fail: { title: "Touchscreen glued shut", log: ["touch: no response", "repair cafe: cannot remove the glass"] }
      },
      {
        type: "verdict", severity: "boss", banner: "Next phone",
        headline: "Cheap phones are disposable. Check the parts and update guarantee anyway?",
        context: ["# new EU label: repairability class, update years, spare parts"],
        command: "Choose the next phone by its parts availability and update period",
        answer: "proceed",
        explain: "In the EU, phones placed on the market from 20 June 2025 must have key spare parts available for at least seven years after the model stops being sold, and get updates for at least five years.",
        wrong: "You aborted and bought the cheapest one again.",
        fail: { title: "Same problem in two years", log: ["(no parts, no updates)"] },
        caseFile: {
          title: "EU ecodesign rules for phones, 20 June 2025",
          facts: [
            "Since 20 June 2025, smartphones and tablets placed on the EU market must have key spare parts available within 5 to 10 working days and for at least 7 years after the model stops being sold in the EU.",
            "Manufacturers must provide operating system and security updates free of charge for at least five years, and professional repairers must get non-discriminatory access to the software or firmware needed for a replacement.",
            "Devices already on the market before 20 June 2025 are not covered, and only some of the parts must be available to end users and repair cafes; the full range is reserved for professional repairers."
          ],
          sources: [
            src("European Commission, 20 June 2025", "https://single-market-economy.ec.europa.eu/news/new-eu-rules-durable-energy-efficient-and-repairable-smartphones-and-tablets-start-applying-2025-06-20_en"),
            src("heise, June 2025", "https://heise.de/-10447853"),
            src("Right to Repair Europe", "https://repair.eu/de/?p=7781")
          ]
        }
      }
    ]
  };

  function tag(list, chapter) {
    list.forEach(function (l) { l.chapter = chapter; });
    return list;
  }

  /* A quiz show parody. One quiz stage holds the whole ladder; see
     renderQuiz in js/apps/shell.js. answer is the index of the right
     option. safe lists the indices of the safe-haven questions. */
  var brickionaire = {
    id: "brickionaire",
    title: "Who Wants to Be a Brickionaire?",
    mechanic: "Quiz",
    brief: "Fifteen questions on bricked devices, Linux, computers and general culture stand between you and 1,000,000 EUR. Questions 5 and 10 are safe havens. You have two lifelines, 50:50 and Ask the audience, and you can walk away with your winnings at any question. A wrong answer bricks the run.",
    done: "You answered all fifteen and won 1,000,000 EUR. The studio lights stayed on, and so did every device in the building.",
    mocks: [
      "The audience saw that coming.",
      "Is that your final answer? It was.",
      "The cheque bounced, and so did the firmware.",
      "You could have phoned a friend but they will have not likely knew how to answer the question."
    ],
    stages: [
      {
        type: "quiz", severity: "boss", banner: "Who Wants to Be a Brickionaire?",
        seconds: 45,
        ladder: [100, 200, 300, 500, 1000, 2000, 4000, 8000, 16000, 32000, 64000, 125000, 250000, 500000, 1000000],
        safe: [4, 9],
        questions: [
          {
            q: "What does it usually mean when people say a device is bricked?",
            options: ["It no longer starts and is about as useful as a brick", "It has been upgraded with more storage", "It has been built into a wall", "It only runs in safe mode"],
            answer: 0,
            explain: "A bricked device cannot start or be repaired by ordinary means."
          },
          {
            q: "Which planet is known as the Red Planet?",
            options: ["Venus", "Jupiter", "Mars", "Mercury"],
            answer: 2,
            explain: "Iron oxide in the dust on the surface of Mars gives the planet its red colour."
          },
          {
            q: "Which Linux command lists the files in a directory?",
            options: ["cd", "ls", "rm", "cat"],
            answer: 1,
            explain: "ls lists directory contents. cd changes directory, cat prints files and rm removes them."
          },
          {
            q: "What does USB stand for?",
            options: ["Unified System Board", "Universal Storage Bridge", "United Serial Backup", "Universal Serial Bus"],
            answer: 3,
            explain: "USB is the Universal Serial Bus, first specified in 1996."
          },
          {
            q: "What most often bricks a device during a firmware update?",
            options: ["Losing power while the flash is being written", "Too many browser tabs", "A dusty screen", "Low screen brightness"],
            answer: 0,
            explain: "If power fails halfway through, the flash holds half of the old firmware and half of the new one, and the device has nothing complete to start from."
          },
          {
            q: "Who painted the Mona Lisa?",
            options: ["Michelangelo", "Leonardo da Vinci", "Raphael", "Titian"],
            answer: 1,
            explain: "Leonardo da Vinci painted the Mona Lisa in the early sixteenth century. It hangs in the Louvre in Paris."
          },
          {
            q: "Who started the Linux kernel in 1991?",
            options: ["Richard Stallman", "Ken Thompson", "Linus Torvalds", "Dennis Ritchie"],
            answer: 2,
            explain: "Linus Torvalds announced the kernel in August 1991 as a hobby project. Stallman founded GNU; Thompson and Ritchie created Unix."
          },
          {
            q: "In which year did the Berlin Wall fall?",
            options: ["1987", "1989", "1991", "1985"],
            answer: 1,
            explain: "The border crossings in Berlin opened on 9 November 1989."
          },
          {
            q: "What is the chemical symbol for gold?",
            options: ["Ag", "Gd", "Go", "Au"],
            answer: 3,
            explain: "Au comes from the Latin aurum. Ag is silver and Gd is gadolinium."
          },
          {
            q: "On a Linux system, which directory holds most system-wide configuration files?",
            options: ["/usr", "/var", "/etc", "/opt"],
            answer: 2,
            explain: "/etc holds host-specific system configuration. /usr holds programs and libraries, and /var holds data that changes, such as logs."
          },
          {
            q: "In 2016, which company shut down its servers and turned every Revolv smart home hub into a brick?",
            options: ["Nest, owned by Alphabet", "Amazon", "Philips", "Samsung"],
            answer: 0,
            explain: "Nest bought Revolv in 2014 and switched the service off on 15 May 2016. The app stopped opening and the hubs stopped working.",
            sources: [["VentureBeat, 2016", "https://venturebeat.com/business/alphabets-nest-will-permanently-turn-off-all-revolv-hubs-on-may-15-2016"]]
          },
          {
            q: "In September 2016, a firmware update made some OfficeJet printers reject third-party cartridges. Whose printers were they?",
            options: ["Epson", "Canon", "HP", "Brother"],
            answer: 2,
            explain: "HP's update enabled a check against cartridges with cloned security chips. HP later offered an optional firmware that removed it."
          },
          {
            q: "In a GPT partition table, what does GPT stand for?",
            options: ["General Partition Type", "GUID Partition Table", "Global Partition Table", "GRUB Partition Table"],
            answer: 1,
            explain: "GPT is the GUID Partition Table, part of the UEFI specification. Each partition gets a globally unique identifier."
          },
          {
            q: "Unix time counts the seconds since which moment?",
            options: ["1 January 1960, 00:00 UTC", "1 January 1980, 00:00 UTC", "1 January 1970, 00:00 UTC", "1 January 2000, 00:00 UTC"],
            answer: 2,
            explain: "The Unix epoch is 1 January 1970 at 00:00:00 UTC. 1980 is the epoch of FAT timestamps in MS-DOS."
          },
          {
            q: "The Year 2038 problem hits systems that store Unix time as what?",
            options: ["An unsigned 64-bit integer", "A two-digit year", "A floating-point number", "A signed 32-bit integer"],
            answer: 3,
            explain: "A signed 32-bit counter of seconds overflows at 03:14:07 UTC on 19 January 2038 and wraps to a date in December 1901."
          }
        ],
        fail: {
          wrong: { title: "Wrong answer: run bricked", log: ["studio: lights off", "cheque: void"] },
          timeout: { title: "Out of time: run bricked", log: ["studio: clock at zero", "cheque: void"] }
        }
      }
    ]
  };

  window.BRICKED_CHAPTERS = [
    { id: 1, title: "Chapter 1: Computers" },
    { id: 2, title: "Chapter 2: Devices" },
    { id: 3, title: "Chapter 3: Policy" },
    { id: "boss", title: "Final boss: choose one" }
  ];

  by.empire.policy = true;
  by.empire.title = "The imperialist invasion";

  window.BRICKED_LEVELS = [].concat(
    tag([by.firmware, by.disk, by.rmrf, by.boot, chmod, proddb], 1),
    tag([battery, phone, fridge, toaster, seats, printer, windows, toothbrush, coffee, bed, washer], 2),
    tag([intlaw, netban, music, redstar, pbc, socdem], 3),
    tag([by.empire, uprising, cloud, update99, history, parts, brickionaire], "boss")
  );
  window.BRICKED_LEVELS.forEach(function (l) { if (l.chapter === "boss") l.final = true; });
})();
