// Server-only settlement of product trial tasks ("trial_task" measurement).
//
// Contract (measurement policy for this site, project prj_f7e29e40-a1c):
//   • One trial_task row per logical job, written into the existing
//     shipsite_events table by the server only. A browser may never write
//     one (backend/api.mjs keeps "trial_task" in WORKER_ONLY_EVENTS).
//   • Row id: "evs_" + the first 16 lowercase hex characters of the SHA-256
//     of the UTF-8 JSON array ["trial_task", projectId, stableJobId], so a
//     replay of the same job settles to the same id and INSERT OR IGNORE
//     keeps the first truthful record (a retry or duplicate callback is a
//     no-op, never a second row).
//   • Fields recorded in props, each from server evidence only, unknown → null:
//       access      "free" | "paid" — from the entitlement actually reserved
//                   for the job (paid plans and purchased packs alike), never
//                   inferred from the lane, a page claim, the price or the
//                   visitor's current plan.
//       outcome     "ok" only when the job delivered something usable;
//                   "error" otherwise.
//       cost_micros actual total cost in USD millionths including retries.
//       allowance   the free limit per 30 days the policy grants, when the
//                   job ran against one.
//       hit         1 once an account reaches that free limit, else 0.
//       covered_from  ISO timestamp only for measurement that has been
//                   continuous and complete under this policy since that
//                   instant; never back-dated over a gap.
//   • The owner's own runs, acceptance samples, probes and tests are never
//     settled as visitor jobs (isMeasurementSubject).
//
// This site's clause-search tool runs entirely in the visitor's browser
// (device work) and its completion reporting is client-side only, which is
// not reliable server evidence — so nothing on this site settles a
// trial_task today and no rows are invented (see the module's callers: none,
// by decision). The helper is the one settlement path a future server-side
// job must use.

export const TRIAL_TASK_EVENT = "trial_task";

/** "evs_" + first 16 lowercase hex of SHA-256(["trial_task", projectId, stableJobId]). */
export async function trialTaskEventId(projectId, stableJobId) {
  const payload = JSON.stringify([TRIAL_TASK_EVENT, String(projectId), String(stableJobId)]);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(payload));
  const hex = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  return "evs_" + hex.slice(0, 16);
}

const SUBJECT_EXCLUSION_RE = /(owner|sample|probe|test|qa|bench|demo)/i;

/** Owner runs, acceptance samples, probes and tests are never settled as visitor jobs.
 * An absent subject is the ordinary visitor case and settles; only an explicit
 * subject the exclusion pattern matches is refused. */
export function isMeasurementSubject(subject) {
  const value = String(subject ?? "").trim();
  if (!value) return true;
  return !SUBJECT_EXCLUSION_RE.test(value);
}

function cleanAccess(value) {
  const access = String(value ?? "").trim().toLowerCase();
  return access === "free" || access === "paid" ? access : null;
}

function cleanOutcome(value) {
  const outcome = String(value ?? "").trim().toLowerCase();
  return outcome === "ok" || outcome === "error" ? outcome : null;
}

function cleanCount(value) {
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? Math.round(n) : null;
}

function cleanHit(value) {
  if (value === 1 || value === true) return 1;
  if (value === 0 || value === false) return 0;
  return null;
}

function cleanIso(value) {
  const text = String(value ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/.test(text)) return null;
  const time = Date.parse(text);
  return Number.isFinite(time) ? text : null;
}

/**
 * Settle one logical job. Every measured field comes from the caller's
 * server-side evidence; anything the server cannot prove is passed as
 * undefined/null and stored as null. Returns { written, id, reason }:
 * written=false for an excluded subject or a replay already on record.
 */
export async function settleTrialTask(env, job) {
  const projectId = String(env?.SHIPSITE_PROJECT_ID ?? "");
  const stableJobId = String(job?.stableJobId ?? "").trim();
  if (!projectId || !stableJobId) return { written: false, id: null, reason: "missing_project_or_job_id" };
  if (!isMeasurementSubject(job.subject)) return { written: false, id: null, reason: "excluded_subject" };

  const id = await trialTaskEventId(projectId, stableJobId);
  const props = {
    job_id: stableJobId,
    access: cleanAccess(job.access),
    outcome: cleanOutcome(job.outcome),
    cost_micros: cleanCount(job.costMicros),
    allowance: cleanCount(job.allowance),
    hit: cleanHit(job.hit),
    covered_from: cleanIso(job.coveredFrom),
  };
  const path = String(job.path ?? "/").startsWith("/") ? String(job.path).slice(0, 256) : "/";
  const occurredAt = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
  try {
    const result = await env.DB.prepare(
      "INSERT OR IGNORE INTO shipsite_events (id, name, path, props, occurred_at, sid) VALUES (?, ?, ?, ?, ?, ?)"
    ).bind(id, TRIAL_TASK_EVENT, path, JSON.stringify(props), occurredAt, "").run();
    // D1 reports changes: 0 when INSERT OR IGNORE skipped a row already on
    // record — a replay of the same logical job is a no-op, first row kept.
    const changes = Number(result?.meta?.changes ?? NaN);
    const ignored = Number.isFinite(changes) ? changes === 0 : result?.ignored === true;
    if (ignored) return { written: false, id, reason: "already_settled" };
  } catch (error) {
    console.warn(`trial-task-settlement-failed: ${error?.message ?? error}`);
    return { written: false, id, reason: "write_failed" };
  }
  return { written: true, id, reason: "settled" };
}
