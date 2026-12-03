# DESIGN.md: Lakeside (Krish Rathore portfolio)

Read this before building or changing any page of the portfolio. It describes how Lakeside looks,
moves and reads, so every change stays consistent. The reference build is this repository's
`index.html`, `styles.css`, `scenes.js` and `script.js`.

## 1. Idea

One narrow strip of content over a living landscape: a lake under a big tree, drawn in dot-matrix
pixels (`scenes.js`). On wide screens it stays behind the whole page, seen whole at the top and
along both sides while you read, and it keeps one season for the whole visit: summer, autumn, winter or a
moonlit night, picked at random on load and never the same twice in a row. The season button (top
right) blends it into the next one. On phones it is the opening picture. The strip's colour and the
accent follow the season everywhere.

The ending has its own picture, drawn from scratch in the same dots: green and violet
northern lights moving over snowy mountains. It
builds up as you scroll into it, and its edge passes behind the big "Krish".

Dotted construction lines run the length of the page along the strip's edges, over the landscape,
and cross the whole screen at every section break, with a small cross where they meet.

Rules that carry the design:

1. **The landscape is the colour.** Everything else is quiet: one panel colour and one accent,
   both taken from the season.
2. **Formal type.** Instrument Sans for everything you read, JetBrains Mono for labels, numbers and
   the final wordmark. No pixel fonts.
3. **Geometry is information.** A line marks the strip's edge or a section break. Every break
   reaches both edges of the screen.

## 2. Colour

| Token | Value | Use |
|---|---|---|
| `panel` | set live | The strip. Summer `#0B1310`, autumn `#14100B`, winter `#0C1017`, night `#080A12`. |
| `accent` | set live | Summer `#A2D46C`, autumn `#E9A05A`, winter `#A9C7E6`, night `#E8C98A`. Section numbers, the Now label, key numbers, the index marker, the Email me button. |
| `raised` | panel + 3.5% white | Cards, the pull request list, chips. |
| `ink` / `ink-2` | `#EEECE6` / `#CAC8C1` | Headings and key text / body. |
| `muted` | `#9D9B94` | Labels and meta; the lowest colour allowed for text. |
| `faint` | `#64625C` | Leaders only, never text. |
| `line` / `line-2` / `line-scene` | ink at 14% / 26% / 30% | Borders / hover borders / the dotted lines over the landscape. |
| `gh0`..`gh4` | `#161B22` `#0E4429` `#006D32` `#26A641` `#39D353` | GitHub's own contribution greens. |
| `merged` / `add` / `del` | `#A371F7` / `#3FB950` / `#F85149` | Pull request state and line counts, as on GitHub. |

A dark veil (up to 34% black) lies over the landscape while you read, so the sides stay calm; it
lifts at the top and over the ending.

### Word colours

Words take colour by meaning, never for decoration. Each colour means one thing everywhere:

| Token | Value | Used for | Examples |
| --- | --- | --- | --- |
| `--w-proof` | green `#A2D46C` | Numbers that prove something | 50 GB, 25/100, GitHub stats |
| `--w-tech` | sky `#8FC1EC` | Languages and tools in a sentence | none right now |
| `--w-org` | lilac `#B8A6F2` | Open source projects contributed to | AMD GAIA, Elastic |
| `--w-idea` | amber `#E9A05A` | The point of the sentence | Quiet systems, loud tests; no size limit |

The rules:

1. If a word is none of these four, it stays the normal text colour.
2. One idea per paragraph. Only the How I work line has three, because they form one list.
3. Plain coloured text only: no highlighter, underline, glow or background.
4. Colour goes in the intro, the cards and the How I work copy. Titles, labels, tags, buttons and
   lists of tools (the Toolkit line, card stacks) stay neutral.
5. The season accent is for markers and controls, never words in a sentence: section numbers, the
   full stop on titles, "Now", list numbers, hover and focus.
6. Every colour passes 4.5:1 on every panel.

Project cards keep their own colour for the dot drawing and the pointer glow only. "Krish Rathore"
and the big "Krish" scramble in the accent and settle to white. A few dozen faint square motes in
the palette colours drift up the page.

## 3. Type

| Role | Font | Size / weight |
|---|---|---|
| Name | Instrument Sans | 40 to 58px / 600, tracking -0.045em |
| "Say hi." | Instrument Sans | 64 to 132px / 500, tracking -0.05em |
| Section title | Instrument Sans | 30px / 500, tracking -0.03em |
| Pitch, about | Instrument Sans | 18 to 20px / 400, `ink` |
| Body | Instrument Sans | 15px / 400, 1.65 leading |
| Labels | JetBrains Mono | 11px / 500, uppercase, +0.08em |
| Numbers | JetBrains Mono | 22 to 28px / 500 |
| Wordmark | JetBrains Mono | the page width / 2.62, letter margins measured from the font |

