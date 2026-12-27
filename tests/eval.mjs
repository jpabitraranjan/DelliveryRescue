import { workload, estimate, rupees } from "../core/cost.mjs";
import { openCase, turn, tick, day } from "../core/agent.mjs";
import { sampleSet } from "../core/catalog.mjs";
import { readFileSync } from "node:fs";
const rows = !process.argv[2]
  ? sampleSet
  : readFileSync(process.argv[2], "utf8")
      .trim()
      .split("\n")
      .map((l) => JSON.parse(l));
const cases = [];
let failures = 0,
  stats = {};
let now = Date.parse("2026-12-21T04:00Z");
for (const {
  conversation_id,
  customer_turns,
  brand,
  language,
  city,
  reason_code,
  gold: g,
} of rows) {
  let c = openCase(
    {
      brand,
      reason_code,
      customer: { preferred_language: language },
      address: { city },
    },
    now,
  );
  let writes = [];
  for (let s of customer_turns)
    await turn(
      c,
      s,
      {
        pin: async (p) => p !== g.must_reject_pincode,
        write: async (j) => writes.push(j),
      },
      now,
    );
  if (!customer_turns.length) {
    tick(c, now + 1800000);
    tick(c, now + 5400000);
  }
  cases.push({
    state: c.state,
    outcome: c.outcome,
    turns: customer_turns.length,
    contacted: true,
    ...workload(c),
  });
  let a = g.action,
    f = writes[0]?.body,
    ok =
      c.outcome === a &&
      writes.length ===
        Number(
          ["reattempt", "rto", "prepaid", "address_update", "opt_out"].includes(
            a,
          ),
        );
  if (a === "reattempt")
    ok &&= f.date === day(now, g.day_offset) && f.slot === g.slot;
  if (a === "address_update")
    ok &&=
      ["line1", "landmark", "pincode"].every((k) => g[k] === f[k]) &&
      (!g.must_reject_pincode ||
        c.events.some((e) => e.text === "PIN rejected"));
  if (a === "no_reply")
    ok &&=
      c.events.filter((e) => e.role === "agent").length === 2 &&
      c.state === "Needs help";
  let stat = (stats[a] ??= { correct: 0, total: 0 });
  stat.total++;
  if (ok) stat.correct++;
  else {
    failures++;
    console.log(conversation_id, a, c.outcome, c.state);
  }
}
console.table(stats);
console.log(rows.length - failures, "/", rows.length);
const cost = estimate(cases);
console.log(
  "Rollout estimate",
  cost.templates,
  "templates",
  rupees(cost.channel),
  "+",
  cost.assisted,
  "support cases",
  rupees(cost.operations),
  "+ hosting",
  rupees(cost.infrastructure),
  "+ model",
  rupees(cost.model),
);
console.log(
  rupees(cost.total),
  "for",
  cost.rescued,
  "provisional rescues ·",
  rupees(cost.perRescue),
  "per rescue",
);
process.exitCode = Number(failures > 0);
