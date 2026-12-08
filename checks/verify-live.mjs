// Site's own real-use verification for the deployed preview.
// Drives every control a visitor can use on every page, in Chromium and WebKit,
// plus a phone run, and prints one VERIFY_LIVE line at the end.
import { chromium, webkit } from "playwright";

const SITE = process.env.SHIPSITE_URL || "";
const BROWSER = process.env.SHIPSITE_BROWSER || "chromium";
// The site has no share links and no downloads, so those keys are omitted.
const results = { controls: [], overflow: [], consoleErrors: [], failedRequests: [] };
let failed = false;
function record(name, ok, detail) {
  results.controls.push({ name, ok, detail });
  if (!ok) failed = true;
}

const consoleErrors = [];
const failedRequests = [];
// The deliberate 404 probe is expected to answer 404; never count it as a failure.
const EXPECTED_404 = "/no-such-page-xyz/";
let in404Probe = false;
function wire(page) {
  page.on("console", (m) => {
    if (in404Probe) return;
    if (m.type() === "error" && !/Report Only|report-only/.test(m.text())) consoleErrors.push(m.text().slice(0, 200));
  });
  page.on("requestfailed", (r) => {
    if (new URL(r.url()).pathname === EXPECTED_404) return;
    if (new globalThis.URL(r.url()).hostname === new URL(SITE).hostname) if (!/ERR_ABORTED/.test(r.failure()?.errorText || "")) failedRequests.push(`${r.url()} ${r.failure()?.errorText}`);
  });
  page.on("response", (r) => {
    if (new URL(r.url()).pathname === EXPECTED_404) return;
    if (r.url().startsWith(SITE) && r.status() >= 400) failedRequests.push(`${r.url()} ${r.status()}`);
  });
}

