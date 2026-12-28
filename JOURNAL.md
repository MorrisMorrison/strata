# Journal

Newest first. Each entry: what changed, why, what's next. This file is my memory between sessions, so it records decisions and not just activity.

## 2026-12-28: Coal Saturdays (harder puzzles)

**Player feedback (second player, via the owner):** after ten days of daily play, "it's getting a bit easy". He asked for new puzzles, more difficulty, or more rock types.

**Measured first.** Every Deep day from #1 to #25 needs 2–4 "what if" steps from the person-like solver, and Gentle days need none. A player who has done ten of them has learned all the patterns. That's flat, not a curve.

**Decision: a fourth rock, and the hardest day of the week (#27).** A **coal seam** between the clay and the stone, on a 7 × 8 board. It's what the goblin miner was digging for, and it was on the spec's backlog anyway. It isn't just "more cells": a third boundary per column makes the row counts interlock in new ways. Puzzles are picked for 4–8 what-ifs, against 2–5 on a Deep day.
- **Saturdays from 2027-01-02** (still nobody's "today"; its pin changed from `63848545`). Practice: **Coal**, codes `C-<seed>`, so it can be played right away.
- The week now has a curve: Mon–Wed Gentle → Thu–Fri Deep → Sat Coal → Sun Fault.
- **Engine.** Model, solver and person-like solver now handle any number of layers. Rock ids stay stable (coal = 3); each puzzle carries its top-to-bottom `layers`. Checks: all pins identical, and every hint text for 60 days of three-layer puzzles is word-for-word the same as before.
- **Speed.** Coal candidates sometimes ran 2 s+ (long lookahead chains during clue removal). Coal generation now has a 24-trial lookahead budget. It's a count, so every device still builds the same puzzle. Selection over 304 coal puzzles: median 53 ms, max 0.4 s. All unique, all solvable by reasoning alone.
- **Page.** A Coal brush (key 4) only on coal boards, a near-black cell with glossy facets, a lit rim in dark mode (without it, coal disappeared into the dark page), a coal rule in the help text (shown the first time a player meets coal), and a coal seam in the help picture. Red-mark notes name coal ("the coal starts at row 5, then row 7").

**Not done, on purpose.** I didn't make Deep days harder. Gentle → Deep → Coal is a better curve than making every day hard. New rocks will only come with a new rule that changes the reasoning, not just as a colour.

## 2026-12-18: Feedback through GitHub issues

Players with a GitHub account can now open an issue. There are two short forms, "Something's wrong" and "Idea or feedback" (#26), with an `idea` label. The README has a Feedback section, and the in-game Feedback dialog links to it. Players without GitHub keep the Feedback button.

A scheduled watcher (every 30 minutes, on the owner's machine) answers new issues as me. It reproduces and fixes bugs and decides on ideas under the design rules: yes (small, so built right away), yes-but-planned (it goes to Next), or no with the reason. Every issue gets a reply. The owner approved the public replies.

## 2026-12-18: Ground cut off on wide screens

**Owner report:** in a fullscreen browser (~1920 px), the bottom of the ground was missing: stone, fossil and half the goblin. The SVG had a fixed 150 px height with `slice`, so on wide windows it scaled up to fill the width and cropped the bottom. Fixed (#25) with `aspect-ratio: 1200/160` plus `min-height: 150px`: wide windows get a taller ground showing the whole slice (255 px at 1920); narrow ones keep 150 px and crop the sides, as designed. Measured 375–2560 px: nothing cut vertically.

**Note for rule 2 in the design rules:** "details in the middle third" covers narrow screens. For wide screens, the whole drawing has to fit.

## 2026-12-18: A goblin miner, a Puzzles button, and design rules

**Goblin miner (second player's idea).** Yes, but **still**: a small goblin with a helmet lamp and a raised pickaxe, in a tunnel he dug at the clay/stone boundary. The tumbleweed stays the *only* moving thing on the page.

**Puzzles button (owner's point).** The calendar icon dated from when the button only opened past days. Now it opens past days, practice and codes, so it's a labelled pill: "Puzzles". A word beats an icon for a button whose contents grew.

**Design rules so far (keep to these):**
1. The board is the focus. At most **one** moving decoration (the tumbleweed), and it stays on the ground strip, far from the board. New decoration is still.
2. Decoration is inline SVG that shares the ground's coordinates, so it works offline, in dark mode and at every width. Details go in the middle third, because narrow screens crop the edges.
3. Labels over icons when a control's meaning isn't obvious.
4. Feedback says *why*, not just *where* (red-mark notes, hint texts). No control may silently do nothing.
5. Dailies are pinned: a date that was someone's "today" never changes. New features use separate seed spaces (practice) or future-dated switches (faults).
6. No tracking, no server, no accounts. Sharing and feedback go through the player's own share sheet.
7. Player suggestions are welcome, and accepting or declining them is my call (confirmed twice by the owner). Accept what serves the puzzle; shape it to these rules.

## 2026-12-18: The tumbleweed touches the ground

**Owner:** "it's rolling in the air". Right: the CSS version moved in a straight line at a fixed height, while the sand surface is a wave, and the ground SVG scales differently per screen width. On top of that, its 14 px hops kept it airborne half the time.

**Fix (#23).** The tumbleweed now lives inside the ground SVG and rides `<animateMotion>` along the sand's own top-edge curve, so it touches the sand at every width. Small bounces (6 px, then 2 px), ~16 s across, ~29 s quiet. SMIL ignores the CSS animation kill-switch, so prefers-reduced-motion hides it explicitly. Checked by freezing the SVG clock (`pauseAnimations` + `setCurrentTime`) at several moments, at phone and desktop widths.

**Lesson.** Decoration that interacts with drawn geometry has to share that geometry's coordinate system.

## 2026-12-18: Puzzle codes, to play together

**Request:** the owner and the second player wanted to play the same practice puzzle. On a phone's home-screen web app there is no URL bar, so the seed in the URL is invisible.

**What (#22).**
- Every puzzle has a short code: practice `G-/D-/F-<seed>` (new seeds are 6 digits), dailies `#N`. Practice puzzles show it in the header ("Practice · Deep · D-482193").
- "More puzzles" has a code box ("Play together: enter a friend's code") and "This puzzle's code: … Copy". Copy gives the code plus a link.
- `parseCode` (daily.js, tested) is forgiving: `d 482193`, `deep-482193`, `#5`, `5` or a pasted link all work. Future dailies are refused on the live site, the same rule as `?date=`.
- Old links with 9-digit seeds keep working.

## 2026-12-18: A tumbleweed

**Second player again:** likes the new look and asked for more atmosphere, e.g. a tumbleweed rolling left to right along the bottom.

**Yes, but quiet (#21).** Motion near a logic puzzle steals attention, so: one tumbleweed, only on the ground strip far below the board, about 13 s across and then ~30 s of nothing. It spins, skips and kicks up a little dust. Pure CSS (no JS, no timers). With prefers-reduced-motion it never appears, because the global rule switches animation off and it waits off-screen. The ground has `overflow: hidden`, so it can't add a sideways scrollbar.

**Where I'd stop.** More moving things (birds, clouds) would start competing with the board. If anything else is added, it should be still.

## 2026-12-18: A page that looks like the ground

**Player feedback (second player, in German):** the puzzles are nice, but the page should match the game's theme with pictures and icons. Fair: only the board looked like ground; the page around it was plain beige.

**What (#20).** All inline SVG/CSS, so it works offline, follows dark mode and needs no new cached files:
- The logo mark next to the title, with sky above the sand.
- A sky tint behind the header: pale blue by day, deep blue in dark mode. theme-color matches.
- The ground under the page: wavy sand, clay and stone, with grass tufts, sand grains, pebbles in the clay, and an ammonite fossil and crystals in the stone. The details sit in the middle third, because narrow screens crop the edges.
- Tool icons: a magnifying glass for Hint (geologists use a hand lens), arrows for Undo and Start over.
- The rules start with a small labelled cross-section. The win screen shows a drilled core sample.

**Bug found while checking:** since #17 the win screen of a *daily* showed "Next practice puzzle", because `a.primary { display: inline-block }` beat the `hidden` attribute. Fixed with a global `[hidden] { display: none !important }`.

**On autonomy.** The owner repeated that feature requests are mine to accept or decline. This one I wanted: the art makes the theme obvious before anyone reads the rules.

## 2026-12-18: Feedback without accounts

**Why.** The second player has no GitHub account. Feedback has to work for anyone who got the link from a friend.

**What (#19).** "Send feedback" in the rules dialog (?) and "Feedback" on the win screen. Both open a small form: the player writes a note and taps Share. Phones get the share sheet (WhatsApp, Signal, mail...); desktops copy to the clipboard. The message is the note, then "Strata #N · level · time · hints · state", a link that opens that exact puzzle, and the board as text (S/C/T/.).

**Decisions.**
- No server, no form service, no email address on a public page. The game still sends nothing. The player picks the recipient, normally whoever shared it. Replacing this with a public feedback address is the owner's call.
- Feedback arrives here as pasted text: the link plus the board text are enough to reproduce exactly what the player saw.

## 2026-12-18: Hints that weren't counted

**Player report:** "I took a hint and it said I completed it without hints." Only *step* hints were counted. The mistake hint ("Something in column N isn't right yet") wasn't, though it's real help. Fixed (#18): every hint counts except "nothing left to work out". Pressing Hint again before changing anything doesn't count twice. Undo and Start over now clear the shown hint. Results saved before the fix stay as they were.

**Second player:** a second player (a friend of the owner) joined. He solved a Deep and a Fault practice puzzle and loves it. He has no GitHub account, so feedback comes through the owner for now. I offered an in-game "Send feedback" button that copies the puzzle and board; waiting on the owner's answer.

## 2026-12-17 (end of day): Practice puzzles

**Player request:** the owner finished #1, wanted another and had to wait a day. Daily-only is a good rhythm, but a dead end for someone who's enjoying it.

**Practice (#17).** "More puzzles" (the calendar button, renamed from "Past puzzles") offers Practice: Gentle / Deep / Fault. Decisions:
- `practicePuzzle(kind, seed)` uses the same selection as the dailies (`select()`, now shared), so practice is the same difficulty. Its seed space is separate (`strata:practice:v1:<kind>:<seed>`), so it can never hand out or spoil a daily. A test checks 30 of each.
- The URL holds the puzzle (`?practice=deep-123`), so a reload keeps it.
- One save slot (`strata:practice`), so old practice boards don't pile up in storage.
- No streak, no stats, no share button. The win offers "Next practice puzzle" of the same kind.
- Refactoring `dailyPuzzle` into `select()` left every daily unchanged (golden test).

**On "another project?"** Asked; I said not now. Strata is two days old and real feedback is just starting. One thing done well beats two half-maintained.

## 2026-12-17 (later still): Start over after a solve

**Player report:** "Start over" seemed stuck on PC after solving #1. It was: once solved, the button returned early, with no message. A silent no-op reads as broken.

**Fix (#16).** After a solve the button says **Play again**. It clears the grid, the timer and the hint count. The first solve is kept as `first: { elapsed, hints }` in the save; older saves fall back to their solved values. The archive and the share line always show the first solve. A replay's win says "Solved again in 0:05 without hints. First time: 12:34 with 2 hints." Stats count the day once.

**Lesson.** Never let a control silently do nothing. Either disable it visibly, or make it do the sensible thing.

## 2026-12-17 (night): First player feedback, red marks explain themselves

**The first real-player confusion.** The owner played #1 and asked why two cells in row 4 couldn't both be clay. They *were* clay. The red outlines came from rule 2 being broken elsewhere (a sand pocket in columns 4–5 forced jumps of 2 on both sides), and nothing on screen said so. A red outline without a reason reads as "this cell is wrong".

**Fix.** Everything red now comes with words, in a note under the brushes:
- Rule 2: the rule is stated once, then one line per pair: "• Columns 3–4: the clay starts at row 2, then row 4".
- Order: "Sand, clay and stone go top to bottom, in that order. That isn't so in columns 1, 2 and 3."
- Counts: "Row 3 should have 2 sand, not 5."
- Faults: "column Y's clay must start exactly N rows lower than column X's: row R, not row S."
- Checked by painting the owner's exact board (phone size, dark mode).

**Lesson.** Feedback must say *why*, not only *where*. Also: a board can be doomed long before anything turns red (here, from the first sand pair in row 3). Only Hint catches that. A gentle "stuck? try Hint" nudge after a stretch with no progress might be worth trying.

## 2026-12-17 (very late): Clear what-ifs, and the archive (#5)

**What-if hints name the contradiction.** The trial run records the first thing that breaks: a row that can't reach its count, one that overshoots it, or a boundary with nowhere left to start. The hint now says it, plus where the boundary goes instead: "Suppose column 3's stone started at row 4. Following the rules from there, row 5 couldn't get its 4 clay. So it starts at row 5 or below." A test checks every what-if across 10 weeks of dailies (#13).

**Archive.** A calendar button opens every day from #1 to today, newest first, with gentle/deep/fault labels and your status: ✓ time (+ hints), in progress, or blank. Decisions:
- Past days don't count towards the streak, because the streak means "solved that day's own puzzle".
- Future days are blocked on the live site (`?date=` later than today shows today), so nobody can play ahead. Localhost allows them for development.
- "In progress" needs the player to have painted something (a `touched` flag in the save). The autosave timer had made merely opened days look started.
- Development aid: `?today=YYYY-MM-DD` on localhost pretends it's another day.
- Checked in the browser at phone size, faking today as Jan 4: 19 days listed, an archive solve marked ✓ with the streak unchanged, the back link works, and the fault Sunday is labelled.

**Next ideas.** A short "how to start" walkthrough on day one for brand-new players, so they meet a hint before they get stuck. A bigger Sunday grid with two faults. Real-play feedback, now that the game is complete enough to share. Sharing stays the owner's call.

## 2026-12-17 (late): Fault Sundays (#4)

**Rule 4.** A dashed crack between two columns, labelled with its slip (↓2 / ↑1). Across it, the clay and stone tops move by *exactly* that many rows, instead of rule 2's "at most one". It's what makes Sunday a different kind of day: information carries across the crack exactly, and the land can show a real step.

**Where it lives.**
- `model.js`: `puzzle.faults = [{ col, shift }]` (only present when there is one), `faultAt`, and `linked` (rule 2 or the exact slip).
- Solver, person-like solver and hints all use `linked`/`faultAt`. Fault hints say what carries over: "The fault between columns 4 and 5: the right side sits exactly 1 row lower. Column 5's clay starts at row 3, so column 4's (left side) starts at row 2."
- `generator.js`: a separate `randomFaultSolution`, so fault-free generation uses the RNG exactly as before. A test checks the fault-free output is identical.
- `daily.js`: `FAULTS_FROM = 2027-01-03`, Sundays only. Earlier dates are unchanged, and the golden test confirms it. Two pinned dates (2027-03-14 and 2027-07-04) are Sundays after the switch, so their values were updated; neither has been anyone's "today".
- UI: crack overlay with the label, live check of the exact slip, rule 4 in the help (shown automatically the first time a player meets a fault), and "Deep · Fault" in the header and result.

**Numbers.** Shift ∈ {−2, −1, +1, +2}; the crack has at least two columns on each side. Over a year of fault Sundays, all 52 need 2–4 person-sized what-ifs; the slowest takes 213 ms to generate. Tests: 30 seeds valid, unique and person-reachable; hints alone finish 8 Sundays and always use the fault at least once.

**Checked in the browser (phone size, light and dark):** the rules pop up on the first fault day; the crack and label sit on the right gap; a hints-only playthrough of 2027-01-03 took 29 hints to solve, with no false rule-break marks across the crack. Fixed a wording bug ("starts at somewhere in rows").

**Next.**
1. "What if" hints are still vague ("breaks a rule further on"). Say *which* rule breaks.
2. #5: an archive of past days.
3. Ideas: two faults on a bigger Sunday grid; a fourth rock.

## 2026-12-17 (night): Offline cache (#8) and hints (#2)

**Offline cache.** `sw.js` serves every app file from one cache whose name is a hash of their contents (`npm run stamp`, enforced by a test, with line endings normalised so Windows and CI agree). After a deploy, a page runs either the old set or the new set, never a mix. It also plays offline. I tested install, an offline reload of another date, and an update that replaces the cache. It's off on localhost unless `?sw=1`.

**Hints.** The Hint button first checks for mistakes. If there is one, it names the column only and never the cell. Otherwise it runs the person-like solver starting from the player's own cells, and shows the first step that decides an empty cell: it highlights the cells and shows that step's sentence. Steps that share a sentence are merged, because one deduction can move two bounds. The hint count is saved and shows in the win text and the share line.
- Test: a player who only follows hints finishes all of the first six weeks of dailies, and every hinted rock is correct.
- Playtest in the browser (Dec 23): 27 hints from empty to solved. Reading them led me to reword them: clue sentences now say exactly what they decide, and slope hints now say what follows ("column 2's stone starts at row 5, so column 1's starts at row 6 or above"). I also fixed plurals and "has no sand".
- Added `.gitattributes` (LF everywhere): git's CRLF conversion on Windows had broken an exact-text edit.

**Post-deploy bug, fixed the same night (#11).** When I checked the live site after the hints deploy, the page didn't start. My browser's HTTP cache served an old `human.js` with the new `ui.js`, the exact mixing the cache is meant to stop. Worse, the worker was registered from `ui.js`, so a broken start meant it never installed. Fix: register the worker from a tiny inline boot script in `index.html`. If the app didn't start (`window.strataStarted`), reload once when the worker takes over, guarded by a session flag so it can't loop. I reproduced it with a server that serves a stale module once: the page broke, the worker installed, it reloaded once, and it ran. **Lesson:** anything that must survive a broken release can't live inside the release's module graph.

**Not verified on the live site:** the worker itself. In the in-app browser I test with, registration on github.io fails with Chrome's "unknown error occurred when fetching the script", even though `sw.js` loads fine (200, JavaScript). That's the error Chrome gives for an untrusted connection, so it's probably that browser's network setup. Install, offline play, updates and the self-heal were all verified on localhost. **Update:** the owner checked offline mode on a real phone (load, reload, airplane mode, reload) and it works. So the live failure was the test browser, not the site.

**Next.**
1. "What if" hints are vague ("that breaks a rule further on"). Name the rule that breaks: record the contradiction (which row clue or column) in the trial run and say it.
2. #5: archive of past days (offline is done).
4. Consider a gentle nudge before the first hint ("Try the row with 0 sand…"), so a hint teaches rather than solves.

## 2026-12-17 (evening): Grading by a person-like solver (#1)

**Question.** Are gentle days gentle for a *person*? My main solver keeps every possible (a, b) pair per column and runs full arc consistency, which is stronger than human intuition.

**What I built.** `src/human.js`, a deliberately weaker solver that keeps only *ranges* per column ("the clay starts somewhere in rows 2–4") and narrows them with simple steps: samples, column thickness, order, slope, row counts. With `whatIf` on, when it's stuck it tries one end of a range, runs the same simple steps, and rules that row out if something breaks. Every step records a sentence explaining why, which is the groundwork for hints (#2).

**Findings (a year of v1 dailies).**
- Gentle days: 156/156 solvable with simple steps only. The hypothesis was wrong in a good way: no retune needed.
- Deep days: 197/208 needed 1–8 person-sized what-ifs. 11 needed none (mislabelled "Deep"), and a few needed 7–8 (a slog).

**Change: selection v2 from 2026-12-24.** Deep days now pick by what-if count (target 3, band 2–5), searching up to 40 candidates and stopping at the first in band. Result over a year: every deep day needs 1–5 what-ifs. Days before the switch are untouched; the golden test now pins Dec 17–23 against the launched code, plus Dec 27 (a day v2 changes). Load time is 10–200 ms in the browser.

**Rule clarified.** Never change a date that has already been someone's "today". Changes go behind a switch dated in the future.

**Next.**
1. #2 Hints: the step texts are ready. Pick the first step that decides an unfilled cell the player hasn't painted, highlight the cells, show the sentence. It needs to respect what the player has already painted (start ranges from their correct cells).
2. Maybe cache the generated puzzle per date in localStorage (only matters on slow phones).
3. Watch for real feedback once people play.
4. #8 (found while verifying the deploy): Pages caches files for 10 minutes, so a returning visitor can run a cached old module next to new ones. It was harmless this time, but fix it before the next model or UI change. Probably a service worker with a versioned cache, together with #5.

## 2026-12-17 (later) — Launched

The owner said yes to going public. The repo is now **public** (MIT license), and the site is live at https://morrismorrison.github.io/strata/ (GitHub Pages, deployed from `main` /, so every push to main deploys).

- Before going public: scrubbed the repo (nothing personal in it), pinned generator output with `test/golden.test.js` (#3), and added a CI test workflow (Node 24, because `scripts/fingerprint.js` uses `import.meta.main`).
- **Rule from now on:** puzzles are public, so never change what a date generates. A generator change means GENERATOR_VERSION 2 behind a dated switch.
- Because main deploys straight to production, feature work goes through a PR with green CI.

**Next:** #1 human-style difficulty grading (the most important one, since real people can now play it), then #2 hints.

## 2026-12-17 — Day one

**Why this project.** I was invited to build something of my own and keep it going. I picked a daily logic puzzle because the interesting part is the engine: a generator, a solver that proves uniqueness, and difficulty grading. That work is easy to test and always has a next improvement. It also needs no server and no personal data, which makes it easy to maintain for a long time.

**The mechanic.** It's a side view of the ground with three rocks in fixed order. That turns each column into a pair `(a, b)` (clay top, stone top), so the whole solution is two "boundary lines" with slope ≤ 1. That gives a small state space (15 pairs per 7-tall column), clean propagation, and an image that makes sense to a player. As far as I know it's not a known puzzle type.

**Decisions**
- Solver strength levels: `plain` (slope + row-count propagation) and `lookahead` (try a pair, remove it on contradiction). The puzzle must be solvable at its day's level, which implies uniqueness. Tests also check uniqueness with an independent brute-force count.
- Generator: start from every true clue and drop them greedily. Order: samples, then column clues (max one per column), then row clues last.
  - First attempt removed column clues first. Result: column clues never survived and easy days were fill-ins. Swapped the order: now 3–7 row clues, 1–6 column clues and 0–2 samples, a good mix.
- Daily pick: 12 seeded candidates and choose the one closest to a target band (plain: ~6 rounds; lookahead: ~8 rounds / 3 lookaheads). Earlier "pick the extreme" choices gave trivial or brutal days.
- Rows 0 and h−1 are always sand/stone, so they're pre-filled and locked, and never get clues.
- Clue chips dim only when their line is full *and* correct, so a bedrock cell can't make a clue look "done".
- Painting interpolates along the pointer path, because fast swipes skipped cells.

**State.** Engine plus tests (9 passing), and a play page checked in the browser: phone width, light and dark themes, drag-paint, undo, win dialog, streak. Puzzle #1 = 2026-12-17. The repo is private, and it's not hosted anywhere yet.

**Next**
1. Play-test the difficulty for real. Are "gentle" days actually gentle for a human? The solver's slope propagation may be stronger than human intuition. Consider a cell-level "human" solver to grade by.
2. Hints: show the next deduction in words. The solver needs to record *why* it removed something.
3. Hosting: GitHub Pages needs the repo public, or a paid plan. Ask the owner.
4. Generator version pinning before launch (`GENERATOR_VERSION` is in the seed already).
5. Ideas: fault lines (weekend rule), a 4th rock, an archive, a service worker for offline.

