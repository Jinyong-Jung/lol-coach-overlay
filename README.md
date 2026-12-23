# Rift SensAI

**Real-time AI coaching overlay for League of Legends.**
Live objective timers, jungler tracking, CS and gold deltas, AI-generated coaching, in a lightweight overlay that sits on top of your game.

**[Visit the site](https://dkhobby.com/lol-coach/)** · **[Download the latest release](https://github.com/dkyk0929/lol-coach-overlay/releases/latest)** · **[Release notes](release-notes.md)** · **[Riot API application](docs/riot-production-application.md)**

> Not affiliated with or endorsed by Riot Games. Rift SensAI reads data from Riot's official Live Client Data API and the League Client API. It does not modify game files, inject code into the game process, or automate any gameplay.

---

## See it in action

The screenshots below are the app's real windows, rendered with sample match data.

### New in v3.7: Loud Coach & Your Language

Two big additions: **Loud Coach**, the loudest setting yet, with big on-screen callouts for the habits that lose games, and a **coach that speaks your language**, with 13 languages beyond English.

![Loud Coach callouts: Dragon in 60 with Push wave, Back, Group; a champion warning for 0W 6L on Locke; and the respawn fight verdicts 5v4 FIGHT, 3v5 WAIT and 5v5 CAREFUL](docs/screenshots/loud-coach.png)

#### Loud Coach (off by default)
Turn it on in **Settings → Coach**. Each callout is spoken and shown as a large card with a glowing screen edge, then gets out of the way.
- **Dragon / Baron in 60:** a minute before each spawn, "Push wave › Back › Group". If you're holding 1,100+ gold it shows the amount, so you back and buy first.
- **Fight or wait when you respawn:** a one-word verdict read from the live scoreboard: **5v4 FIGHT**, **5v5 CAREFUL** or **3v5 WAIT**, with the reason underneath ("Zed dead 20s", "2 allies dead · 15s", "Yasuo 8/1 alive"). Riot doesn't share cooldowns or positions, so Flash and ultimate stay your call.
- **Catch a side wave:** after laning (15:00, or 10:00 in Swiftplay), when your farming drops under 5 CS a minute for two minutes. Never right before an objective.
- **Champion warning in champ select:** hover or lock a champion you keep losing on (3+ games, 35% or lower across all your saved games) and it suggests your best ones instead: "0W 6L ON LOCKE · Try Aurelion Sol · Try Ahri".
- Also a **📣 LOUD COACH** button in the control panel.

![Settings, Language & Voice tab: Coach language set to Korean with the Heami voice](docs/screenshots/settings-language.png)

#### Your language
Pick it in **Settings → Language & Voice**: English, 한국어, Español, Português, Français, Deutsch, Italiano, Polski, Türkçe, Русский, 日本語, 中文, Tiếng Việt or ไทย.
- **The AI coach writes in it:** game plans, live tips, post-game reviews, Trends analysis and champion picks.
- **The voice speaks only that language.** Every spoken alert is translated (objectives, jungler missing, respawns, Dragon Soul warnings, Loud Coach callouts), so it never switches to English mid-game. A line without a translation stays on screen instead of being read in English.
- **Official champion and item names** from Riot for your language: 야스오, 존야의 모래시계, not English names dropped into Korean sentences.
- **One voice list:** Voice type lists only the Windows voices installed for your language. If none is installed, it tells you how to add one, and alerts stay in English until you do.
- Menus and on-screen labels stay in English.

#### Settings, reorganized
- **Four tabs:** Coach, Bar, Language & Voice, About. The window is short again and no longer creeps up the screen when you flip a toggle.
- **Show on bar** is a 2×2 set of chips instead of four rows.

#### Trends and timers
- **ARAM no longer counts in Trends.** ARAM games stay in your Matches list, but win rate, champion records, leaks, the drill and champion warnings use Summoner's Rift games only. The header says how many were left out: "last 20 Summoner's Rift matches · 5 ARAM not counted".
- **Swiftplay Elder:** the 15:00 Elder call now fires even if nobody took a dragon.

#### Voice fixes
- The English voice says **"Vee", not "six"**, for Vi, and reads Jarvan IV, Kai'Sa, K'Sante, Kog'Maw, Cho'Gath, Kha'Zix, Rek'Sai, Vel'Koz, Bel'Veth, Xin Zhao and about a dozen other names properly.

### New in v3.6: Honest Trends, Undo & Keyboard Control

A full pass on the Battle Log window. Trends now tells you the truth about your games, Matches is easier to read, nothing can be deleted by accident, and the whole window works from the keyboard.

![Battle Log Trends: five leak cards in rank order with units, the drill card first, How you die, Tough matchups, Champion pool and AI Recommended picks](docs/screenshots/battle-log-trends.jpg)

#### Trends tells the truth
- **Your drill is your #1 problem.** The drill is now the highest-ranked leak that happened again (or, if none did, the highest-ranked one that has a drill). It used to come from a fixed priority list, so the board could lead with your #5 leak while #1–4 sat beside it. Cards always run 1 to 5 in rank order, and the drill card is the wide one. The in-game bar's **Next drill** and the Post-Game check use the same drill.
- **"Last game" means your last game.** Some checks skip games (CS drop-off ignores Jungle, Support and ARAM; late night only counts games after 11 PM). When the game that decided a card isn't your newest match, the card names it instead: "Clean on Corki, Dec 11".
- **No praise without data.** Under 3 games the board shows "Leaks show up after 3 games (1 so far)" instead of a teal "No recurring leaks".
- **Every number says what it counts:** "3.3 a game", "55% of deaths", "6 → 4.8 CS/min", "5/20 games". Pre-objective deaths are shown per game now, with the total on the line below.
- **Small samples stay honest.** Champions played fewer than 3 times show "2 games" instead of 100% or 0%. Session and late-night win-rate splits only appear with 3+ games on each side.
- **Colors mean one thing.** Amber only means "happened again", teal only means "done right". A clean card's number (a count of misses) is drawn in white; only its ✓ line is teal.
- **The range switch can't hang.** The board and record dim while `50` / `100` / `All` load. If nothing comes back within 8 seconds, it returns to the previous range and says so.
- **Clearer labels.** Tough matchups explains its ranking ("enemies you lose to and die to most"), and a top death cause that's already a leak card points at it ("leak 3") instead of repeating it.

![Battle Log Matches grouped by day, each game showing which leaks it repeated or kept clean, one game opened with its leaks, AI review and death chips](docs/screenshots/battle-log-match.png)

#### Matches is easier to read
- **Grouped by day:** "Today · 2 games · 1W 1L". Rows show just the time.
- **Leaks per game:** each row shows which of your top leaks it repeated or kept clean ("✕ 2 again · ✓ 2 clean"), and opening it lists them. A divider marks where those marks stop ("Leak marks cover your last 20 matches").
- **Readable death chips:** "9:54 by Camille · 1438g unspent · Greedy".
- **Cleaner rows:** ARAM games show "ARAM" instead of a raw "NONE"; the ✦ research column is gone (an opened game says "Coaching used live matchup research"); delete is a trash icon.

#### Nothing gets deleted by accident
- **Undo:** deleting a match shows "Akshan game (12/10 22:45) deleted · Undo" for 8 seconds, with a line that drains. Hovering the bar pauses it.
- **Clear all asks first:** it says how many matches will go and that Trends and habit tracking start over, with Cancel focused. It only shows on the Matches tab.

#### Keyboard and screen readers
- Rows open with `Enter` / `Space`, and `Tab` reaches each row's delete button.
- `Esc` steps back one thing at a time: the Clear all question, then the open row, then the undo bar, and only then closes the window.
- `Ctrl+1` / `Ctrl+2` switch tabs; arrow keys move between tabs.
- Real headings and labels throughout. Win/loss badges read "Win" / "Loss", and focus returns to the restored row after Undo.

#### AI Recommended picks
- Each pick has a **Skip** button (it used to be the whole card). A failed skip shows inside that pick: "Couldn't skip Lux. The AI didn't answer. Try Skip again."
- Plain error messages for a missing or rejected key, quota limits and network problems. Old errors clear when new games arrive.

#### Look and type
- One font (Archivo), nothing smaller than 12px, AI reviews wrapped at a readable width, and numbers that line up in columns. Faint text is brighter (5:1 contrast).
- Removed the old gold glow and about 250 lines of unused styles.

#### Overlay bar
- **Next drill** no longer slides under the menu. On a narrow bar the "Waiting for a match" line shortens instead.

### New in v3.5: Box Score redesign, Champion Playbooks & AI Recommended picks

v3.5 restyles every window into one shared **Box Score** theme, turns Trends into a fit-to-page habit board with AI champion recommendations, and adds patch-aware champion playbooks.

#### Trends: at-a-glance habit board + AI Recommended picks
![Redesigned Battle Log Trends board with top 5 leak cards, numbers strip, How you die with timing split, Tough matchups ban radar, Champion pool, and full-width AI Recommended picks](docs/screenshots/battle-log-trends.jpg)

- **Top 5 leaks at a glance**: Amber means the leak happened again last game; teal means last game was clean. Switch between `20`, `50`, `100`, or `All` saved matches.
- **How you die + Tough matchups**: Shows both *how* and *when* (`0–10m` / `10–20m` / `20m+`) you die, paired with a **Tough matchups** ban radar right underneath and your **Champion pool** alongside it.
- **AI Recommended picks**: Studies your habits, leaks, strengths, and pool to give a **Good at** / **Watch out** read and 3 fresh picks outside your main rotation. Click any pick card to skip it for the current session and swap in a replacement.
- **Fit-to-page window**: Sizes itself to fit the full Trends board on 1080p+ monitors without scrolling.

#### Champion Playbooks, Learning mode & Post-Game goals
![Post-Game window in the Box Score theme showing Habit Drill met, Champion Playbook goal reached, habit-aware AI coaching, and auto-tagged deaths](docs/screenshots/post-game-window.png)

- **Patch-aware playbooks & scouting cards**: The first time you play or face a champion on a patch, Rift SensAI learns a playbook (spikes, combo, laning rules, and one measurable game goal) and scouting cards for the other 9 champions, cached locally on your PC.
- **Learning mode (`Auto` / `On` / `Off`)**: In `Auto`, coaching explains *why* a play works on champions you've played fewer than 3 times, and Post-Game checks whether you reached your playbook goal alongside your habit drill.

#### Box Score theme across Settings & AI Coaching
![Info & Settings window in the Box Score theme with Learning mode, bar presets, opacity slider, voice controls, and Find Your Main](docs/screenshots/settings-window.png)
![AI Coaching window in the Box Score theme showing Gemini and Claude setup without a scrollbar](docs/screenshots/ai-coaching-window.png)

### New in v3.3.1: mute that really mutes, and a full code review

v3.3.1 started with a YouTube comment saying the app couldn't be muted. Fixing that led to a full review of the code, and these are the fixes it turned up.

**Sound**
- **Mute silences everything.** The mute button (and `Ctrl+M`) now silences the voice, the alert beeps and the minimap chime, and the app remembers it after a restart. Before, mute only stopped the voice, so beeps kept playing. The control panel button and the tray menu now say **Sound** instead of Voice.

**Coaching fixes**
- **Wave and support hints show in every game.** Tips such as "crash your wave before roaming" used to appear only in the first game after you opened the app.
- **Mid ganks are detected.** When the enemy jungler kills your mid laner, you now get the "JG ganked mid" alert and the jungler tracker updates. Riot reports the role as `MIDDLE`, and the app was only looking for `MID`.
- **Swiftplay roles are guessed only from this game's draft.** Roles from an earlier champ select could be applied to the same champion in a later game, even on the enemy team.

**Stability**
- **No crash after your second game.** The app could show a JavaScript error when a game ended while the previous game's post-game window was still open.
- **Death tags stay put.** If you changed a death tag in the post-game window while the AI analysis was still loading, your change could be undone when it finished.
- **F12 is yours again.** A leftover developer shortcut made F12 open a debug window from any app while Rift SensAI was running. It's gone.
- Saving the dashboard size no longer writes to disk dozens of times while you drag its corner.

**AI**
- **Gemini is the default for new users**, and the AI Coaching window opens on it. If you already use Claude, nothing changes for you.
- **Claude coaching runs on Claude Haiku 5.5**, the current Haiku model, which costs much less per game than the model it replaces.

### New in v3.3: a new menu, Swiftplay timers and safer keys

v3.3 came out of playtesting and a code review from the community. Here is what changed, and why.

#### A menu built around what you actually use
![The in-game bar with the new right-side menu: a big TRENDS tile, Dashboard, Settings, AI and mute, plus quit, minimize and coffee on the edge](docs/screenshots/bar-ingame-menu.png)

**What:** The right side of the bar is redesigned. A large gold **TRENDS** tile opens your habit trends in one click. **Dashboard** and **Settings** sit beside it, with **AI** and **mute** below. Quit (✕) is at the top of a thin edge column, with minimize and the coffee link under it.

**Why:** Battle Log Trends has become the most useful part of the app, but it was hidden behind a small button. Its big tile now matches that. Rarely used buttons moved to the edge, and quit went to the top corner where people expect it.

#### The menu folds away during a game
![The same bar during a game with the menu folded away behind a small tab on the right edge, giving the coaching text more room](docs/screenshots/bar-ingame-menu-hidden.png)

**What:** A small tab on the right edge, mirroring the gold grip on the left, folds the whole menu away. By default the menu hides when a game starts and comes back on the victory or defeat screen, even if you opened and closed it mid-game. You can turn this off in Settings.

**Why:** During a game you need the timers and coaching text, not buttons. Hiding the menu gives the text more room and keeps the bar small over your game.

#### Swiftplay gets its own objective timers
![Close-up of the bar at 12:00 in a Swiftplay test game: BARON NASHOR UP (12:00)](docs/screenshots/swiftplay-baron.png)

**What:** Swiftplay now uses Swiftplay's rules: Baron at **12:00** instead of 20:00, **no Void Grubs or Rift Herald**, Dragon Soul after **2** drakes, and Elder Dragon at **15:00**. Alerts, voice lines, the bar countdown and the AI coach all follow them. The app recognizes Swiftplay from the game data or from the League client's queue (queue 480), so ranked and normal games keep the normal timers.

**Why:** A tester reported that in Swiftplay, Baron was already up but the AI said it was "coming soon". The app had been using normal Summoner's Rift timings for every mode.

#### Settings on one page, with opacity built in
![Settings window on one page: climb modes, bar presets, an opacity slider, click-through, auto-hide menu, bar part toggles and voice settings](docs/screenshots/settings-window.png)

**What:** Bar opacity is now a slider in Settings with a live preview, next to the new **Auto-hide menu in game** switch. The window sizes itself to fit, with no scrollbar, and its background is solid. The Ctrl+Shift+H hide hotkey was removed.

**Why:** With the new menu there was no room for separate opacity and volume buttons, and Settings is where people look for them. The hotkey went because League blocks global hotkeys while the game has focus, so it rarely worked. The gold grip does the same job reliably.

#### AI Coaching window fits on screen
![AI Coaching window showing the free features, the features that need an AI key, and step-by-step key setup without a scrollbar](docs/screenshots/ai-coaching-window.png)

**What:** The AI Coaching window now sizes itself to fit both the Claude and Gemini pages, so there's no scrollbar, and it's solid instead of see-through.

**Why:** The setup steps were cut off and the text was hard to read over the game.

#### Your API keys are encrypted, and other security fixes
![Before and after: in v3.2 the AI key sat in config.json as plain text; in v3.3 it is stored as an encrypted enc: value that only your Windows account can decrypt](docs/screenshots/api-key-encryption.png)

**What:**
- Claude, Gemini and Riot keys are now **encrypted on your PC** with Windows account protection (Electron `safeStorage` / DPAPI). Existing keys are converted automatically the first time you open v3.3, so nobody has to re-enter them. The image above uses a fake demo key.
- The Gemini key is now sent in a request **header** (`x-goog-api-key`) instead of the URL.
- More of the text shown in app windows is escaped, and app windows can no longer open or navigate to other pages.

**Why:** A developer who looked at the repo pointed out that an API key in a URL is bad practice and suggested a security audit. URLs can end up in logs and error reports, and a plain-text key in a config file can be copied by anything that reads your files. We ran the audit and fixed what it found. The few low-risk items left are by design: for example, the app has to accept the League client's self-signed certificate on 127.0.0.1. No user data was exposed: keys only ever went over HTTPS from your PC directly to Anthropic, Google or Riot.

#### Grip and buttons work while League has focus
**What:** The gold grip and the menu buttons are clickable during a game without alt-tabbing to the app first.

**Why:** Windows stops telling a click-through window where the mouse is once the game has focus, so the bar never knew you were hovering a button. The app now tracks the cursor itself.

#### Bar presets still work the same way
Choose how much the bar shows with the **Full**, **Minimal** and **Voice-only** presets, or turn each part on or off yourself, in Settings. Click the gold grip to collapse the bar to a small tab.

![Minimal preset: jungler and CS only, plus the menu](docs/screenshots/bar-minimal.png)
![Voice-only preset: just the menu, the voice does the talking](docs/screenshots/bar-voice-only.png)
![Collapsed bar: a small gold tab, click to expand](docs/screenshots/bar-collapsed.png)

#### Match Scout and the Riot API
Match Scout (F10), which showed each player's recent champion record, is still paused. It needs a Riot **Production** API key, and the earlier setup where each user pasted a 24-hour development key isn't allowed for a public app. We've [applied to Riot for a Production key](docs/riot-production-application.md) (status: pending review). If it's approved, the key will live only on a small server we run, never inside the app, and Match Scout will come back.

### Dashboard: everything in one resizable window
Jungler status with time since last seen, CS and gold deltas, objective countdowns, drake count, enemy AD/AP damage split, enemy Teleport count, and a scrolling alert feed that doesn't vanish like quick toasts do. Drag it anywhere, including a second monitor.

![Dashboard window showing jungler status, CS and gold, an objective countdown and the alert feed](docs/screenshots/dashboard.png)

### Champ Select: AI pick suggestions
Three AI champion recommendations based on your role, the enemy picks, your allies and the bans. Click a card to swap it for a different pick, and your rejected picks stay out for the rest of champ select.

![Champ Select window with bans, both teams and three AI pick recommendations](docs/screenshots/champ-select.png)

### Battle Log Trends: cross-game habit memory
Tracks your active 1-habit drill, top recurring leaks, early deaths, unspent gold on death, CS/min drop-off, session fatigue & time-of-day win rates, color-coded death causes, and champion pool performance across your last 20 matches.

![Battle Log Trends dashboard showing active drill, top recurring leaks, session fatigue, color-coded death causes, and champion pool stats](docs/screenshots/battle-log-trends.jpg)

### Habit-Aware Post-Game Analysis & Auto-Tagged Deaths
Every match saves an expanded breakdown with habit-aware AI coaching, early-to-late CS split, average unspent gold on death, and auto-tagged death chips (`Gank`, `Greedy`, `Bad Fight`, `Caught`, `Outplayed`).

![Expanded Battle Log match row showing habit-aware AI analysis, CS split, average gold on death, and auto-tagged death chips](docs/screenshots/battle-log-match.png)

---

## Features

**Live in-game**
- **Objective timers**: Dragon, Baron, Void Grubs, Rift Herald and Scuttle Crab, plus the remaining time on Baron and Elder buffs. Swiftplay uses its own timers.
- **Jungler tracking**: where the enemy jungler was last seen, how long ago, and their KDA.
- **CS, gold and wave trend**: lead or deficit against your lane opponent, with unspent-gold reminders before objectives.
- **Enemy item and power-spike alerts**: Zhonya's, Guardian Angel, QSS and other key purchases, plus any completed major item.
- **Fed-threat and shutdown tracking**: flags fed enemy carries and your own bounty streak.
- **Enemy damage split and Teleport count**: AD versus AP, and how many Teleports the enemy team has.
- **Risk score & spacing**: a heuristic SAFE / CAREFUL / DANGER score (enemies alive, your HP, respawns, objective windows, jungle danger) with reasons, plus Data Dragon range-based spacing warnings when an enemy position is actually reported. Jungle location is shown only as a labelled estimate. No enemy cooldowns are tracked — see [docs/risk-distance-jungle.md](docs/risk-distance-jungle.md).
- **Click-through bar with presets**: clicks pass through the bar to the game; drag or click the gold grip to move or collapse it. Pick Full, Minimal or Voice-only, choose what the bar shows, and set opacity, voice, speed and volume from the SETTINGS button.
- **Foldaway menu (v3.3)**: a TRENDS tile, Dashboard and Settings on the right; it hides during a game and comes back afterwards.
- **Swiftplay timers (v3.3)**: Baron at 12:00, no Grubs or Herald, Soul after 2 drakes, and Elder at 15:00.
- **Fast updates**: the game is polled every 500 ms, and alerts and voice callouts appear straight away.

**Before and after the game**
- **Champ select picks, auto comfort pool & personal bans**: AI recommendations account for bans, allies, enemies, and your auto-detected comfort pool (learned from role history and League Client mastery), plus a personal **Ban Idea** pill based on your worst enemy matchups.
- **Matchup brief**: once per game, the AI researches your matchup and itemization with live web search, then uses that research in its in-game tips.
- **Auto-graded Habit Drill & Post-game death recap**: automatically picks your #1 recurring leak as your match drill, grades it **PASS / FAIL** post-game, and lists every death (timestamp, killer, unspent gold, objective proximity) with 1-click self-tags.
- **Battle Log & cross-game Trends**: tracks recurring leaks across your last 20 matches (early `<4:00` deaths, unspent gold on death, `0–15m` vs. `15m+` CS/min drop-off, session fatigue `Games 1–3 vs 4+`, daytime vs. late-night WR, death cause bars, and champion pool WR) and feeds your habit profile back into AI coaching.
- **Session & stat-based tilt guardrail**: tracks your active session and 3-game block between matches, warning on loss streaks or when your deaths/min spike or CS/min drops sharply vs. your personal baseline.
- **Opt-in Control Panel modes (`Ctrl+Shift+C`)**: toggle a subtle **Minimap-Glance Chime** (every 14s during laning) or **Quiet Climb Mode** (deterministic timers + habit drill only, silencing live AI chatter & blind missing guesses).

**Accurate by design**
- **Item recipes** come from Riot's official Data Dragon feed, so the AI isn't guessing builds.
- **Champion kits** come from Data Dragon, with the in-app patch notes taking priority when they disagree.
- **Patch aware**: the game rules (objective timers, removed items, champion reworks) are kept in sync with the current patch, currently **26.23**.
- **ARAM and League Classic**: ARAM gets its own coaching, and tracking pauses on League Classic, where the rules differ.

**Your AI, your choice**
- Works with **Gemini** (the default) or **Claude** using your own API key. Coaching text is informational, so it describes the situation and leaves the decision to you, in line with Riot's developer policy.

---

## Getting started

1. Download `Rift.SensAI.<version>.exe` from the [latest release](https://github.com/dkyk0929/lol-coach-overlay/releases/latest). It's a single portable file, so there's nothing to install.
2. Run it and open the **AI Coaching** panel (✦ button) to add your Gemini or Claude API key. Gemini is the default, and the window walks you through getting a key.
3. Start League of Legends. The overlay picks up your match automatically.

> League's anti-cheat blocks hotkeys while the game has focus, so alt-tab to the app window before pressing **Ctrl+Shift+C**.

---

## Run from source

```bash
npm install
npm start
```

Build the Windows executable with:

```bash
npm run dist
```

---

## Notes

Rift SensAI isn't endorsed by Riot Games and doesn't reflect the views or opinions of Riot Games or anyone officially involved in producing or managing League of Legends. League of Legends and Riot Games are trademarks or registered trademarks of Riot Games, Inc.
