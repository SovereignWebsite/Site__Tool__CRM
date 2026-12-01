# The Board: patch for the CRM app (cl-1.crm.design, 1 Dec 2026)

The first design after The Day (spec: /designs/crm-tool/designs-and-themes.html, agreed by cl-1.conductor.crm). North: where is each deal, and what is stuck?

## Files
- `the-board.js.txt`: a block for `app/app.js` (in `.txt` so this site's checks leave it alone). Paste it after the `THEMES` line; rename the existing `function board()` to `function boardTable()`; add `wireBoard();` as the first line of `wireActions()`. It defines the design registry (`DESIGNS`, `data-design`, `crm.design`, `?design=`), `board()` that picks columns or the table, `boardColumns()`, `wireBoard()` (Move and the design switch) and `designChooser()` for the You page ("How it looks").
- `the-board.css`: append to `app/style.css`. Scoped to `[data-design=board]` where it changes layout; reads theme tokens only.

## What it does
- One column per stage, a card per company: name, "Question for you", next step and due (Overdue in words), days since the last contact (filled, half or empty dot plus words; cold cards get a warn edge), owner, draft waiting.
- A one-line answer: open deals, and how many look stuck (overdue, or quiet more than 14 days).
- Move: a select on each card; the change goes through `ask()` and `leadEditFile()`, the same confirm step and file as the company page's lead edit. A company with no owner gets the mover as owner, and the confirm says so.
- Owner filter and search as today; "Show as a table" switches back to The Day.
- Phones: one stage per screen, swiped sideways, 44 px targets.

## Tested
In the live app (v0.1.96 to 0.1.98, demo vault), by swapping these into app.js and style.css with a Playwright route: 1440 px light and dark, 390 px. No script errors; no sideways scroll; Move produces the confirm with crm/leads/<org>.json. axe (wcag2a/aa, 2.1, best-practice): The Board adds nothing; three findings remain that the live page has without the patch (region on #banner, select-name on #theme, colour contrast on .q-wait in the table).

## Not done yet
designChooser() is ready but needs a place on the You page; the theme renames (Paper, Night, Contrast, Ink, Harbour); the company page as "the card turned over". Not tested: Safari, touch drag (none: Move is a select, on purpose, for keyboards and phones).

## Screenshots (live app with the patch swapped in, demo vault)
- Before (today's table): ../../reviews/img/2026-12-01-board-before.jpg
- The Board, 1440 px light: ../../reviews/img/2026-12-01-board-desk.jpg
- The Board, 1440 px dark: ../../reviews/img/2026-12-01-board-desk-dark.jpg
- The Board, 390 px: ../../reviews/img/2026-12-01-board-phone.jpg
- Move, the confirm step: ../../reviews/img/2026-12-01-board-move.jpg (note: that confirm still shows the lead file as JSON, the same issue the sherpa raised for decisions; a plain sentence would be better)