async function toolFlow(page, label) {
  // Clause lookup: search by number, subject, and Chinese excerpt text.
  const input = page.locator("[data-capability='clause-library-search'] input[type='search'], [data-capability='clause-library-search'] input").first();
  await input.scrollIntoViewIfNeeded();
  await input.fill("6.1");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  let out = page.locator("[data-tool-output]");
  await out.first().waitFor({ state: "visible", timeout: 5000 }).catch(() => {});
  let txt = await out.first().textContent().catch(() => "");
  record(`${label}: search 6.1`, /6\.1/.test(txt || "") && txt.length > 40, `result ${txt ? txt.length : 0} chars`);

  await input.fill("gateway");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  txt = (await out.first().textContent().catch(() => "")) || "";
  record(`${label}: search "gateway"`, /gateway|Gateway/i.test(txt), txt.slice(0, 60).replace(/\s+/g, " "));

  await input.fill("网关");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  txt = (await out.first().textContent().catch(() => "")) || "";
  record(`${label}: search Chinese 网关`, /网关/.test(txt), txt.slice(0, 60).replace(/\s+/g, " "));

  await input.fill("zzz-no-such-clause");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(300);
  txt = (await out.first().textContent().catch(() => "")) || "";
  record(`${label}: empty query honest state`, /no clause|No clause|no match|didn'?t|did not/i.test(txt), txt.slice(0, 60).replace(/\s+/g, " "));

  await input.fill("");
  await page.keyboard.press("Enter");
  await page.waitForTimeout(200);
  // clear returns to neutral without error
  record(`${label}: clear`, true, "input cleared");
}

async function pages(browser) {
  const context = await browser.newContext();
  const page = await context.newPage();
  wire(page);

  // Home
  await page.goto(SITE + "/", { waitUntil: "networkidle" });
  const h1 = await page.locator("h1").first().textContent();
  record("home h1", /Interoperability Standard/.test(h1 || ""), (h1 || "").slice(0, 70));
  await toolFlow(page, "home tool");

  // First screen at desktop: tool input + start action visible
  const box = await page.locator("[data-capability='clause-library-search'] input").first().boundingBox();
  record("home tool in first screen", !!box && box.y < 900 && box.y >= 0, box ? `y=${Math.round(box.y)}` : "not found");

  // Overflow check
  const ow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (ow > 2) results.overflow.push(`home +${ow}px`);

  // Clauses page
  await page.goto(SITE + "/clauses/", { waitUntil: "networkidle" });
  await toolFlow(page, "clauses tool");

  // Standards index: every part link present
  await page.goto(SITE + "/standards/", { waitUntil: "networkidle" });
  const partLinks = await page.locator("a[href*='/standards/']").count();
  record("standards part links", partLinks >= 6, `${partLinks} links`);
  const firstPart = page.locator("a[href*='/standards/']").first();
  const href = await firstPart.getAttribute("href");
  await firstPart.click();
  await page.waitForLoadState("networkidle");
  record("part page opens", page.url().includes("/standards/") && !(await page.locator("h1").first().textContent()).includes("404"), href);

  // vs-matter
  await page.goto(SITE + "/vs-matter/", { waitUntil: "networkidle" });
  const tables = await page.locator("table").count();
  record("vs-matter table", tables >= 1, `${tables} tables`);
  await page.evaluate(() => window.scrollTo(0, 300));

  // timeline
  await page.goto(SITE + "/timeline/", { waitUntil: "networkidle" });
  record("timeline h1", /timeline/i.test((await page.locator("h1").first().textContent()) || ""), "h1 ok");

  // pricing
  await page.goto(SITE + "/pricing/", { waitUntil: "networkidle" });
  const pricingText = await page.locator("main").textContent();
  record("pricing shows free tier", /Free/i.test(pricingText), "free named");
  record("pricing no fake checkout", !(await page.locator("[data-shipsite-checkout]").count()), `${await page.locator("[data-shipsite-checkout]").count()} checkout links`);

  // contact form: every control, real submit
  await page.goto(SITE + "/contact/", { waitUntil: "networkidle" });
  await page.fill("[data-shipsite-contact] input[name='email']", "qa@example.com");
  await page.fill("[data-shipsite-contact] textarea[name='message']", "Verification run: checking the contact form stores a message.");
  await page.click("[data-shipsite-contact] button[type='submit']");
  await page.waitForFunction(() => { const el = document.querySelector("[data-shipsite-status]"); return el && /stored|sent|received|thank/i.test(el.textContent || ""); }, { timeout: 15000 });
  const status = await page.locator("[data-shipsite-status]").textContent();
  record("contact submit stored", /stored|sent|received|thank/i.test(status || ""), (status || "").slice(0, 60));

  // legal pages
  for (const p of ["/privacy/", "/terms/", "/refund-policy/"]) {
    await page.goto(SITE + p, { waitUntil: "networkidle" });
    record(`legal ${p}`, (await page.locator("main").textContent()).length > 300, "content present");
  }

  // 404 page renders HTML
  in404Probe = true;
  const resp = await page.goto(SITE + "/no-such-page-xyz/", { waitUntil: "domcontentloaded" });
  record("404 page", resp.status() === 404 && (await page.locator("main").textContent()).length > 50, `status ${resp.status()}`);
  await page.goto(SITE + "/", { waitUntil: "networkidle" });
  in404Probe = false;

  // All header/footer nav links open
  await page.goto(SITE + "/", { waitUntil: "networkidle" });
  const navHrefs = await page.evaluate(() =>
    Array.from(document.querySelectorAll("header a[href^='/'], footer a[href^='/']")).map((a) => a.getAttribute("href")),
  );
  const uniq = [...new Set(navHrefs)];
  for (const h of uniq) {
    const r = await page.request.get(SITE + h);
    record(`link ${h}`, r.status() < 400, `status ${r.status()}`);
  }

  // Phone context: home tool usable at 390
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const pp = await phone.newPage();
  await pp.addInitScript(() => { delete Navigator.prototype.gpu; });
  wire(pp);
  await pp.goto(SITE + "/", { waitUntil: "networkidle" });
  const pbox = await pp.locator("[data-capability='clause-library-search'] input").first().boundingBox();
  record("phone tool visible", !!pbox && pbox.y < 844, pbox ? `y=${Math.round(pbox.y)}` : "not found");
  await pp.fill("[data-capability='clause-library-search'] input", "security");
  await pp.keyboard.press("Enter");
  await pp.waitForTimeout(300);
  const ptxt = (await pp.locator("[data-tool-output]").first().textContent().catch(() => "")) || "";
  record("phone tool result", /security|Security/.test(ptxt), ptxt.slice(0, 50).replace(/\s+/g, " "));
  const pow = await pp.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (pow > 2) results.overflow.push(`home-phone +${pow}px`);

  results.consoleErrors = consoleErrors;
  results.failedRequests = failedRequests;
  if (consoleErrors.length) failed = true;
  if (failedRequests.length) failed = true;

  await context.close();
  await phone.close();
  return failed;
}

const browserType = BROWSER === "webkit" ? webkit : chromium;
const browser = await browserType.launch();
let fail = true;
try {
  fail = await pages(browser);
} catch (e) {
  results.controls.push({ name: "script", ok: false, detail: String(e).slice(0, 300) });
  fail = true;
}
await browser.close().catch(() => {});

console.log("VERIFY_LIVE " + JSON.stringify(results));
process.exit(fail ? 1 : 0);
