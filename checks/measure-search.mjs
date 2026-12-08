// Recompute the clause search offline and compare with what the site promises.
import { searchClauses } from "../lib/clauses.ts";
const checks = [
  { q: "6.1", want: (r) => r.some((c) => c.number.startsWith("6.1")) },
  { q: "gateway", want: (r) => r.length > 0 },
  { q: "网关", want: (r) => r.length > 0 },
  { q: "security", want: (r) => r.length > 0 },
  { q: "zzz-none", want: (r) => r.length === 0 },
];
let ok = true;
for (const c of checks) {
  const r = searchClauses(c.q);
  const pass = c.want(r);
  if (!pass) ok = false;
  console.log("MEASURE " + JSON.stringify({ name: `clause search "${c.q}"`, ok: pass, value: r.length, unit: "results", detail: r.map((x) => x.number).slice(0, 5).join(",") || "none" }));
}
console.log("MEASURE " + JSON.stringify({ name: "clause library size", ok: searchClauses("the").length === 13, value: searchClauses("the").length, unit: "clauses", detail: "copy states thirteen" }));
process.exit(ok ? 0 : 1);
