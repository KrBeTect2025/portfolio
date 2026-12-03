// End-to-end checks for the portfolio: page structure, the landscape and the scroll journey, the GitHub calendar, the
// open source list, the toolkit, dialogs and the command menu, motion settings, layout at many
// widths, accessibility, and the deploy workflow's file list. Runs headless.
// Setup once:  cd tests && npm install && npx playwright install chromium
// Run:         npm test            (from the tests folder)
// It serves the site itself; data/contributions.json comes from tests/sample-contributions.json.
// To use a Chromium you already have, set CHROME_PATH to its executable.
const { chromium } = require("playwright");
const fs = require("fs");
const http = require("http");
const path = require("path");
const ROOT = path.join(__dirname, "..");
const SAMPLE = path.join(__dirname, "sample-contributions.json");
const OUT = path.join(__dirname, "output");
const AXE = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const CAL = JSON.parse(fs.readFileSync(SAMPLE, "utf8"));
const PRS = JSON.parse(fs.readFileSync(path.join(ROOT, "data/prs.json"), "utf8")).prs;
const HTML = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
const EMAIL = (HTML.match(/id="emailLink" href="mailto:([^"?]+)/) || [])[1];
fs.mkdirSync(OUT, { recursive: true });

// A tiny static server for the repo folder. Paths in `missing` answer 404 for the test that sets them.
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".json": "application/json", ".png": "image/png", ".webp": "image/webp", ".pdf": "application/pdf" };
let missing = new Set();
const server = http.createServer((req, res) => {
  const url = decodeURIComponent(req.url.split("?")[0]);
  if (missing.has(url)) { res.writeHead(404); return res.end(); }
  const file = url === "/data/contributions.json" ? SAMPLE : path.join(ROOT, url === "/" ? "index.html" : url);
  if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
});

const results = [], issues = [];
function note(area, msg) { issues.push({ area, msg }); }
// Every check gets 60 s; a hang fails that check instead of the whole run.
async function test(name, fn) {
  let timer;
  const limit = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error("timed out after 60 s")), 60000); });
  try { await Promise.race([fn(), limit]); results.push({ name, ok: true }); }
  catch (e) { results.push({ name, ok: false, err: String(e && e.message || e).slice(0, 700) }); }
  finally { clearTimeout(timer); missing = new Set(); }
}
function assert(c, m) { if (!c) throw new Error(m); }
const sleep = ms => new Promise(r => setTimeout(r, ms));
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function tipText(day) {
  const d = new Date(day.date + "T00:00:00Z");
  return (day.count === 0 ? "No contributions" : day.count + (day.count === 1 ? " contribution" : " contributions")) + " on " + d.getUTCDate() + " " + MON[d.getUTCMonth()] + " " + d.getUTCFullYear();
}

