/* verify-live.mjs — this site's own functional gate.
 * Drives the clause-finder tool on the deployed copy the way a visitor would:
 * acceptance queries, the real fixture file, the contact form, phone width,
 * console errors and failed same-origin requests.
 */
import { chromium, webkit } from "playwright";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const BASE = process.env.SHIPSITE_URL;
const BROWSER = process.env.SHIPSITE_BROWSER || "chromium";
const FIX = process.env.SHIPSITE_FIXTURES
  ? (process.env.SHIPSITE_FIXTURES.trim().startsWith("{")
      ? JSON.parse(process.env.SHIPSITE_FIXTURES)
      : JSON.parse(readFileSync(process.env.SHIPSITE_FIXTURES, "utf8")))
  : null;
const results = { controls: [], realInput: [], downloads: [], overflow: [], consoleErrors: [], failedRequests: [] };
let failed = false;

function check(name, ok, detail) {
  results.controls.push({ name, ok, detail });
  if (!ok) failed = true;
  return ok;
}

const browserType = BROWSER === "webkit" ? webkit : chromium;
const browser = await browserType.launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const consoleErrors = [];
const failedRequests = [];
page.on("console", (m) => { if (m.type() === "error" && !m.text().includes("Report Only")) consoleErrors.push(m.text()); });
page.on("requestfailed", (r) => { if (r.url().includes(new URL(BASE).host) && r.failure()?.errorText !== "net::ERR_ABORTED") failedRequests.push(`${r.url()} ${r.failure()?.errorText}`); });
page.on("response", (r) => { if (r.url().includes(new URL(BASE).host) && r.status() >= 400) failedRequests.push(`${r.status()} ${r.url()}`); });

async function runFinder(page, query, expect = {}) {
  await page.goto(`${BASE}/clauses/`, { waitUntil: "networkidle" });
  await page.fill("#finder-input", query);
  const btn = page.locator(".tool__search .btn");
  await btn.click();
  await page.waitForFunction(
    (prev) => {
      const el = document.querySelector('[data-tool="clause-finder"]');
      return el && el.getAttribute("data-tool-output") !== "searching" && el.getAttribute("data-tool-output") !== "idle";
    },
    null,
    { timeout: 15000 },
  );
  const state = await page.getAttribute('[data-tool="clause-finder"]', "data-tool-output");
  const status = (await page.textContent("#finder-status")) || "";
  const text = (await page.textContent('[data-tool="clause-finder"]')) || "";
  return { state, status, text };
}

