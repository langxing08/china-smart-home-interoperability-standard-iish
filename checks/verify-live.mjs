// verify-live.mjs — this site's own functional gate.
// Drives the clause lookup tool (the site's product), the contact form,
// checks overflow at phone width, console errors and failed same-origin
// requests, and repeats the core flow in a phone-sized context.
import { chromium } from "playwright";

const URL = process.env.SHIPSITE_URL || "http://localhost:4173";
const out = { controls: [], downloads: [], overflow: [], consoleErrors: [], failedRequests: [] };
let failed = false;
const ok = (name, cond, detail) => {
  out.controls.push({ name, ok: !!cond, detail: String(detail).slice(0, 120) });
  if (!cond) failed = true;
};

const browser = await chromium.launch();

async function driveLookup(page, base, label) {
  await page.goto(base + "/", { waitUntil: "networkidle" });
  const input = page.locator("[data-tool-input='query']").first();
  const button = page.locator("section[data-capability='clause-library-search'] button[type='submit']").first();
  // not-ready state
  const notReadyLabel = await button.textContent();
  ok(`lookup-not-ready-${label}`, /first|type|clause|enter/i.test(notReadyLabel || ""), notReadyLabel);
  await button.click();
  const focused = await page.evaluate(() => document.activeElement?.getAttribute("data-tool-input"));
  ok(`lookup-focus-${label}`, focused === "query", `activeElement=${focused}`);
  // ready state + a topic search with multiple matches
  await input.fill("security");
  const readyLabel = await button.textContent();
  ok(`lookup-ready-${label}`, !/first|type a clause|enter a clause/i.test(readyLabel || ""), readyLabel);
  await button.click();
  await page.waitForSelector("[data-tool-output][data-state='success']");
  const listCount = await page.locator(".clause-list li").count();
  ok(`lookup-multi-${label}`, listCount >= 2, `${listCount} matches for "security"`);
  // click a match row → single clause card
  await page.locator(".clause-list li button").first().click();
  const card = page.locator(".clause-card");
  ok(`lookup-card-${label}`, (await card.count()) === 1, "one clause card after clicking a match");
  const zh = await card.locator("[lang='zh-Hans']").textContent();
  ok(`lookup-zh-${label}`, (zh || "").trim().length > 0, "Chinese excerpt present");
  const chip = await card.locator(".chip").textContent();
  ok(`lookup-status-${label}`, /official|draft/i.test(chip || ""), chip);
  const date = await card.locator(".status-date").textContent();
  ok(`lookup-date-${label}`, /2026-/.test(date || ""), date);
  // exact clause number → single card directly
  await input.fill("7.2");
  await button.click();
  ok(`lookup-7.2-${label}`, (await page.locator(".clause-card").count()) === 1, "7.2 opens one card");
  // no match → honest error
  await input.fill("zzzqqq");
  await button.click();
  const err = await page.locator(".clause-error").textContent();
  ok(`lookup-none-${label}`, /no clause|didn't match|no match|no entry/i.test(err || ""), err);
  // the same tool works on /clauses/
  await page.goto(base + "/clauses/", { waitUntil: "networkidle" });
  await input.fill("thing model");
  await button.click();
  await page.waitForSelector("[data-tool-output][data-state='success']");
  ok(`lookup-clauses-page-${label}`, (await page.locator("[data-tool-output] .clause-card, [data-tool-output] .clause-list").count()) >= 1, "clauses page lookup returns a result");
}

async function contactForm(page, base, label) {
  await page.goto(base + "/contact/", { waitUntil: "networkidle" });
  const form = page.locator("form[data-shipsite-contact]");
  if ((await form.count()) === 0) { ok(`contact-${label}`, false, "no contact form"); return; }
  await form.locator("input[name='email']").fill("qa@example.com");
  await form.locator("textarea[name='message']").fill("Verify-live functional test message.");
  await form.locator("button[type='submit']").click();
  const status = page.locator("[data-shipsite-status]");
  await page.waitForFunction(() => {
    const el = document.querySelector("[data-shipsite-status]");
    return el && el.textContent && el.textContent.length > 3;
  }, { timeout: 15000 }).catch(() => {});
  const text = await status.textContent();
  ok(`contact-${label}`, /stored|received|thank|saved/i.test(text || ""), text);
}

// Desktop pass
{
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const consoleErrors = [];
  page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
  page.on("requestfailed", (r) => { if (r.url().startsWith(URL)) out.failedRequests.push(r.url()); });
  page.on("response", (r) => { if (r.url().startsWith(URL) && r.status() >= 400) out.failedRequests.push(`${r.status()} ${r.url()}`); });
  await driveLookup(page, URL, "desktop");
  await contactForm(page, URL, "desktop");
  // every nav link in header/footer opens (spot-check the route set)
  for (const route of ["/standards/", "/vs-matter/", "/timeline/", "/pricing/", "/privacy/", "/terms/", "/refund-policy/"]) {
    const resp = await page.goto(URL + route, { waitUntil: "domcontentloaded" });
    ok(`route-${route}`, resp.status() === 200, `status ${resp.status()}`);
  }
  out.consoleErrors.push(...consoleErrors.filter((e) => !e.includes("[Report Only]") && !e.includes("report-only")));
  await page.close();
}

// Phone pass: core flow at 390 wide + overflow measurement on every page
{
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const consoleErrors = [];
  page.on("console", (m) => { if (m.type() === "error") consoleErrors.push(m.text()); });
  await driveLookup(page, URL, "phone");
  for (const route of ["/", "/standards/", "/clauses/", "/vs-matter/", "/timeline/", "/pricing/", "/contact/"]) {
    await page.goto(URL + route, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(400);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (over > 2) out.overflow.push(`${route} +${over}px`);
    // tool visible in first screen on / and /clauses/
    if (route === "/" || route === "/clauses/") {
      const inView = await page.evaluate(() => {
        const el = document.querySelector("[data-capability='clause-library-search']");
        if (!el) return false;
        const r = el.getBoundingClientRect();
        return r.top < window.innerHeight && r.bottom > 0;
      });
      ok(`tool-first-screen${route === "/" ? "-home" : "-clauses"}`, inView, "tool on first screen at 390");
    }
  }
  out.consoleErrors.push(...consoleErrors.filter((e) => !e.includes("[Report Only]") && !e.includes("report-only")));
  await page.close();
}

await browser.close();
out.overflow = [...new Set(out.overflow)];
out.consoleErrors = [...new Set(out.consoleErrors)];
if (out.overflow.length || out.consoleErrors.length || out.failedRequests.length) failed = true;
console.log("VERIFY_LIVE " + JSON.stringify(out));
process.exit(failed ? 1 : 0);