(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r));
  const BASE = `http://127.0.0.1:${server.address().port}/`;
  const launchOpts = process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {};
  const browser = await chromium.launch(Object.assign({ headless: true }, launchOpts));
  // Google Fonts are blocked so runs are repeatable offline; the fallbacks render instead.
  async function newPage(opts = {}) {
    const ctx = await browser.newContext(Object.assign({ viewport: { width: 1440, height: 900 } }, opts));
    await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
    const page = await ctx.newPage();
    page.errors = []; page.bad = [];
    page.on("pageerror", e => page.errors.push(e.message));
    page.on("console", m => { if (m.type() === "error" && !/fonts|ERR_FAILED|status of 404/.test(m.text())) page.errors.push(m.text()); });
    page.on("response", r => { if (r.status() >= 400 && !/fonts\./.test(r.url())) page.bad.push(r.status() + " " + r.url()); });
    return page;
  }
  const calReady = page => page.waitForSelector("#cal:not([hidden])", { timeout: 5000 });
  const prsReady = page => page.waitForSelector("#prList .pr", { timeout: 5000 });
  async function scrollThrough(page) {
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y <= h; y += 450) { await page.evaluate(y => window.scrollTo({ top: y, behavior: "instant" }), y); await sleep(50); }
  }
  // Two snapshots of the landscape's canvas: are its pixels changing?
  const canvasMoves = (page, sel = "#world", gap = 400) => page.evaluate(async ([sel, gap]) => {
    const c = document.querySelector(sel), a = c.toDataURL();
    await new Promise(r => setTimeout(r, gap));
    return a !== c.toDataURL();
  }, [sel, gap]);

  // ---------- Loading ----------
  await test("page loads with no script errors and no missing files", async () => {
    const page = await newPage(); await page.goto(BASE, { waitUntil: "networkidle" }); await calReady(page); await prsReady(page);
    await scrollThrough(page); await sleep(500);
    assert(!page.errors.length, "errors: " + page.errors.join(" | "));
    assert(!page.bad.length, "bad responses: " + page.bad.join(" | "));
    await page.context().close();
  });

  await test("head: title, description, canonical, a preview image and the resume that exist", async () => {
    assert(/<title>Krish Rathore \| Backend developer<\/title>/.test(HTML), "title");
    assert(/name="description" content="[^"]{60,}"/.test(HTML), "description");
    assert(/rel="canonical" href="https:\/\/krbetect2025\.github\.io\/portfolio\/"/.test(HTML), "canonical");
    const og = (HTML.match(/property="og:image" content="[^"]*\/([^"/]+)"/) || [])[1];
    assert(og && fs.existsSync(path.join(ROOT, og)), "og image file " + og);
    assert(fs.existsSync(path.join(ROOT, "Krish_Rathore_Resume.pdf")), "resume PDF");
  });

  await test("one h1; sections in order; the index matches them; every section is named", async () => {
    const page = await newPage(); await page.goto(BASE);
    const r = await page.evaluate(() => ({
      h1: [...document.querySelectorAll("h1")].map(h => (h.querySelector(".sr") || h).textContent.trim()),
      ids: [...document.querySelectorAll("main > section[id], footer#contact")].map(s => s.id),
      nav: [...document.querySelectorAll(".index a")].map(a => a.getAttribute("href").slice(1)),
      unnamed: [...document.querySelectorAll("main > section")].filter(s => !s.getAttribute("aria-labelledby") && !s.getAttribute("aria-label")).length,
    }));
    assert(r.h1.length === 1 && r.h1[0] === "Krish Rathore", "h1: " + r.h1);
    assert(r.ids.join() === "intro,github,work,open-source,toolkit,approach,contact", "order: " + r.ids);
    assert(r.nav.join() === r.ids.join(), "index nav does not match the sections: " + r.nav);
    assert(r.unnamed === 0, r.unnamed + " sections without a name");
    await page.context().close();
  });

  await test("the index marks the section being read", async () => {
    const page = await newPage(); await page.goto(BASE); await calReady(page);
    await page.evaluate(() => document.getElementById("open-source").scrollIntoView({ behavior: "instant" })); await sleep(200);
    assert((await page.getAttribute('.index a[href="#open-source"]', "aria-current")) === "true", "Open source not marked");
    assert((await page.$$('.index a[aria-current]')).length === 1, "more than one marked");
    await page.context().close();
  });

  // ---------- Scenes ----------
  const look = page => page.evaluate(() => { const c = getComputedStyle(document.documentElement); return { name: document.getElementById("seasonName").textContent, accent: c.getPropertyValue("--accent").trim(), panel: c.getPropertyValue("--panel").trim() }; });
  await test("one season per visit: random, never the same twice in a row, unchanged by scrolling", async () => {
    const page = await newPage(); await page.goto(BASE); await calReady(page); await sleep(600);
    assert(await canvasMoves(page), "the landscape does not move");
    const seen = new Set(); let before = await look(page); seen.add(before.name);
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" })); await sleep(800);
    const end = await look(page);
    assert(JSON.stringify(end) === JSON.stringify(before), "scrolling changed it: " + JSON.stringify([before, end]));
    assert(await canvasMoves(page, "#aurora"), "the ending's picture does not move");
    for (let i = 0; i < 5; i++) { await page.reload(); await calReady(page); const now = await look(page); assert(now.name !== before.name, "same season twice: " + now.name); seen.add(now.name); before = now; }
    assert(seen.size >= 2, "always " + [...seen]);
    await page.context().close();
  });

  await test("the season button goes through all four with a gradual change and no reload; quick clicks count", async () => {
    const page = await newPage(); await page.goto(BASE); await calReady(page);
    await page.evaluate(() => { window.same = true; });
    const names = new Set(), first = await look(page);
    for (let i = 0; i < 4; i++) {
      const a = await look(page); names.add(a.name);
      await page.click("#seasonBtn"); await sleep(700); const mid = await look(page); await sleep(1900); const b = await look(page);
      assert(mid.accent !== a.accent && mid.accent !== b.accent, "no in-between colour from " + a.name + " to " + b.name);
      assert(b.panel !== a.panel, "panel stays");
    }
    assert(names.size === 4 && (await look(page)).name === first.name, "cycle: " + [...names]);
    await page.click("#seasonBtn"); await page.click("#seasonBtn"); await sleep(5000);
    const order = ["Summer", "Autumn", "Winter", "Night"];
    assert((await look(page)).name === order[(order.indexOf(first.name) + 2) % 4], "two quick clicks did not move two seasons");
    assert(await page.evaluate(() => window.same === true), "the page reloaded");
    await page.context().close();
  });

  await test("the ending's picture builds up as the page reaches its end", async () => {
    const page = await newPage(); await page.goto(BASE); await calReady(page); await sleep(300);
    const light = () => page.evaluate(() => {
      const c = document.getElementById("aurora"), x = c.getContext("2d"), d = x.getImageData(0, 0, c.width, c.height).data;
      let s = 0; for (let i = 0; i < d.length; i += 64) s += d[i] + d[i + 1] + d[i + 2];
      return s / (d.length / 64);
    });
    await page.evaluate(() => window.scrollTo({ top: document.getElementById("contact").offsetTop - innerHeight * 0.9, behavior: "instant" })); await sleep(900);
    const early = await light();
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" })); await sleep(1500);
    const late = await light();
    assert(late > early * 1.3, "no build-up: " + early.toFixed(1) + " -> " + late.toFixed(1));
    await page.context().close();
  });

  await test("the page stays smooth while the landscape runs: 95% of frames within 34 ms", async () => {
    const page = await newPage(); await page.goto(BASE); await sleep(400);
    const gaps = await page.evaluate(() => new Promise(res => {
      const g = []; let last = performance.now(), n = 0;
      (function f(now) { g.push(now - last); last = now; if (++n < 100) requestAnimationFrame(f); else res(g.slice(10).sort((a, b) => a - b)); })(last);
    }));
    const p95 = gaps[Math.floor(gaps.length * 0.95)];
    assert(p95 < 34, "95th percentile frame gap " + p95.toFixed(1) + " ms");
    await page.context().close();
  });

  await test("the ending: Say hi. resolves and Krish has risen once it is in view", async () => {
    const page = await newPage(); await page.goto(BASE); await sleep(300);
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" }));
    await page.waitForFunction(() => document.getElementById("sayText").textContent === "Say hi.", null, { timeout: 4000 });
    await sleep(300);
    const p = await page.evaluate(() => parseFloat(document.getElementById("wordmark").style.getPropertyValue("--p")));
    assert(p >= 0.99, "wordmark --p " + p);
    await page.context().close();
  });

  // ---------- GitHub calendar ----------
  await test("calendar: one square per day, the year's total, tooltips with the right words", async () => {
    const page = await newPage(); await page.goto(BASE); await calReady(page);
    const days = CAL.weeks.flat();
    const r = await page.evaluate(() => ({ cells: document.querySelectorAll("#calGrid i[data-i]").length, total: document.getElementById("calTotal").textContent, months: document.querySelectorAll("#calMonths span").length }));
    assert(r.cells === days.length, r.cells + " squares for " + days.length + " days");
    assert(r.total.replace(/,/g, "") === String(CAL.total), "total " + r.total);
    const recent = days.slice().sort((a, b) => a.date < b.date ? -1 : 1).slice(-30).reduce((s, d) => s + d.count, 0);
    assert((await page.textContent("#calRecent")).replace(/,/g, "") === String(recent), "last 30 days");
    assert(r.months >= 11 && r.months <= 13, r.months + " month labels");
    const busiest = days.reduce((a, d) => d.count > a.count ? d : a, days[0]);
    await page.hover(`#calGrid i[data-i="${days.indexOf(busiest)}"]`); await sleep(150);
    assert((await page.textContent("#calTip")) === tipText(busiest), "tooltip: " + await page.textContent("#calTip"));
    await page.focus("#calScroll"); await page.keyboard.press("Home"); await sleep(80);
    assert((await page.textContent("#calLive")) === tipText(days[0]), "live region: " + await page.textContent("#calLive"));
    await page.keyboard.press("End"); await sleep(80);
    const inside = await page.evaluate(() => { const t = document.getElementById("calTip").getBoundingClientRect(), c = document.getElementById("cal").getBoundingClientRect(); return t.left >= c.left - 1 && t.right <= c.right + 1; });
    assert(inside, "the tooltip leaves the calendar box");
    await page.context().close();
  });

  await test("calendar: without its data file, the note and profile link show instead", async () => {
    missing = new Set(["/data/contributions.json"]);
    const page = await newPage(); await page.goto(BASE); await sleep(700);
    const r = await page.evaluate(() => ({ cal: document.getElementById("cal").hidden, note: document.getElementById("calNote").hidden }));
    assert(r.cal && !r.note, JSON.stringify(r));
    await page.context().close();
  });

  // ---------- Open source ----------
  const merged = PRS.filter(p => p.state === "merged"), open = PRS.filter(p => p.state === "open");
  await test("open source: counts from the data, newest first, 5 rows then Show all, the Open tab", async () => {
    const page = await newPage(); await page.goto(BASE); await prsReady(page);
    const counts = await page.$$eval('[data-count="merged"]', e => e.map(x => x.textContent));
    assert(counts.every(c => c === String(merged.length)), "merged counts " + counts + " vs " + merged.length);
    assert((await page.$$("#prList .pr")).length === Math.min(5, merged.length), "first rows");
    assert((await page.getAttribute("#prList .pr a", "href")) === merged[0].url, "newest first");
    if (merged.length > 5) { await page.click("#prMore"); assert((await page.$$("#prList .pr")).length === merged.length, "Show all"); }
    await page.click("#tabOpen");
    assert((await page.$$("#prList .pr")).length === Math.min(5, open.length), "open rows");
    assert((await page.getAttribute("#tabOpen", "aria-selected")) === "true", "tab state");
    assert(/^Shipped to /.test(await page.textContent("#orgLine")), "org line");
    await page.context().close();
  });

  await test("open source: without data/prs.json the copy inside the page is used", async () => {
    missing = new Set(["/data/prs.json"]);
    const page = await newPage(); await page.goto(BASE); await prsReady(page);
    assert((await page.$$("#prList .pr")).length > 0, "no rows from the fallback");
    await page.context().close();
  });

  // ---------- Toolkit ----------
  await test("toolkit: three rows hold every tool twice (for the loop); See all lists each once", async () => {
    const page = await newPage(); await page.goto(BASE);
    const r = await page.evaluate(() => ({
      list: document.querySelectorAll("#toolkitList li").length,
      chips: document.querySelectorAll("#toolkitRows .chip").length,
      n: document.getElementById("toolkitN").textContent,
      rows: document.querySelectorAll("#toolkitRows .row").length,
    }));
    assert(r.rows === 3, r.rows + " rows");
    assert(r.chips === r.list * 2, r.chips + " chips for " + r.list + " tools");
    assert(r.n === String(r.list), "See all says " + r.n);
    for (const t of ["Docker", "Linux", "Node.js", "Express", "Git", "MongoDB", "TensorFlow", "Python", "Java", "FastAPI", "Spring Boot", "PostgreSQL", "Redis"]) {
      assert(await page.$(`#toolkitList li:text-is("${t}")`), t + " missing from the toolkit");
    }
    await page.click("#toolkitAll"); await sleep(250);
    assert(await page.evaluate(() => document.getElementById("toolkitDialog").open), "dialog did not open");
    await page.keyboard.press("Escape"); await sleep(150);
    assert(await page.evaluate(() => document.activeElement.id === "toolkitAll"), "focus did not return to See all");
    await page.context().close();
  });

  // ---------- Projects ----------
  await test("project details open in a dialog with the right title and facts, and close with Escape", async () => {
    const page = await newPage(); await page.goto(BASE);
    for (const name of ["PEER", "Vault", "Lab Report Explainer", "Desktop environment"]) {
      await page.click(`.card:has(h3:text-is("${name}")) .card__open`); await sleep(200);
      assert((await page.textContent("#pdTitle")) === name, "title for " + name);
      assert((await page.$$("#pdBody .facts-list dt")).length >= 3, "facts for " + name);
      await page.keyboard.press("Escape"); await sleep(120);
    }
    await page.context().close();
  });

  await test("every project picture exists; every icon reference has a symbol", async () => {
    const pics = [...HTML.matchAll(/url\((assets\/[^)]+)\)|src="(assets\/[^"]+)"/g)].map(m => m[1] || m[2]);
    const gone = pics.filter(p => !fs.existsSync(path.join(ROOT, p)));
    assert(pics.length >= 8 && !gone.length, "missing: " + gone.join(", "));
    const ids = new Set([...HTML.matchAll(/<symbol id="([^"]+)"/g)].map(m => m[1]));
    const js = fs.readFileSync(path.join(ROOT, "script.js"), "utf8");
    const used = [...HTML.matchAll(/<use href="#([^"]+)"/g)].map(m => m[1])
      .concat([...HTML.matchAll(/data-icon="([^"]+)"/g)].map(m => "i-" + m[1]))
      .concat([...js.matchAll(/\bi: "([a-z0-9]+)"/g)].map(m => "i-" + m[1]));
    const dead = [...new Set(used.filter(u => !ids.has(u)))];
    assert(!dead.length, "no symbol for: " + dead.join(", "));
  });

  // ---------- Command menu ----------
  await test("command menu: / opens it, typing filters, Enter runs, Ctrl K toggles, empty state", async () => {
    const page = await newPage(); await page.goto(BASE); await sleep(300);
    await page.keyboard.press("/"); await sleep(150);
    assert(await page.evaluate(() => document.getElementById("cmd").open), "/ did not open it");
    await page.keyboard.type("open source"); await sleep(80);
    const items = await page.$$eval(".cmd__item", e => e.map(x => x.textContent));
    assert(items.length >= 1 && /Open source/.test(items[0]), "filtered: " + items);
    await page.keyboard.press("Enter"); await sleep(1200);
    const top = await page.evaluate(() => document.getElementById("open-source").getBoundingClientRect().top);
    assert(Math.abs(top) < 40, "did not jump to Open source (" + top + ")");
    await page.keyboard.press("Control+k"); await sleep(120);
    assert(await page.evaluate(() => document.getElementById("cmd").open), "Ctrl K did not open it");
    await page.keyboard.type("zzzz"); await sleep(60);
    assert(await page.isVisible("#cmdEmpty"), "no empty state");
    await page.keyboard.press("Control+k"); await sleep(120);
    assert(!(await page.evaluate(() => document.getElementById("cmd").open)), "Ctrl K did not close it");
    await page.context().close();
  });

  await test("the copy button copies exactly the Email me address", async () => {
    const page = await newPage({ permissions: ["clipboard-read", "clipboard-write"] }); await page.goto(BASE);
    await page.click("#copyEmail"); await sleep(700);
    assert((await page.textContent("#copyMsg")) === "Copied", "state: " + await page.textContent("#copyMsg"));
    assert((await page.evaluate(() => navigator.clipboard.readText())) === EMAIL, "clipboard");
    await page.context().close();
  });

  // ---------- Motion ----------
  await test("reduced motion: a still landscape, still rows, no Pause button, the ending already in place", async () => {
    const page = await newPage({ reducedMotion: "reduce" }); await page.goto(BASE); await sleep(400);
    assert(await page.evaluate(() => document.documentElement.classList.contains("still")), "html is not .still");
    assert(!(await canvasMoves(page)), "the landscape moves");
    assert(await page.isHidden("#motionToggle"), "Pause button shows");
    assert((await page.$eval(".row__track", e => getComputedStyle(e).animationName)) === "none", "toolkit rows animate");
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" })); await sleep(500);
    assert(!(await canvasMoves(page, "#aurora")), "the ending's picture moves");
    assert((await page.textContent("#sayText")) === "Say hi.", "Say hi. is scrambled");
    assert((await page.evaluate(() => document.getElementById("wordmark").style.getPropertyValue("--p"))) === "1", "Krish has not risen");
    await page.context().close();
  });

  await test("Pause motion stops everything and is remembered after a reload", async () => {
    const page = await newPage(); await page.goto(BASE); await sleep(300);
    await page.click("#motionToggle"); await sleep(200);
    assert((await page.textContent("#motionToggle")) === "Play animation", "label");
    await page.evaluate(() => window.scrollTo(0, 0)); await sleep(200);
    assert(!(await canvasMoves(page)), "still moving after Pause");
    await page.reload(); await sleep(300);
    assert(await page.evaluate(() => document.documentElement.classList.contains("still")), "not remembered");
    await page.click("#motionToggle"); await page.evaluate(() => window.scrollTo(0, 0)); await sleep(400);
    assert(await canvasMoves(page), "Play did not restart the landscape");
    await page.context().close();
  });

  // ---------- Layout ----------
  await test("no sideways scrolling at 14 widths; the strip is centred; rails only on wide screens", async () => {
    const bad = [];
    for (const w of [320, 360, 375, 390, 414, 600, 760, 761, 1024, 1199, 1200, 1280, 1440, 1920]) {
      const page = await newPage({ viewport: { width: w, height: 900 } }); await page.goto(BASE); await calReady(page); await sleep(150);
      const r = await page.evaluate(() => {
        const s = document.querySelector(".strip").getBoundingClientRect();
        return { over: document.documentElement.scrollWidth - innerWidth, left: s.left, right: innerWidth - s.right, rails: getComputedStyle(document.querySelector(".index")).display !== "none" };
      });
      if (r.over > 0) bad.push(w + ": scrolls " + r.over + "px");
      if (Math.abs(r.left - r.right) > 1) bad.push(w + ": strip off centre " + r.left + "/" + r.right);
      if (r.rails !== (w >= 1200)) bad.push(w + ": rails " + r.rails);
      await page.context().close();
    }
    assert(!bad.length, bad.join("; "));
  });

  await test("phone: every tap target is at least 24 px (WCAG 2.2) and the footer clears the command bar", async () => {
    const page = await newPage({ viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true }); await page.goto(BASE); await calReady(page); await prsReady(page);
    const small = await page.evaluate(() => [...document.querySelectorAll("a[href], button")]
      .filter(e => e.offsetParent !== null && !e.closest("dialog") && !e.closest(".pr"))
      .map(e => { const r = e.getBoundingClientRect(); return { t: (e.textContent || e.getAttribute("aria-label") || e.className).trim().slice(0, 30), w: Math.round(r.width), h: Math.round(r.height) }; })
      .filter(x => x.w < 24 || x.h < 24));
    assert(!small.length, "small: " + JSON.stringify(small.slice(0, 6)));
    await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "instant" })); await sleep(300);
    const clash = await page.evaluate(() => { const a = document.querySelector(".end__bottom-end").getBoundingClientRect(), b = document.getElementById("cmdBar").getBoundingClientRect(); return a.bottom > b.top && a.top < b.bottom; });
    assert(!clash, "footer links sit under the command bar");
    await page.context().close();
  });

  // ---------- Accessibility ----------
  for (const vp of [{ width: 1440, height: 900 }, { width: 375, height: 812 }]) {
    await test(`axe accessibility scan at ${vp.width}px`, async () => {
      const page = await newPage({ viewport: vp }); await page.goto(BASE); await calReady(page); await prsReady(page);
      await scrollThrough(page); await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" })); await sleep(400);
      await page.addScriptTag({ content: AXE });
      const r = await page.evaluate(async () => {
        const res = await axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] });
        return res.violations.map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length, help: v.help, t: v.nodes.slice(0, 4).map(n => n.target.join(" ") + " :: " + (n.failureSummary || "").split("\n").slice(1, 2).join("")) }));
      });
      fs.writeFileSync(path.join(OUT, `axe-${vp.width}.json`), JSON.stringify(r, null, 1));
      r.filter(v => !(v.impact === "serious" || v.impact === "critical")).forEach(v => note("a11y " + vp.width, `${v.id} (${v.impact}, ${v.n}): ${v.help}`));
      const serious = r.filter(v => v.impact === "serious" || v.impact === "critical");
      assert(!serious.length, serious.map(v => `${v.id}(${v.n}): ${v.t.join(" ; ")}`).join(" || "));
      await page.context().close();
    });
  }

  await test("text colours pass 4.5:1 on the page, strip, card and dialog grounds", async () => {
    const lum = hex => { const c = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
    const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const bad = [];
    // text colours on each stage's panel, and on the raised cards (panel + 3.5% white, about +9 per channel)
    const panels = ["#0b1310", "#14100b", "#0c1017", "#080a12"];
    const raised = panels.map(h => "#" + [1, 3, 5].map(i => Math.min(255, parseInt(h.slice(i, i + 2), 16) + 9).toString(16).padStart(2, "0")).join(""));
    const accents = ["#a2d46c", "#e9a05a", "#a9c7e6", "#e8c98a"];
    for (const fg of ["#eeece6", "#cac8c1", "#9d9b94", "#3fb950", "#f85149", "#a371f7", ...accents]) for (const bg of [...panels, ...raised]) {
      if (ratio(fg, bg) < 4.5) bad.push(`${fg} on ${bg}: ${ratio(fg, bg).toFixed(2)}`);
    }
    assert(!bad.length, bad.join(", "));
  });

  // ---------- Deploy ----------
  await test("the deploy copies every local file the page loads, versions the scripts, fetches the data", async () => {
    const yml = fs.readFileSync(path.join(ROOT, ".github/workflows/deploy.yml"), "utf8");
    const refs = [...HTML.matchAll(/\s(?:href|src)="([^"#:]+)"/g), ...HTML.matchAll(/url\(([^)#:]+)\)/g)].map(m => m[1]).filter(u => !u.startsWith("//"));
    const copied = [], dirs = [];
    for (const m of yml.matchAll(/^\s*cp (-r )?(.+) _site\/?\s*$/gm)) (m[1] ? dirs : copied).push(...m[2].trim().split(/\s+/));
    const fetched = ["data/contributions.json", "data/prs.json", "data/orgs/amd.png"];
    const notDeployed = [...refs, ...fetched].filter(u => !(copied.includes(u) || dirs.some(d => u.startsWith(d.replace(/\/$/, "") + "/"))));
    const notInRepo = refs.filter(u => !fs.existsSync(path.join(ROOT, u)));
    assert(refs.length >= 6, "found refs: " + refs);
    assert(!notDeployed.length, "not deployed: " + notDeployed.join(", "));
    assert(!notInRepo.length, "missing from the repo: " + notInRepo.join(", "));
    for (const tag of ['href="styles.css"', 'src="script.js"', 'src="scenes.js"']) {
      assert(HTML.includes(tag), "index.html lost " + tag);
      assert(yml.includes(tag.replace(/"/g, '\\"')), "deploy.yml does not version " + tag);
    }
    assert(/fetch_prs\.py/.test(yml) && /fetch_contributions\.py/.test(yml), "data steps missing");
  });

  await browser.close();
  server.close();

  const pass = results.filter(r => r.ok).length;
  console.log(`\n${pass}/${results.length} checks passed\n`);
  results.forEach(r => console.log((r.ok ? "PASS " : "FAIL ") + r.name + (r.ok ? "" : "\n     " + r.err)));
  if (issues.length) {
    console.log("\nFindings:");
    const seen = new Set();
    issues.forEach(i => { const k = i.area.split(" ")[0] + i.msg; if (seen.has(k)) return; seen.add(k); console.log("- [" + i.area + "] " + i.msg); });
  }
  fs.writeFileSync(path.join(OUT, "last-run.json"), JSON.stringify({ results, issues }, null, 1));
  process.exitCode = pass === results.length ? 0 : 1;
})();