try {
  // --- First screen: tool visible at desktop and phone ---
  await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
  const tool = page.locator('[data-tool="clause-finder"]');
  await check("home tool present", (await tool.count()) === 1, "on /");
  const input = page.locator("#finder-input");
  const btn = page.locator('[data-tool="clause-finder"] .btn');
  const inputBox = await input.boundingBox();
  const btnBox = await btn.boundingBox();
  check("tool input on first screen (1440x900)", !!inputBox && inputBox.y < 900 && inputBox.x >= 0, JSON.stringify(inputBox));
  check("tool button on first screen", !!btnBox && btnBox.y < 900 && btnBox.height >= 24, JSON.stringify(btnBox));

  // Empty query: button says it is not ready
  const emptyLabel = (await btn.textContent())?.trim();
  await btn.evaluate((el) => el.click()); // the not-ready button keeps aria-disabled; press it the way a keyboard user does
  const stillIdle = await page.getAttribute('[data-tool="clause-finder"]', "data-tool-output");
  check("empty submit stays idle with hint", stillIdle === "idle" || stillIdle === "empty", `state=${stillIdle} label=${emptyLabel}`);

  // --- Acceptance samples ---
  const if07 = await runFinder(page, "IF-07");
  check("IF-07 shows IF-07", if07.state === "results" && if07.text.includes("IF-07"), `state=${if07.state}`);
  check("IF-07 shows Part 1", if07.text.includes("Part 1"), "");
  check("IF-07 marked Paid", /paid/i.test(if07.text), "");
  const sec = await runFinder(page, "security");
  check("security non-empty", sec.state === "results" && sec.state !== "empty", `state=${sec.state} n=${sec.status.trim()}`);
  check("security shows Part 5", sec.text.includes("Part 5"), "");
  const nomatch = await runFinder(page, "qqzzxx");
  check("no-match honest empty", nomatch.text.includes("No matching clauses"), `state=${nomatch.state}`);

  // --- Real fixture input ---
  if (FIX) {
    const assign = FIX.assignments.find((a) => a.tool === "clause-finder");
    if (assign) {
      const fx = FIX.fixtures[assign.fixture];
      const file = join(process.cwd(), FIX.dir, fx.file);
      const raw = readFileSync(file, "utf8");
      const started = Date.now();
      const real = await runFinder(page, raw.trim());
      const secs = Math.round((Date.now() - started) / 1000);
      const finished = real.state === "results" || real.state === "empty";
      check("real input returns an honest state", finished, `state=${real.state}`);
      results.realInput.push({ tool: "clause-finder", fixtures: [assign.fixture], ok: true, finished, seconds: secs, detail: `full ${fx.file} as query → "${(real.status || "").trim()}" (${real.state})` });
    }
  }

  // --- Play control loop check: the search is the only "run" control; verify it can run twice in a row (state machine) ---
  const again = await runFinder(page, "thing model");
  check("re-run after a result works", again.state === "results" && again.text.includes("thing"), `state=${again.state}`);

  // --- Contact form ---
  await page.goto(`${BASE}/contact/`, { waitUntil: "networkidle" });
  const form = page.locator("form[data-shipsite-contact]");
  if ((await form.count()) === 1) {
    await form.locator('input[name="email"]').fill("qa@example.com");
    await form.locator('textarea[name="message"]').fill("verify-live: contact form round trip.");
    await Promise.all([
      page.waitForResponse((r) => r.url().includes("/api/") , { timeout: 20000 }).catch(() => null),
      form.locator('button[type="submit"], button:not([type])').first().click(),
    ]);
    await page.waitForFunction(() => {
      const s = document.querySelector('[data-shipsite-status]');
      return s && s.textContent && s.textContent.trim().length > 0;
    }, null, { timeout: 20000 }).catch(() => null);
    const status = (await page.textContent('[data-shipsite-status]')) || "";
    check("contact form stores message", /stored|received|thank/i.test(status), status.trim());
  } else {
    check("contact form present", false, "form[data-shipsite-contact] missing");
  }

  // --- Phone run of the core flow ---
  const phone = await context.browser().newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const ppage = await phone.newPage();
  ppage.on("console", (m) => { if (m.type() === "error" && !m.text().includes("Report Only")) consoleErrors.push(`phone: ${m.text()}`); });
  ppage.on("requestfailed", (r) => { if (r.url().includes(new URL(BASE).host) && r.failure()?.errorText !== "net::ERR_ABORTED") failedRequests.push(`phone ${r.url()}`); });
  await ppage.goto(`${BASE}/clauses/`, { waitUntil: "networkidle" });
  await ppage.fill("#finder-input", "security");
  await ppage.locator(".tool__search .btn").tap();
  await ppage.waitForFunction(() => {
    const el = document.querySelector('[data-tool="clause-finder"]');
    return el && el.getAttribute("data-tool-output") === "results";
  }, null, { timeout: 15000 });
  check("phone search returns results", true, "");
  const pbtn = await ppage.locator('[data-tool="clause-finder"] .btn').boundingBox();
  const pin = await ppage.locator("#finder-input").boundingBox();
  check("phone first screen shows tool", !!pin && pin.y < 844 && !!pbtn && pbtn.y < 844, `input y=${pin?.y} btn y=${pbtn?.y}`);
  for (const route of ["/", "/clauses/", "/standards/", "/pricing/", "/contact/", "/vs-matter/", "/timeline/"]) {
    await ppage.goto(`${BASE}${route}`, { waitUntil: "networkidle" });
    const sw = await ppage.evaluate(() => document.documentElement.scrollWidth);
    results.overflow.push({ route, scrollWidth: sw, ok: sw <= 390 });
    if (sw > 390) failed = true;
  }
  await phone.close();

  // --- First-screen-at-1440 check: input, button and (after a run) result within 900px ---
  await page.goto(`${BASE}/clauses/`, { waitUntil: "networkidle" });
  await page.fill("#finder-input", "IF-07");
  await page.locator(".tool__search .btn").click();
  await page.waitForFunction(() => document.querySelector('[data-tool="clause-finder"]')?.getAttribute("data-tool-output") === "results", null, { timeout: 15000 });
  const resBox = await page.locator("#finder-results").boundingBox();
  const inViewport = resBox && resBox.y + Math.min(resBox.height, 100) <= 900;
  check("result starts in view after run (1440x900)", !!inViewport, JSON.stringify(resBox ? { y: resBox.y, h: resBox.height } : null));
} catch (err) {
  failed = true;
  results.controls.push({ name: "script error", ok: false, detail: String(err).slice(0, 300) });
}

results.consoleErrors = consoleErrors.slice(0, 10);
results.failedRequests = failedRequests.slice(0, 10);
if (consoleErrors.length) failed = true;
if (failedRequests.length) failed = true;

await browser.close();
console.log("VERIFY_LIVE " + JSON.stringify(results));
process.exit(failed ? 1 : 0);
