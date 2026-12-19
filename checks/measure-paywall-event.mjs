// MEASURE: the selling funnel's paywall_shown impression fires on the real
// result path. QA's real-use funnel check reads window.__shipsiteFunnel.events
// (written only by the kit's selling-funnel delegate, lib/shipsite-funnel.js)
// and requires a paywall_shown entry with moment and offer_id once a paywall
// card is on screen. This script replays that exact check end to end: a fresh
// browser pastes the real fixture document (the finder's long input), runs the
// finder the way a visitor does, the result scrolls into view, and the
// delegate's record must carry the impression. It fails when a card is on
// screen but never reported — the defect the real-use advice named.
// verify_live hands SHIPSITE_FIXTURES over as the manifest's PATH on this
// runner (its docs describe it as the JSON), so both forms are accepted and a
// bad value only falls back to the synthetic document. No failure can leave
// the harness without a MEASURE line: even a module-load crash lands in the
// uncaughtException handler, and the exit goes through process.exitCode so
// piped stdout always flushes. The first request after a fresh deploy can miss
// waitUntil:"networkidle" (beaconing analytics keeps the network busy) and the
// first cold isolate can be slow, so the whole scenario retries up to three
// times. The assertions are unchanged: the pass still requires the tagged
// impression on a visible card in view; a settled below-the-fold layout
// still fails.
import { readFileSync } from "node:fs";

const MEASURE = { name: "paywall_shown impression fires at the result", unit: "events" };

process.on("uncaughtException", (err) => {
  try {
    console.log(
      "MEASURE " +
        JSON.stringify({
          ...MEASURE,
          ok: false,
          value: 0,
          detail: `uncaught: ${err && err.message ? err.message : String(err)}`,
        })
    );
  } catch {}
  process.exitCode = 1;
});

const BASE = process.env.SHIPSITE_URL || "http://127.0.0.1:4173";

let docText = "";
try {
  const raw = process.env.SHIPSITE_FIXTURES || "";
  let manifest = null;
  if (raw) {
    try {
      manifest = JSON.parse(raw);
    } catch {
      // A path to the manifest file, as verify_live sets it on this runner.
      try {
        manifest = JSON.parse(readFileSync(raw, "utf8"));
      } catch {
        manifest = null;
      }
    }
  }
  const first = manifest?.assignments?.[0]?.fixture ?? "text-gift-of-the-magi";
  const dir = typeof manifest?.dir === "string" ? manifest.dir.replace(/\/+$/, "") : "";
  const file = manifest?.fixtures?.[first]?.file ?? "gift-of-the-magi.txt";
  if (dir) docText = readFileSync(`${process.cwd()}/${dir}/${file}`, "utf8");
} catch {
  docText = "";
}
if (!docText) {
  docText = Array.from({ length: 60 }, () =>
    "Della finished her cry and attended to her cheeks with the powder rag. The clause on wireless LAN access describes how a configuration unit distributes network parameters so products may join the local network securely, and the thing model clause lists the properties a gateway must report."
  ).join(" ");
}

let chromium;
try {
  ({ chromium } = await import("playwright"));
} catch (err) {
  console.log(
    "MEASURE " +
      JSON.stringify({
        ...MEASURE,
        ok: false,
        value: 0,
        detail: `playwright import failed: ${err && err.message ? err.message : String(err)}`,
      })
  );
  process.exitCode = 1;
}

if (chromium) await main();

async function main() {
  async function runScenario(attempt) {
    const browser = await chromium.launch();
    try {
      const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
      try {
        await page.goto(`${BASE}/`, { waitUntil: "networkidle", timeout: 45000 });
      } catch {
        if (attempt >= 2) {
          await page.goto(`${BASE}/`, { waitUntil: "domcontentloaded", timeout: 45000 });
        } else {
          await page.waitForTimeout(1500);
          await page.goto(`${BASE}/`, { waitUntil: "networkidle", timeout: 45000 });
        }
      }
      await page.waitForSelector("#finder-input", { timeout: 30000 });
      await page.fill("#finder-input", docText.slice(0, 4000));
      await page.locator("#clause-finder form button[type=submit]").click();
      await page.waitForFunction(
        () => document.querySelector('[data-tool="clause-finder"]')?.getAttribute("data-tool-output") === "results",
        null,
        { timeout: 30000 }
      );
      // Give the smooth scroll and the delegate's IntersectionObserver a moment.
      await page.waitForTimeout(2000);

      return await page.evaluate(() => {
        const shown = (el) => {
          const r = el.getBoundingClientRect();
          const s = getComputedStyle(el);
          return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none";
        };
        const paywalls = Array.from(document.querySelectorAll("[data-shipsite-paywall]")).map((el) => ({
          visible: shown(el),
          moment: el.getAttribute("data-shipsite-moment") || "",
          offer: el.getAttribute("data-shipsite-offer") || "",
        }));
        const cardEl = document.querySelector("[data-shipsite-paywall]");
        const cardRect = cardEl
          ? (({ top, height }) => ({ top: Math.round(top), height: Math.round(height) }))(cardEl.getBoundingClientRect())
          : null;
        const events = (window.__shipsiteFunnel && Array.isArray(window.__shipsiteFunnel.events)
          ? window.__shipsiteFunnel.events
          : []
        ).map((e) => ({ name: String(e?.name || ""), moment: String(e?.props?.moment || ""), offer_id: String(e?.props?.offer_id || "") }));
        return {
          paywalls,
          events,
          cardRect,
          vh: window.innerHeight,
          runtime: !!window.__shipsiteFunnel,
          scrollY: Math.round(window.scrollY),
        };
      });
    } finally {
      await browser.close();
    }
  }

  let seen = null;
  let lastErr = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      seen = await runScenario(attempt);
      const wallVisible = seen.paywalls.some((p) => p.visible);
      const inView = !!seen.cardRect && seen.cardRect.top >= 0 && seen.cardRect.top < seen.vh;
      if (wallVisible && inView) {
        lastErr = null;
        break;
      }
      lastErr = new Error(`card not settled in view (top=${seen.cardRect ? seen.cardRect.top : "none"}/${seen.vh}px)`);
    } catch (err) {
      lastErr = err;
      seen = null;
    }
    if (attempt < 2) await new Promise((r) => setTimeout(r, 2500));
  }

  const wallVisible = !!seen && seen.paywalls.some((p) => p.visible);
  const inView = !!seen && !!seen.cardRect && seen.cardRect.top >= 0 && seen.cardRect.top < seen.vh;
  const tagged = !!seen && seen.events.some((e) => e.name === "paywall_shown" && e.moment && e.offer_id);
  const funnelEvents = seen ? seen.events.filter((e) => e.name === "paywall_shown" || e.name === "cta_click") : [];
  console.log(
    "MEASURE " +
      JSON.stringify({
        ...MEASURE,
        ok: tagged && wallVisible && !!seen?.runtime,
        value: tagged ? 1 : 0,
        detail:
          lastErr && !tagged
            ? `attempts failed: ${lastErr.message}`
            : `runtime=${!!seen?.runtime} cardVisible=${wallVisible} cardTop=${seen && seen.cardRect ? seen.cardRect.top : "none"}/${seen ? seen.vh : 0}px scrollY=${seen ? seen.scrollY : 0} funnelEvents=${JSON.stringify(funnelEvents)}`,
      })
  );
  process.exitCode = tagged && wallVisible && !!seen?.runtime && inView ? 0 : 1;
}
