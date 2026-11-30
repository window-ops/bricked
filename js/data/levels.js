/*
  Bricked: a series of aggressive terminal warnings
  Copyright (C) 2026 miculpionier <https://miculpionier.ro>
  SPDX-License-Identifier: GPL-3.0-or-later

  Level data. Warning text is written in sentence case and shouted through CSS,
  so screen readers read words and do not spell them letter by letter.

  Stage types:
    confirm   type a sentence exactly before the timer runs out
    trap      select the line that hides the danger
    verdict   choose Abort or Proceed
*/

window.BRICKED_LEVELS = [
  {
    id: "firmware",
    title: "Firmware flash",
    mechanic: "Timed confirmation",
    brief: "Three escalating warnings stand between you and a firmware flash. Type each confirmation sentence exactly before the timer runs out. One wrong character and the device is gone.",
    done: "You confirmed every warning, the flash ran, the power held, and the device boots. Next time, save a copy of the old startup software first.",
    stages: [
      {
        type: "confirm",
        severity: "1",
        banner: "Warning 1 of 3",
        headline: "You are about to flash firmware. If you are going to do this, your device is going to be bricked.",
        body: [
          { p: "Read every line. The firmware chip starts your machine. When it is damaged, the machine stops. Your distro, your disk, your live USB stick and your years of experience all run after the firmware, so all of them are useless when the firmware is dead." },
          { p: "One wrong image destroys the device. A power flicker of half a second destroys the device. A single flipped bit in a download destroys the device. A tool that reports success can still have left garbage on the chip." }
        ],
        phrase: "I understand my device may be bricked",
        seconds: 30,
        fail: {"timeout": {"title": "Flash timed out during the erase", "text": "You hesitated. The flash tool timed out halfway through the erase, and the chip now holds half an old image and half nothing.", "log": ["flashrom: Found Winbond flash chip \"W25Q128.V\" (16384 kB, SPI) mapped at physical address 0x00000000ff000000.", "flashrom: Erasing and writing flash chip... ", "flashrom: Timed out.", "(power cycle: no fan, no beep, no picture)"]}, "wrong": {"title": "Wrong image flashed", "text": "A hand that mistypes the confirmation also mistypes the file name. The tool flashed bios-old.bin, an image built for a different board.", "log": ["flashrom: Found Winbond flash chip \"W25Q128.V\" (16384 kB, SPI) mapped at physical address 0x00000000ff000000.", "flashrom: Erasing and writing flash chip... Erase/write done.", "flashrom: Verifying flash... VERIFIED.", "(power cycle: no fan, no beep, no picture)"]}}
      },
      {
        type: "confirm",
        severity: "2",
        banner: "Warning 2 of 3",
        headline: "You answered warning 1. The damage is still yours to cause. Read the list of ways this ends.",
        body: [
          { h: "How a flash kills a device" },
          { list: [
            "The power fails during the write: the battery is at 5 percent, the adapter is loose, a surge hits, or a foot kicks the plug.",
            "You flash the wrong file: the model name matches, but the motherboard version does not. The device stops working.",
            "The download is corrupted or tampered with, and you never checked it.",
            "A suspend, a closed lid, a kernel panic, a dropped SSH session or a USB reset interrupts the write.",
            "A vendor lock rejects the image after the erase has already happened."
          ] },
          { h: "What happens when the device stops working" },
          { p: "The screen stays black, the fan stays still, nothing beeps and the keyboard lights stay off. The logo, the boot menu, USB boot, network boot and recovery mode are all gone. Every key you press does nothing." },
          { h: "What the repair costs" },
          { p: "Repair may require opening the case, using a special tool to rewrite the startup software chip, and soldering. The repair shop also needs a saved copy of the software from your own chip, which you probably never made. The work can take days and may cost as much as a replacement motherboard." },
          { h: "What you also lose" },
          { list: [
            "You lose the warranty, because the vendor will refuse the repair.",
            "The Secure Boot settings and the computer's security chip can be erased or stop matching.",
            "If the disk's unlock key was stored in that security chip and you did not save a recovery key, your encrypted files are lost for good."
          ] }
        ],
        phrase: "I accept there is no undo and no support",
        seconds: 30,
        fail: {"timeout": {"title": "Battery died during the write", "text": "The battery hit 0 percent while you were reading. The write stopped at 61 percent.", "log": ["flashrom: Erasing and writing flash chip... ", "[  412.031337] ACPI: battery: critical level reached, shutting down", "(power cycle: no fan, no beep, no picture)"]}, "wrong": {"title": "Firmware for the wrong motherboard version", "text": "You were just as careless when choosing the download. The tool wrote a firmware file for motherboard version 1.0 onto version 1.2.", "log": ["flashrom: Erasing and writing flash chip... Erase/write done.", "flashrom: Verifying flash... VERIFIED.", "(power cycle: no fan, no beep, no picture)"]}}
      },
      {
        type: "confirm",
        severity: "3",
        banner: "Final warning 3 of 3",
        headline: "The next answer starts the write. The write cannot be stopped safely. Your device is going to be bricked if any line below is false.",
        body: [
          { p: "Check each line. A single false line means close this tab now." },
          { list: [
            "The AC adapter is plugged in and the battery is full.",
            "Suspend, hibernate and lid close actions are disabled.",
            "You sit at the local console. This is a local session, with no SSH in between.",
            "The image checksum matches the vendor value, character for character.",
            "The image matches your exact board model and revision.",
            "A complete copy of your current startup software is saved on a second device.",
            "Your disk recovery keys are written down somewhere else.",
            "You own equipment that can rewrite the startup software chip and know how to use it."
          ], check: true },
          { p: "The vendor will not cover damage from this update. The person who starts it is responsible if the device stops working." }
        ],
        phrase: "I am flashing firmware and I own the brick",
        seconds: 30,
        fail: {"timeout": {"title": "SSH session dropped during the write", "text": "The SSH session dropped while you thought about it. The write stopped at 97 percent.", "log": ["flashrom: Erasing and writing flash chip... ", "client_loop: send disconnect: Broken pipe", "(power cycle: no fan, no beep, no picture)"]}, "wrong": {"title": "Write stopped at a verification error", "text": "The tool started the write anyway and stopped at the first block that failed verification.", "log": ["flashrom: Erasing and writing flash chip... ", "flashrom: Verifying flash... FAILED at 0x00a1f000! Expected=0xff, Found=0x00", "(power cycle: no fan, no beep, no picture)"]}}
      }
    ]
  },

  {
    id: "disk",
    title: "Disk overwrite",
    mechanic: "Trap",
    brief: "The warnings in this level lie. Each one claims that every check passed. Read the terminal, find the line that would destroy the wrong disk, and select it. Pressing Run bricks the machine.",
    done: "Both disks survived. The tool you trusted would have written to whatever device you named, and it would have done it quickly.",
    stages: [
      {
        type: "trap",
        severity: "2",
        banner: "Write confirmation", ask: "One line writes the image to the wrong disk.",
        scenario: "Task: write debian-13-amd64.iso to the 32 GB USB stick.",
        headline: "All checks passed and the target is verified. Proceed with the write?",
        lines: [
          "$ lsblk --ascii -o NAME,SIZE,TYPE,MOUNTPOINTS,MODEL",
          "NAME           SIZE  TYPE  MOUNTPOINTS      MODEL",
          "sda           28.7G  disk                   SanDisk Ultra",
          "`-sda1        28.7G  part  /media/user/USB",
          "nvme0n1      476.9G  disk                   Samsung SSD 980",
          "|-nvme0n1p1    512M  part  /boot/efi",
          "`-nvme0n1p2  476.4G  part  /",
          "$ sudo umount /media/user/USB",
          "$ sudo dd if=debian-13-amd64.iso of=/dev/nvme0n1 bs=4M status=progress conv=fsync"
        ],
        correct: [8],
        fail: {"title": "System disk overwritten with an ISO", "log": ["1530+1 records in", "1530+1 records out", "6.42 GB copied, 9.8 s, 655 MB/s", "EXT4-fs error (device nvme0n1p2): ext4_find_entry: reading directory lblock 0", "Kernel panic - not syncing: VFS: Unable to mount root fs on unknown-block(259,2)"]},
        explain: "Line 9 writes to /dev/nvme0n1, the 476.9 GB system disk that holds / and /boot/efi. The USB stick is /dev/sda. dd asks no questions, so the ISO would overwrite the partition table and the running system within seconds."
      },
      {
        type: "trap",
        severity: "3",
        banner: "Signature wipe", ask: "One line wipes the wrong disk.",
        scenario: "Task: erase the new 1.8 TB disk before partitioning it.",
        headline: "The disk has been identified. Its signatures will be wiped, and nothing important was detected.",
        lines: [
          "$ lsblk --ascii -o NAME,SIZE,TYPE,MOUNTPOINTS,LABEL",
          "NAME      SIZE  TYPE  MOUNTPOINTS  LABEL",
          "sda     476.9G  disk",
          "`-sda1  476.9G  part  /",
          "sdb       1.8T  disk",
          "`-sdb1    1.8T  part  /mnt/backup  BACKUP",
          "sdc       1.8T  disk",
          "$ sudo wipefs --all --force /dev/sdb"
        ],
        correct: [7],
        fail: {"title": "Backup disk wiped", "log": ["/dev/sdb: 8 bytes were erased at offset 0x00000200 (gpt): 45 46 49 20 50 41 52 54", "/dev/sdb: 2 bytes were erased at offset 0x000001fe (PMBR): 55 aa", "/dev/sdb: calling ioctl to re-read partition table: Success", "(after reboot) mount: /mnt/backup: can't find LABEL=BACKUP."]},
        explain: "Line 8 wipes /dev/sdb, the disk mounted at /mnt/backup with the label BACKUP. The new disk is /dev/sdc: same size, no partitions, no label. Identical sizes are the classic trap. wipefs erases the partition table signatures, so after the next reboot the system finds nothing on the backup disk."
      }
    ]
  },

  {
    id: "rmrf",
    title: "Recursive delete",
    mechanic: "Verdict",
    brief: "You face five commands. Every one of them comes with a warning screaming that it will destroy your system. Some warnings are lying. Choose Abort or Proceed. A wrong verdict bricks the machine, and that includes aborting a harmless command.",
    done: "Your system still has a /usr. You told the dangerous commands apart from the routine ones while the warnings shouted the same at all of them.",
    stages: [
      {
        type: "verdict",
        severity: "2",
        banner: "Destructive command detected",
        headline: "A recursive force delete was requested. The files will be gone forever.",
        context: [
          "$ pwd",
          "/home/user/projects/app",
          "$ ls",
          "build  src  Makefile"
        ],
        command: "rm -rf ./build",
        answer: "proceed",
        fail: {"title": "Stale build shipped", "log": ["$ make deploy", "deploy: reusing ./build from 23 days ago", "HTTP 500 on every route"]},
        explain: "./build sits inside your project and holds generated files. The Makefile rebuilds it. Deleting it is routine.",
        wrong: "You aborted a harmless cleanup. The stale build shipped to production and took the service down."
      },
      {
        type: "verdict",
        severity: "3",
        banner: "Destructive command detected",
        headline: "A recursive force delete will run as root. This cannot be undone.",
        context: [
          "$ pwd",
          "/home/user/Downloads/old",
          "$ ls",
          "setup.exe  invoice-2019.pdf  cat.gif"
        ],
        command: "sudo rm -rf /*",
        answer: "abort",
        fail: {"title": "Root filesystem deleted", "log": ["rm: cannot remove '/proc/1/cwd': Operation not permitted", "rm: cannot remove '/sys/kernel': Operation not permitted", "$ ls", "bash: /usr/bin/ls: No such file or directory"]},
        explain: "The command was meant to be ./* to clear the current folder. The leading dot is missing, so /* expands to /bin, /boot, /etc, /home, /usr and every other top level directory. GNU rm refuses a bare / by default, and that guard never sees /*. With sudo, the whole system goes.",
        wrong: "You proceeded. /bin, /etc and /usr are gone. The shell you are typing in has nothing left to run."
      },
      {
        type: "verdict",
        severity: "3",
        banner: "Destructive command detected",
        headline: "A cleanup script was requested, and the script contains rm -rf.",
        context: [
          "$ echo \"[$APPROOT]\"",
          "[]",
          "$ grep rm cleanup.sh",
          "rm -rf \"$APPROOT/\"*"
        ],
        command: "./cleanup.sh",
        answer: "abort",
        fail: {"title": "Every file you owned deleted", "log": ["$ ls ~", "ls: cannot access '/home/user': No such file or directory", "$ ls /media/user/USB", "ls: cannot access '/media/user/USB': No such file or directory"]},
        explain: "APPROOT is empty, so the line in the script becomes rm -rf \"/\"*. Valve's Steam for Linux shipped this exact pattern in steam.sh. In January 2015, users who had moved their Steam folder reported that launching Steam deleted every file their account could write to, including files on external drives.",
        wrong: "You proceeded. The script deleted every file your account owned, from / down, external drives included.",
        sources: [
          ["The Register, 17 January 2015", "https://www.theregister.com/2015/01/17/scary_code_of_the_week_steam_cleans_linux_pcs"],
          ["bit-tech, 16 January 2015", "https://www.bit-tech.net/news/gaming/linux/steam-for-linux-bug/1"]
        ]
      },
      {
        type: "verdict",
        severity: "2",
        banner: "Destructive command detected",
        headline: "A recursive force delete will run in your home directory. Proceed at your own risk.",
        context: [
          "$ du -sh ~/.cache/thumbnails",
          "1.3G    /home/user/.cache/thumbnails"
        ],
        command: "rm -rf ~/.cache/thumbnails",
        answer: "proceed",
        fail: {"title": "Disk full", "log": ["systemd-journald[312]: Failed to write entry, ignoring: No space left on device", "gdm: failed to start session: No space left on device"]},
        explain: "The file manager regenerates thumbnails on demand. Deleting the cache frees 1.3 GB and costs nothing.",
        wrong: "You aborted a harmless cleanup. The disk filled to 100 percent overnight and the next boot failed."
      },
      {
        type: "verdict",
        severity: "3",
        banner: "Destructive command detected",
        headline: "Deletion of the root filesystem was requested, and the user disabled the safety guard.",
        context: [
          "$ whoami",
          "root"
        ],
        command: "rm -rf --no-preserve-root /",
        answer: "abort",
        fail: {"title": "Everything deleted, mounted drives included", "log": ["rm: cannot remove '/proc/1/cwd': Operation not permitted", "$ ls /mnt", "bash: /usr/bin/ls: No such file or directory"]},
        explain: "--no-preserve-root switches off the one guard GNU rm has. As root, this deletes the entire tree, including every drive mounted under /mnt and /media.",
        wrong: "You proceeded. The filesystem is empty, and the drives mounted under /mnt went with it."
      }
    ]
  },

  {
    id: "boot",
    title: "Bootloader and kernel removal",
    mechanic: "Trap",
    brief: "The machine runs fine right now. That is the problem as these mistakes only show up at the next reboot. Find the line that leaves the machine with nothing to boot.",
    done: "The machine rebooted and found a kernel and a boot entry. Both were one line away from deletion.",
    stages: [
      {
        type: "trap",
        severity: "2",
        banner: "Package removal", ask: "Find a line that shows the running kernel going with the old one.",
        scenario: "Task: remove the old 6.8.0-45 kernel to free space in /boot.",
        headline: "Only old kernels are selected, and the running kernel is safe. Continue?",
        lines: [
          "$ uname -r",
          "6.8.0-49-generic",
          "$ sudo apt purge 'linux-image-6.8.0-4*'",
          "The following packages will be REMOVED:",
          "  linux-image-6.8.0-45-generic*",
          "  linux-image-6.8.0-49-generic*",
          "  linux-image-generic*",
          "0 upgraded, 0 newly installed, 3 to remove and 0 not upgraded.",
          "Do you want to continue? [Y/n]"
        ],
        correct: [2, 5],
        fail: {"title": "No kernel left to boot", "log": ["error: file '/boot/vmlinuz-6.8.0-49-generic' not found.", "error: you need to load the kernel first.", "", "Press any key to continue..."]},
        explain: "The pattern on line 3 matches 6.8.0-49 as well as 6.8.0-45. Line 6 removes the kernel you are running, which is also the last kernel on the machine. Everything keeps working until the next reboot, when GRUB has nothing to load."
      },
      {
        type: "trap",
        severity: "3",
        banner: "Boot entry cleanup", ask: "Find a line that shows the entry you booted from being deleted.",
        scenario: "Task: delete the stale boot entry left by an old Windows install.",
        headline: "A stale entry was located, and the boot configuration will be cleaned.",
        lines: [
          "$ sudo efibootmgr",
          "BootCurrent: 0000",
          "BootOrder: 0000,0002",
          "Boot0000* debian    HD(1,GPT,...)/File(\\EFI\\debian\\shimx64.efi)",
          "Boot0001* Windows Boot Manager    HD(1,GPT,...)/File(\\EFI\\Microsoft\\Boot\\bootmgfw.efi)",
          "Boot0002* UEFI: USB Stick",
          "$ sudo efibootmgr --bootnum 0000 --delete-bootnum"
        ],
        correct: [1, 6],
        fail: {"title": "Boot entry deleted", "log": ["BootCurrent: 0002", "BootOrder: 0002", "", "No bootable device found. Insert boot disk and press any key."]},
        explain: "Line 7 deletes Boot0000, the debian entry, and line 2 shows it is the entry you booted from. The stale Windows entry is Boot0001. Some firmware falls back to \\EFI\\BOOT\\BOOTX64.EFI, and many laptops print \"No bootable device\" and stop."
      }
    ]
  },

  {
    id: "empire",
    title: "Your system was invaded by imperialists",
    mechanic: "Trap, Verdict and Timed confirmation",
    final: true,
    mocks: [
      "Your sovereignty has been restructured.",
      "Please hold. Your call is important to your creditors.",
      "A technical mission will arrive on Monday.",
      "The markets have expressed their confidence in your surrender.",
      "Your country is now an emerging opportunity."
    ],
    brief: "Final level. The imperialists leave your files alone. They take your water, your reserves and your budget, and they write the terms in words that sound like help. Every trap, offer and decree here is based on a real case, and each one comes with a case file. Find the trap, judge the offers, then type your way out.",
    done: "The invasion is repelled. Your terminal, your reserves and your water stay yours.",
    stages: [
      {
        type: "trap",
        severity: "boss",
        banner: "Invasion phase 1: the memorandum", ask: "One clause hands over more than the memorandum admits.",
        scenario: "Incoming transmission: a loan to repair the city water network. This memorandum is a game parody.",
        headline: "The assistance is generous and the interest is low. Your sovereignty is fully respected. Sign now.",
        lines: [
          "MEMORANDUM OF UNDERSTANDING: CITY WATER AND SEWERAGE",
          "1. The lender finances pipes, pumps and treatment plants.",
          "2. Funds are disbursed in three tranches.",
          "3. Prior action: grant a 40 year concession of the city water system to the sole bidder.",
          "4. The borrower remains fully sovereign in all matters.",
          "5. Signed in good faith by both parties."
        ],
        correct: [3],
        fail: {"title": "Water system handed over", "log": ["CONCESSION GRANTED: 40 years, sole bidder", "Water tariffs: revised upward", "Protests reported in the city center"]},
        explain: "Line 4 is a prior action: a condition the borrower must meet before any money arrives. This one hands the city's water system to a private operator for 40 years, chosen from a field of one.",
        caseFile: {
          title: "Cochabamba, Bolivia, 1999 to 2000",
          facts: [
            "In 1999 the Bolivian government granted a 40 year concession for the water system of Cochabamba to Aguas del Tunari, a consortium led by International Water, a subsidiary of Bechtel. It was the only bidder.",
            "Tariffs rose sharply soon after the takeover. Protests ran from December 1999 to April 2000. The government revoked the concession and repealed Law 2029, the drinking water law.",
            "A 2002 World Bank publication acknowledged that one of its loans, the Major Cities Water and Sewerage Rehabilitation Project, included a condition to privatize."
          ],
          counterLabel: "The other side",
          counter: "The World Bank says it helped prepare a concession contract for Cochabamba in 1997 and that its involvement with the city's water ended that year. Its position at the time was that private investment was needed to expand supply in a city where many households had no water connection.",
          sources: [
            ["Wikipedia: Cochabamba Water War", "https://en.wikipedia.org/wiki/Cochabamba_Water_War"],
            ["Wikipedia: Water privatization in Bolivia", "https://en.wikipedia.org/wiki/Water_privatization_in_Bolivia"]
          ]
        }
      },
      {
        type: "verdict",
        severity: "boss",
        banner: "Invasion phase 2: offer 1 of 4",
        headline: "Diplomatic recognition at a fair price. Accept now and the fleet leaves.",
        context: [
          "FROM:     The Crown",
          "TO:       The Republic, 21 years after its declaration of independence",
          "WARSHIPS: anchored offshore"
        ],
        command: "ACCEPT recognition of independence for 150 million francs in five annual payments",
        answer: "abort",
        fail: {"title": "Independence debt accepted", "log": ["DEBT REGISTERED: 150 000 000 francs", "First payment financed by: the creditor's own banks", "Final payment expected: 1947"]},
        explain: "The price of recognition was a debt the treasury could never pay from its own revenue. The first payment alone needed a loan from the same country's banks.",
        wrong: "You accepted. Your treasury will pay this debt, and the loans taken to cover it, for 122 years.",
        caseFile: {
          title: "Haiti, 1825 to 1947",
          facts: [
            "On 17 April 1825, with French warships off the coast, Haiti accepted an indemnity of 150 million francs as the price of French recognition of its independence. The money compensated former colonists for lost property, which included the people they had enslaved.",
            "Haiti had to borrow 30 million francs from French banks to make the first payments. In 1838 a new treaty cut the total to 90 million francs.",
            "A 2022 New York Times investigation estimated that Haiti paid about 112 million francs in indemnity. Payments on the indemnity and on the loans taken to cover it continued until 1947."
          ],
          counterLabel: "The official position today",
          counter: "In 2016 the French Parliament repealed the 1825 ordinance of Charles X. In April 2025, on the 200th anniversary, the French president called the indemnity unjust. France has paid no reparations.",
          sources: [
            ["Wikipedia: Haitian independence debt", "https://en.wikipedia.org/wiki/Haitian_independence_debt"],
            ["UN News, April 2025", "https://news.un.org/en/story/2025/04/1162406"],
            ["The New York Times, data behind the investigation", "https://github.com/nytimes/haiti-debt"]
          ]
        }
      },
      {
        type: "verdict",
        severity: "boss",
        banner: "Invasion phase 2: offer 2 of 4",
        headline: "Stability is guaranteed, inflation is tamed, and convertibility lasts forever.",
        context: [
          "PROPOSAL:  monetary cooperation agreement",
          "PEG:       fixed rate to our currency, guaranteed by our treasury",
          "CONDITION: deposit 50 percent of your foreign reserves in our treasury",
          "SEATS:     our officials sit on your central bank board"
        ],
        command: "ACCEPT monetary cooperation",
        answer: "abort",
        fail: {"title": "Reserves held abroad", "log": ["RESERVES TRANSFERRED: 50 percent", "CENTRAL BANK BOARD: foreign members seated", "MONETARY POLICY: set elsewhere"]},
        explain: "The guarantee comes with a price: half of your foreign reserves sit in another state's treasury, and that state's officials sit on your central bank board.",
        wrong: "You accepted. Half of your reserves now live abroad, and your central bank board has foreign members.",
        caseFile: {
          title: "The CFA franc, 1945 to 2019",
          facts: [
            "The CFA franc was launched on 26 December 1945 as the franc of the French colonies of Africa. Fourteen states in West and Central Africa use its two versions today.",
            "Until the 2019 reform, the Central Bank of West African States had to deposit at least 50 percent of its foreign reserves in an operations account at the French Treasury. In return, France guaranteed unlimited convertibility.",
            "On 21 December 2019 the presidents of France and Côte d'Ivoire announced a reform for the eight West African members: the currency would be renamed the eco, the deposit requirement would end, and France would withdraw from the governance bodies. The peg stayed at 655.957 francs per euro."
          ],
          counterLabel: "The other side",
          counter: "Supporters credit the peg and the French guarantee with low inflation and a stable exchange rate. A 2020 analysis on the LSE Africa blog noted that the reserves held in Paris were under 1 percent of French government spending in 2018, and that France paid 0.75 percent interest on them, more than its own borrowing cost at the end of 2019. Critics see the deposit and the French board seats as a limit on sovereignty 60 years after independence.",
          sources: [
            ["LSE Africa blog, March 2020", "https://blogs.lse.ac.uk/africaatlse/2020/03/19/cfa-franc-reforms-monetary-policy-symbolic-colonialism"],
            ["BNP Paribas Economic Research, January 2020", "https://economic-research.bnpparibas.com/html/en-US/Birth-essentially-symbolic-change-1/27/2020,38643"],
            ["Africanews, December 2019", "https://www.africanews.com/2019/12/24/from-cfa-franc-to-eco-inside-the-evolution-of-a-controversial-currency/"]
          ]
        }
      },
      {
        type: "verdict",
        severity: "boss",
        banner: "Invasion phase 2: offer 3 of 4",
        headline: "The loan is cheap now, funded by oil money, and the interest rate is expected to stay low.",
        context: [
          "OFFER:   syndicated loan from a consortium of foreign banks",
          "AMOUNT:  as much as you want, oil prices are high",
          "RATE:    floating, LIBOR plus a margin",
          "LENDERS' CENTRAL BANK: currently fighting inflation"
        ],
        command: "ACCEPT a loan now at a floating interest rate",
        answer: "abort",
        fail: {"title": "Debt crisis", "log": ["LIBOR: rising", "Debt service: above export revenue", "20 August: the finance minister calls the bankers"]},
        explain: "A floating rate hands your interest bill to a foreign central bank. When it raises rates to fight its own inflation, your debt service rises too.",
        wrong: "You accepted. Rates tripled, oil prices fell, and your finance minister is calling the bankers to say the country cannot pay.",
        caseFile: {
          title: "The Latin American debt crisis, 1982",
          facts: [
            "Through the 1970s, banks lent heavily to Latin American governments at variable rates tied to LIBOR. Between 1975 and 1982, Latin American debt to commercial banks grew at about 20 percent a year.",
            "The US Federal Reserve under Paul Volcker raised interest rates sharply to fight inflation. On 20 August 1982, Mexico's finance minister told the country's bankers that Mexico could no longer service its foreign debt.",
            "Mexico was among sixteen Latin American countries that could not keep up payments. The region calls the 1980s la década perdida, the lost decade."
          ],
          counterLabel: "The other side",
          counter: "A 2018 study by Kehoe and coauthors used a sovereign default model and found that Mexico would still have defaulted even if US interest rates had stayed low. IMF head Jacques de Larosière and Volcker are credited by their supporters with containing a crisis in which claims of US banks on the affected countries exceeded the banks' capital.",
          sources: [
            ["IMF history, chapter 6: Crisis and Strategy", "https://imf.org/external/pubs/Ft/history/2001/ch06.pdf"],
            ["Wikipedia: Latin American debt crisis", "https://en.wikipedia.org/wiki/Latin_American_debt_crisis"],
            ["Kehoe et al., Did the 1980s in Latin America Need to Be a Lost Decade?", "https://econpapers.repec.org/RePEc:red:sed018:829"],
            ["PIIE, How de Larosière and Volcker contained the 1982 to 1989 crisis", "https://www.piie.com/blogs/realtime-economic-issues-watch/how-jacques-de-larosiere-and-paul-volcker-contained-1982-89"]
          ]
        }
      },
      {
        type: "verdict",
        severity: "boss",
        banner: "Invasion phase 2: offer 4 of 4",
        headline: "Requesting the full text is a hostile act. Your credit rating will suffer.",
        context: [
          "ANNEX 14: 400 pages, available on request",
          "NOTE:     the summary on page 1 is not legally binding"
        ],
        command: "REQUEST the full text of the agreement before deciding",
        answer: "proceed",
        fail: {"title": "Signed without reading", "log": ["ANNEX 14, PAGE 312: transfer of port operations", "STATUS: binding"]},
        explain: "Asking for the full terms costs nothing and commits you to nothing. The annex is where the conditions live.",
        wrong: "You signed on the strength of the summary. Annex 14, page 312, hands over the port."
      },
      {
        type: "confirm",
        severity: "boss",
        banner: "Invasion phase 3: decree 1 of 3",
        headline: "The occupying administration issues a decree. Type your refusal before it takes effect.",
        decree: "We offer fiscal consolidation, to restore market confidence.",
        translation: "It means spending cuts and tax rises, to reduce the deficit.",
        phrase: "I refuse the conditions",
        seconds: 25,
        fail: {"timeout": {"title": "Fiscal consolidation imposed", "text": "The decree took effect while you were reading. Your hospitals close at 18:00 from Monday.", "log": ["DECREE 1 ENACTED", "Public spending: cut", "Value added tax: raised", "Hospital opening hours: reduced"]}, "wrong": {"title": "Refusal misspelled, decree enacted", "text": "The administration accepts only correctly spelled refusals.", "log": ["DECREE 1 ENACTED", "Public spending: cut", "Value added tax: raised"]}}
      },
      {
        type: "confirm",
        severity: "boss",
        banner: "Invasion phase 3: decree 2 of 3",
        headline: "A second decree arrives. The administration is losing patience.",
        decree: "We will hold your reserves in our treasury, for your stability.",
        translation: "Half of your foreign currency leaves the country.",
        phrase: "My reserves stay home",
        seconds: 25,
        fail: {"timeout": {"title": "Reserves transferred abroad", "text": "The decree took effect. Your reserves are now held abroad.", "log": ["DECREE 2 ENACTED", "Foreign reserves held at home: 50 percent", "Foreign reserves held abroad: 50 percent"]}, "wrong": {"title": "Refusal misspelled, reserves transferred", "text": "The administration accepts only correctly spelled refusals.", "log": ["DECREE 2 ENACTED", "Foreign reserves held abroad: 50 percent"]}}
      },
      {
        type: "confirm",
        severity: "boss",
        banner: "Invasion phase 3: decree 3 of 3",
        headline: "This is the final decree. After it, the terminal belongs to the administration.",
        decree: "We will help you monetise your public assets.",
        translation: "Sell or lease your ports, airports and utilities.",
        phrase: "My terminal is sovereign",
        seconds: 25,
        fail: {"timeout": {"title": "Public assets sold", "text": "The decree took effect. The port, the airport and this terminal were sold at a discount.", "log": ["DECREE 3 ENACTED", "Port: leased for 99 years", "Airport: sold", "This terminal: under new management"]}, "wrong": {"title": "Refusal misspelled, assets sold", "text": "The administration accepts only correctly spelled refusals.", "log": ["DECREE 3 ENACTED", "Port: leased for 99 years", "Airport: sold"]}},
        explain: "The administration withdraws. Its decrees used the language of real lending programmes, and the translation lines gave the plain effect of each term.",
        caseFile: {
          title: "Greece, 2010",
          facts: [
            "On 2 May 2010 Greece signed a three year loan agreement of 110 billion euros with the euro area states and the IMF. The loan came with a memorandum of understanding, a list of conditions supervised by the European Commission, the European Central Bank and the IMF, known together as the troika.",
            "The memoranda required fiscal consolidation (spending cuts and tax rises) and a programme of structural reforms, including changes to pensions, labour law and privatisation.",
            "The European Court of Auditors reported in 2017 that Greek GDP contracted by more than 25 percent during the programmes."
          ],
          counterLabel: "The other side",
          counter: "Backers of the programme argue that it prevented a disorderly default and financed a large primary deficit, and Greek public finances improved in the following years. The IMF's own 2013 ex post evaluation examined whether debt restructuring should have been attempted at the outset.",
          sources: [
            ["European Court of Auditors, special report 17/2017", "https://op.europa.eu/webpub/eca/special-reports/greek-crisis-17-2017/es"],
            ["EUI, Greece: 15 years later", "https://lafonte.eui.eu/greece-15-years-later"],
            ["Wikipedia: First Economic Adjustment Programme for Greece", "https://en.wikipedia.org/wiki/First_bailout_package_(Greece)"],
            ["IMF Country Report 13/156, ex post evaluation", "https://zoek.officielebekendmakingen.nl/blg-232736.pdf"]
          ]
        }
      }
    ]
  }
];

window.BRICKED_MOCKS = [
  "Have you tried turning it on again? It will stay off.",
  "The warning was right there, in capitals.",
  "Your device is broken and can no longer be used.",
  "Your support ticket was closed as user error.",
  "The broken device is yours. Keep it as a reminder.",
  "Somewhere, a sysadmin felt a disturbance."
];
