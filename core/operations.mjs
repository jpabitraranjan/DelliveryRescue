import { estimate } from "./cost.mjs";
import { draft, fake } from "./demo.mjs";
import { turn, reasons } from "./agent.mjs";

export async function demoPeople() {
  const data = [
    ["Anaya", "en", "Wakefit", "Pune", "Cotton pillow", "When can you come?"],
    [
      "Rohan",
      "hinglish",
      "boAt",
      "Delhi",
      "Earbuds",
      "kab aa sakte hai delivery k liye",
    ],
    ["Kavya", "ta", "Plum", "Chennai", "Face serum", "எப்போது வர முடியும்?"],
    ["Nitin", "hi", "Snitch", "Delhi", "Linen shirt", "ऑर्डर रद्द करना है"],
    ["Anaya", "en", "boAt", "Pune", "Headphones", "I need a person"],
    ["Rohan", "hi", "Wakefit", "Delhi", "Cushion", "कब आ सकते हैं?"],
  ];
  let cases = await Promise.all(
    data.map(async ([name, lang, brand, city, item, msg], i) => {
      let at = Date.now() - (i === 1 ? 26 * 3600000 : (5 + i) * 60000);
      let c = draft(
        name,
        reasons[0],
        lang,
        brand,
        city,
        599 + 100 * i,
        item,
        at,
        "TEAM" + (101 + i),
      );
      c.id = "sample-" + i;
      await turn(c, msg, fake, Date.now() - 120000);
      if (i === 4) await turn(c, "human please", fake, Date.now() - 60000);
      return c;
    }),
  );
  const profiles = [
    ["Maya", "support", ["en", "hinglish"], []],
    ["Anil", "support", ["hi", "hinglish"], []],
    ["Divya", "support", ["ta", "en"], []],
    ["Anaya", "customer", [], [0, 4]],
    ["Rohan", "customer", [], [1, 5]],
    ["Kavya", "customer", [], [2]],
    ["Nitin", "customer", [], [3]],
  ].map(([label, role, languages, idx], i) => ({
    profile: "desk-" + i,
    label,
    role,
    languages,
    orders: idx.map((n) => ({ id: cases[n].id, awb: cases[n].awb })),
  }));
  return { cases, profiles };
}
export function stats(cases, orders, staff) {
  const resolved = cases.filter((c) => c.state === "Resolved");
  const recovered = resolved.filter((c) =>
    ["reattempt", "address_update", "prepaid"].includes(c.outcome),
  );
  const times = resolved
    .map((c) => c.resolved - c.started)
    .sort((a, b) => a - b);
  const n = times.length;
  const count = (list, key) =>
    list.reduce((acc, c) => {
      let k = c[key] || "Other";
      acc[k] = (acc[k] || 0) + 1;
      return acc;
    }, Object.create(null));
  let waiting = cases.filter((c) => c.state === "Needs help");
  return {
    orders: orders.length,
    cost: estimate(cases),
    contacted: cases.filter((c) => c.contacted).length,
    resolved: n,
    open: cases.filter(
      (c) => !["Resolved", "Closed", "Opted out"].includes(c.state),
    ).length,
    replies: cases.filter((c) => c.turns > 0).length,
    rescued: recovered.length,
    median: n
      ? Math.round((times[(n - 1) >> 1] + times[n >> 1]) / 120000)
      : null,
    rate: cases.length
      ? Math.round((100 * recovered.length) / cases.length)
      : null,
    waiting: waiting.length,
    handling: cases.filter((c) => c.state === "Human").length,
    uncovered: waiting.filter(
      (c) => !staff.some((g) => g.languages?.includes(c.lang)),
    ).length,
    cancel: cases.filter((c) => c.cancelRequested).length,
    old: cases.filter(
      (c) => c.aged && !["Resolved", "Closed", "Opted out"].includes(c.state),
    ).length,
    long: cases.filter((c) => c.long).length,
    repeated: cases.filter((c) => c.requests > 1).length,
    reasons: count(orders, "reason"),
    languages: count(orders, "lang"),
    states: count(cases, "state"),
    outcomes: count(
      cases.filter((c) => ["Resolved", "Opted out"].includes(c.state)),
      "outcome",
    ),
    staff: staff.map((g) => ({
      name: g.label,
      languages: g.languages || [],
      active: cases.filter((c) => c.owner === g.id && c.state === "Human")
        .length,
      resolved: resolved.filter((c) => c.owner === g.id).length,
    })),
  };
}
