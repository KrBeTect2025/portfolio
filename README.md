# Portfolio

A personal portfolio site called Lakeside: one narrow strip of content over a living landscape, a
lake under a big tree drawn in dot-matrix pixels. Every visit opens in a random season
(summer, autumn, winter or night), a button turns it to the next one, and the page's colours follow. Dotted
construction lines run the whole page. Plain HTML, CSS and JavaScript: no build step and no
dependencies (fonts load from Google Fonts, with system fallbacks).

## Files

- `index.html`: all the words and links on the page, the project details, the grouped toolkit
  list and the icon set (tech logos from [Simple Icons](https://simpleicons.org), CC0).
- `privacy.html`: the privacy policy for the site and for my personal Google sign-in app
  (the Google Drive mount). Google's consent screen links to it.
- `styles.css`: colours, type, the line geometry and layout. The tokens are at the top.
- `scenes.js`: the two pictures, drawn live on canvas: the landscape (behind the page on wide
  screens, the opening picture on phones) and the aurora behind the ending. All original
  code, no images.
- `script.js`: everything else that moves or reads data: the season (button, colours,
  what the strip covers), the clock, the index, the GitHub calendar, the open source list, the
  toolkit rows, the dialogs, the ending's effects, the copy button, the command menu and the Pause
  animation button.
- `assets/projects/`: each project's dot drawing (`*-dots.png`, used as a mask so it takes the
  accent colour) and its real screenshot (`*.webp`, shown on hover and in the details).
- `data/`: `contributions.json` (the calendar), `prs.json` (pull requests to other people's
  repositories) and `orgs/` (their avatars). Not committed: the deploy writes all three every day.
  A copy of the pull request list is kept inside `index.html` for when `prs.json` can't be read.
- `scripts/fetch_contributions.py` and `scripts/fetch_prs.py`: the two scripts that write `data/`.
- `DESIGN.md`: the design system. Read it, or give it to an AI agent, before changing how the
  page looks.
- `og.png`: the 1200x630 picture a link preview shows.
- `Krish_Rathore_Resume.pdf`: the resume the page links to (without the phone number).

## Changing things

- **Email address**: edit only the `mailto:` link of the Email me button in the Contact section;
  the copy button reads the address from there.
- **A project**: each card in `index.html` holds its short text and, in `.card__more`, the details
  the arrow opens.
- **A tool**: add an `<li>` to the right group in `#toolkitList`, with `data-icon` set to a symbol
  id in the icon set (or `dots` for the plain mark) and `data-row` (1, 2 or 3) for its moving row.
- **Pull requests**: nothing to do. `fetch_prs.py` finds every pull request you open outside your
  own account; merged and open ones are shown, closed ones are left out. To see fresh data locally:
  `GITHUB_TOKEN=$(gh auth token) python scripts/fetch_prs.py KrBeTect2025 data/prs.json data/orgs`
  (and `fetch_contributions.py KrBeTect2025 data/contributions.json` for the calendar).

## Deploying

Every push to `main`, and once a day, GitHub Actions (`.github/workflows/deploy.yml`) writes
`data/` and publishes the site to GitHub Pages. If a fetch fails, the site still deploys: the
calendar shows a link to the GitHub profile, and the pull request list uses the copy inside
`index.html`. Opening `index.html` straight from disk behaves the same way.

## Motion

Each picture runs at up to 30 frames a second, only while it is on screen and the tab is visible. Everything holds still when the system asks for reduced motion, and
visitors can press Pause animation at the bottom of the page; that choice is remembered.

## Tests

`tests/` holds browser tests for the site (not part of the published site). They run headless and
cover loading, the page head, section order and the index, the landscape and its seasons
(random on load, the button, the gradual change), frame pacing, the ending ("Say hi." and
the wordmark), the calendar (squares, totals, tooltips, keyboard, missing data), the open source
list (counts, tabs, Show all, the fallback copy), the toolkit, the project dialogs, every picture
and icon, the command menu, the copy button, reduced motion and Pause, sideways scrolling at 14
widths, tap target sizes on phones, an accessibility scan (axe) on desktop and phone, colour
contrast on every stage's colours, and the deploy workflow's file list.

```
cd tests
npm install
npx playwright install chromium
npm test
```
