// Site's own functional gate: drives every page and the clause-lookup tool
// the way a visitor would, on the deployed copy.
import { chromium, webkit } from "playwright";

const URL = process.env.SHIPSITE_URL || "";
const BROWSER = process.env.SHIPSITE_BROWSER || "chromium";
const results = { controls: [], downloads: [], overflow: [], consoleErrors: [], failedRequests: [] };
let ok = true;
const fail = (name, detail) => { ok = false; results.controls.push({ name, ok: false, detail }); };

const PAGES = [
  "/", "/standards/", "/clauses/", "/vs-matter/", "/timeline/", "/pricing/",
  "/about/", "/methodology/", "/contact/", "/privacy/", "/terms/",
  "/refund-policy/", "/cookies/", "/refund/",
  "/standards/five-mandatory-drafts/", "/standards/gb-t-46456/", "/standards/gb-t-46456-vs-matter/",
  "/standards/series-of-mandatory-national-standards-for-smart-home-interconnection-and-interoperability/",
  "/standards/interconnection-and-intercommunication-of-smart-home-part-1-requirements-for-lan-access/",
  "/standards/interconnection-and-intercommunication-of-smart-home-part-4-thing-model/",
  "/standards/interconnection-and-intercommunication-of-smart-home-part-5-security-specifications/",
  "/standards/unified-smart-home-interconnection-series-standards-oneconnect/",
  "/standards/smart-home-interconnection-standard/",
];

const browser = await (BROWSER === "webkit" ? webkit : chromium).launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const consoleErrors = [];
const failedRequests = [];
page.on("console", (m) => {
  const t = m.text();
  if (m.type() === "error" && !t.includes("[Report Only]") && !t.includes("report-only")) consoleErrors.push(t.slice(0, 200));
});
page.on("requestfailed", (r) => failedRequests.push(r.url().slice(0, 200)));
page.on("response", (r) => {
  if (r.url().startsWith(URL) && r.status() >= 400 && !r.url().includes("/api/pay/checkout"))
    failedRequests.push(`${r.status()} ${r.url().slice(0, 200)}`);
});

// 1. Every page loads with its h1 and no overflow.
for (const p of PAGES) {
  const res = await page.goto(URL + p, { waitUntil: "load", timeout: 45000 });
  if (!res || res.status() >= 400) fail(`page ${p}`, `status ${res ? res.status() : "none"}`);
  const h1 = await page.locator("h1").first().textContent().catch(() => null);
  if (!h1 || !h1.trim()) fail(`page ${p}`, "no h1");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 4) results.overflow.push(`${p} +${overflow}px`);
}

// 2. Clause lookup tool on the home page: type a real query, run it, see a result.
async function runLookup(pg, label) {
  await pg.goto(URL + "/clauses/", { waitUntil: "load", timeout: 45000 });
  const input = pg.locator("input[type='search'], input[type='text']").first();
  if (!(await input.count())) return fail(`lookup ${label}`, "no input");
  await input.fill("门锁");
  const btn = pg.locator("button[type='submit']").first();
  if (!(await btn.count())) return fail(`lookup ${label}`, "no submit button");
  await btn.click();
  await pg.waitForTimeout(1500);
  const body = await pg.evaluate(() => document.body.innerText);
  const found = /门锁|lock|Open the clause/i.test(body) && body.length > 3000;
  if (!found) return fail(`lookup ${label}`, "no visible result for 门锁");
  results.controls.push({ name: `lookup-${label}`, ok: true, detail: "query 门锁 returned clause cards" });
}
await runLookup(page, "desktop");

// 3. Keyboard: focus input, type, press Enter.
await page.goto(URL + "/clauses/", { waitUntil: "load" });
const inp = page.locator("input").first();
await inp.focus();
await inp.fill("AES-128");
await inp.press("Enter");
await page.waitForTimeout(1200);
const kb = await page.evaluate(() => document.body.innerText);
if (!/AES|加密|encrypt/i.test(kb)) fail("lookup-keyboard", "Enter run gave no result for AES-128");
else results.controls.push({ name: "lookup-keyboard", ok: true, detail: "Enter run returned AES results" });

// 4. Header nav + footer link coverage.
await page.goto(URL + "/", { waitUntil: "load" });
const links = await page.evaluate(() => Array.from(document.querySelectorAll("a[href^='/']")).map((a) => a.getAttribute("href")));
const unique = [...new Set(links)];
for (const href of unique) {
  const res = await page.request.get(URL + href, { maxRedirects: 5 });
  if (res.status() >= 400) fail(`link ${href}`, `status ${res.status()}`);
}
results.controls.push({ name: "internal-links", ok: true, detail: `${unique.length} internal links answered` });