A section head is three lines: the numbered label (`01 / GitHub`, number in the accent) with a
dotted leader and a meta on the right, the title, and one line of description.

## 4. Space and layout

- The hero is the landscape alone, 64% of the screen tall, with where and when underneath
  (Bengaluru's coordinates and the time in IST).
- The strip is 656px wide, centred, 36px inside it (phones: full width, 20px inside, edge lines
  10px from the screen's sides). Its top fades in from the landscape over 150px, its bottom fades
  out over 200px into the ending.
- Sections have 72px above and below their content (56px on phones). Bands are 14px.
- Cards and panels have 8px corners; buttons, tags and the command bar are pills.
- Wide screens (1200px and up): the Index panel 44px left of the strip, with the current season
  under it; the rail of links 44px right of it. Both sit on the panel colour so they read over the
  landscape, and both step aside over the ending.

## 5. Components

- **Intro.** Label, name, Ctrl K and Say hi, the pitch (counts in the accent, filled from the
  data), the Now line, a joined row of icon links ending in Resume (PDF).
- **01 / GitHub: On GitHub.** Three numbers (last year, last 30 days, current streak), then the
  calendar in GitHub's layout and greens, with tooltips and arrow-key reading.
- **02 / Work: Selected work.** Four cards: a dot drawing of the idea (tinted by the accent; hover
  shows the real screen), stack label and status, title, two lines, the number that shows it
  works, logos and links. The arrow opens the details (facts, and a "Not yet" line where one is
  true). More projects below.
- **03 / Open source: Contributions.** Organisation avatars, Shipped to, Merged/Open tabs, rows of
  pull requests (title, repo, +/- lines, date, state), five then Show all.
- **04 / Toolkit: Tools I have used.** Three rows of logo chips drifting slowly; See all opens the
  grouped list the rows are built from.
- **05 / Approach: How I work.** The about line, Lately / Currently building / Toolkit, and three
  numbered rules.
- **06 / Contact (the ending).** The original Signal ending over the aurora: "Say hi."
  resolving from its edges, the line about what to email, Email me inside Star Border, the copy
  button with Status Mark, the links, the big "Krish" rising letter by letter, and the last line
  (name and year; Pause animation, Back to top).
- **Command bar.** A pill at the bottom centre that types a few things it can do; `/` or Ctrl K
  opens the menu (go to a section, copy the email, open the resume, pause, links).

## 6. Motion

| What | Trigger | Notes |
|---|---|---|
| Landscape | Always, 30 fps cap | Leaves rustle, water glitters, a fish jumps, birds cross by day; leaves fall in autumn, snow in winter and at night; stars twinkle, windows glow across the lake at night. |
| Life | Always, with its season | One small thing each: a duck (summer), geese far off (autumn), a red cardinal on the pier (winter), a shooting star now and then (night). Keep it this quiet. |
| Season | Season button | The landscape blends into the next season over 1.8 s; panel and accent follow in four steps. Clicks during a change wait their turn. |
| Veil | Scroll | Wide screens: dims the landscape while reading, lifts at the top. |
| Aurora | Scroll into the ending | Stars and mountains, then three curtains of light one after the other; they keep moving. Eased towards the scroll position. |
| Toolkit rows | Always | Linear drift, paused on hover. |
| Index marker | Scroll | An accent line grows from the active label to the strip. |
| "Say hi." | Comes into view | Resolves edges first, then a light runs once round Email me. |
| Wordmark | Scroll | Letters rise one after another as it comes into view. |
| Card hover | Pointer | Dot drawing cross-fades to the screenshot. |

Each picture runs only while it is on screen; the landscape rests once the aurora starts to
cover it. Reduced motion or Pause animation stops everything: the landscape draws one still frame
for the season, "Say hi." and "Krish" are already in place, the rows wrap into a grid.

## 7. Accessibility

- All text meets 4.5:1 on every stage's panel and card colour, accents included.
- The landscape canvas has `role="img"` and a written description; animated hints are hidden from
  screen readers; the full toolkit is in the See all dialog.
- The calendar is one tab stop with arrow keys; tabs follow the ARIA pattern; dialogs are native
  `<dialog>` and return focus on close. Tap targets are at least 24px, 40px for card links on touch.

## 8. Prompt guide for an AI agent

"Build [page] for Krish Rathore's portfolio using DESIGN.md (Lakeside). A 656px strip over the
full-screen dot-matrix landscape from scenes.js; panel and accent from the scroll stage; dotted
edge lines the whole page; bands whose dotted edges cross the screen. Instrument Sans for text,
JetBrains Mono for uppercase labels and numbers, section heads as numbered label, title and one
line. Plain HTML, CSS and JavaScript, nothing that moves under reduced motion."