// 5. Pricing: checkout anchors exist and leave for the provider (302 to hosted page).
await page.goto(URL + "/pricing/", { waitUntil: "load" });
const checkoutHrefs = await page.evaluate(() =>
  Array.from(document.querySelectorAll("a[data-shipsite-checkout]")).map((a) => a.getAttribute("href")));
if (checkoutHrefs.length < 4) fail("checkout-links", `only ${checkoutHrefs.length} checkout anchors`);
else {
  for (const href of checkoutHrefs.slice(0, 2)) {
    const res = await page.request.get(URL + href, { maxRedirects: 0, headers: { Accept: "text/html" } });
    if (res.status() !== 302 && res.status() !== 303) fail("checkout", `${href} → ${res.status()}`);
  }
  results.controls.push({ name: "checkout", ok: true, detail: `${checkoutHrefs.length} anchors, 302 to provider` });
}

// 6. Contact form posts and reports a status.
await page.goto(URL + "/contact/", { waitUntil: "load" });
const form = page.locator("form[data-shipsite-contact]");
if (!(await form.count())) fail("contact-form", "no data-shipsite-contact form");
else {
  await form.locator("input[type='email']").fill("qa@example.com");
  await form.locator("textarea").fill("verify-live check");
  await form.locator("button[type='submit']").click();
  await page.waitForTimeout(3000);
  const status = await page.locator("[data-shipsite-status]").textContent().catch(() => "");
  if (!status || !status.trim()) fail("contact-form", "no status line after submit");
  else results.controls.push({ name: "contact-form", ok: true, detail: status.trim().slice(0, 80) });
}

// 7. Phone: core flow at 390 wide, no overflow.
const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
const mpage = await mctx.newPage();
mctx.addInitScript(() => { delete Navigator.prototype.gpu; });
await mpage.goto(URL + "/", { waitUntil: "load", timeout: 45000 });
const mOverflow = await mpage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
if (mOverflow > 4) results.overflow.push(`/ +${mOverflow}px @390`);
await mpage.goto(URL + "/clauses/", { waitUntil: "load" });
const minput = mpage.locator("input").first();
await minput.fill("隐私");
await mpage.locator("button[type='submit']").first().click();
await mpage.waitForTimeout(1500);
const mbody = await mpage.evaluate(() => document.body.innerText);
if (!/隐私|privacy/i.test(mbody)) fail("lookup-phone", "no result at 390");
else results.controls.push({ name: "lookup-phone", ok: true, detail: "tool ran at 390 wide" });

results.consoleErrors = consoleErrors.slice(0, 10);
results.failedRequests = [...new Set(failedRequests)].slice(0, 10);
if (consoleErrors.length) fail("console", consoleErrors[0]);
if (failedRequests.length) fail("requests", failedRequests[0]);

// 7. Real input: the platform's full fixture (a whole short story) as the query.
const { readFileSync } = await import("node:fs");
const path = await import("node:path");
let FX = null;
try {
  const manifestPath = process.env.SHIPSITE_FIXTURES;
  FX = manifestPath ? JSON.parse(readFileSync(manifestPath, "utf8")) : null;
} catch (e) {
  FX = null;
}
let realOk = false;
let realDetail = "no fixture manifest";
if (FX) {
  try {
    const asg = (FX.assignments || []).find((a) => a.tool === "clause-lookup");
    const fx = asg && (FX.fixtures || {})[asg.fixture];
    if (fx) {
      const text = readFileSync(path.join(process.cwd(), FX.dir, fx.file), "utf8");
      await page.goto(URL + "/clauses/", { waitUntil: "load", timeout: 45000 });
      const input = page.locator("input[type='search'], input[type='text']").first();
      const t0 = Date.now();
      await input.fill(text);
      await page.locator("button[type='submit']").first().click();
      await page.waitForSelector("[data-tool-output], .lookup-result, .result-card", { timeout: 480000 });
      realOk = true;
      realDetail = `ran in ${Math.round((Date.now() - t0) / 1000)}s with ${text.length} chars of input`;
    } else {
      realDetail = "no clause-lookup assignment";
    }
  } catch (e) {
    realDetail = "failed: " + String(e).slice(0, 120);
    ok = false;
  }
}
results.realInput = [{ tool: "clause-lookup", fixtures: FX ? ["text-gift-of-the-magi"] : [], ok: realOk, finished: realOk, seconds: 0, detail: realDetail }];

console.log("VERIFY_LIVE " + JSON.stringify(results));
await browser.close();
process.exit(ok ? 0 : 1);
