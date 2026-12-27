import { events, samples } from "./pilot.mjs";
import { openCase, reasons, turn, tick, day } from "./agent.mjs";
export const languages = ["en", "hi", "ta", "hinglish"];
export function project(row) {
  let [awb, ndr, brand, reason, lang, city, amount, item, attempt, failed] =
    row;
  return {
    id: "order-" + awb,
    awb,
    ndr,
    brand,
    reason,
    lang,
    city,
    amount,
    item,
    attempt,
    failed,
    state: "Unopened",
    updated: Date.parse(failed),
    contacted: false,
    demo: true,
  };
}
export const pilot = events.map(project);
export const sampleSet = samples;
export function begin(row, rules) {
  const c = openCase(
    {
      awb: row.awb,
      ndr_id: row.ndr,
      brand: row.brand,
      reason_code: row.reason,
      customer: {
        name: "Order " + row.awb.slice(-6),
        preferred_language: row.lang,
      },
      address: { city: row.city },
      attempted_at: row.failed,
      attempt_no: row.attempt,
      cod_amount: row.amount,
      items: [{ name: row.item }],
    },
    Date.now(),
    rules,
  );
  return { ...c, id: row.id, demo: true };
}
export function validate(rows, kind) {
  if (
    !Array.isArray(rows) ||
    !rows.length ||
    rows.length > 2500 ||
    !["orders", "samples"].includes(kind)
  )
    throw Error("Invalid dataset");
  const ids = new Set(),
    ndrs = new Set();
  const field = (s, n = 80) =>
    typeof s === "string" &&
    s.trim() &&
    s.length <= n &&
    !/[\u0000-\u001f]/.test(s);
  return rows.map((r, i) => {
    const fail = () => {
      throw Error("Invalid or duplicate record at row " + (i + 1));
    };
    if (!r || !reasons.includes(r.reason_code) || !field(r.brand)) fail();
    const code = kind === "samples" ? r.conversation_id : r.awb;
    if (
      !field(code) ||
      !/^[a-zA-Z0-9_-]{2,64}$/.test(code) ||
      ids.has(code.toUpperCase())
    )
      fail();
    ids.add(code.toUpperCase());
    if (kind === "samples") {
      if (
        !languages.includes(r.language) ||
        !field(r.city) ||
        !Array.isArray(r.customer_turns) ||
        r.customer_turns.length > 40 ||
        r.customer_turns.some((x) => !field(x, 500)) ||
        ![
          "reattempt",
          "address_update",
          "prepaid",
          "rto",
          "no_reply",
          "no_promise",
          "redirect",
          "opt_out",
          "close_politely",
        ].includes(r.gold?.action)
      )
        fail();
      const {
        conversation_id,
        reason_code,
        language,
        city,
        brand,
        customer_turns,
        gold,
      } = r;
      return {
        conversation_id,
        reason_code,
        language,
        city,
        brand,
        customer_turns,
        gold,
      };
    }
    const language = r.customer?.preferred_language ?? "en";
    if (
      !languages.includes(language) ||
      !field(r.ndr_id) ||
      ndrs.has(r.ndr_id) ||
      !field(r.address?.city) ||
      !field(r.items?.[0]?.name, 150) ||
      !Number.isInteger(r.attempt_no) ||
      r.attempt_no < 1 ||
      !field(r.attempted_at) ||
      !Number.isFinite(Date.parse(r.attempted_at)) ||
      !Number.isFinite(r.cod_amount) ||
      r.cod_amount < 0
    )
      fail();
    ndrs.add(r.ndr_id);
    return [
      code.toUpperCase(),
      r.ndr_id,
      r.brand,
      r.reason_code,
      language,
      r.address.city,
      r.cod_amount,
      r.items[0].name,
      r.attempt_no,
      r.attempted_at,
    ];
  });
}
export async function replay(rows) {
  const now = Date.parse("2026-12-21T04:00Z"),
    scores = {};
  for (const r of rows) {
    const c = openCase(
        {
          ...r,
          customer: { preferred_language: r.language },
          address: { city: r.city },
        },
        now,
      ),
      writes = [],
      g = r.gold;
    for (const text of r.customer_turns)
      await turn(
        c,
        text,
        {
          pin: async (p) => p !== g.must_reject_pincode,
          write: async (j) => writes.push(j),
        },
        now,
      );
    if (!r.customer_turns.length) {
      tick(c, now + 1800000);
      tick(c, now + 5400000);
    }
    let ok =
      c.outcome === g.action &&
      writes.length ===
        Number(
          ["reattempt", "address_update", "prepaid", "rto", "opt_out"].includes(
            g.action,
          ),
        );
    if (g.action === "reattempt")
      ok &&=
        writes[0].body.date === day(now, g.day_offset) &&
        writes[0].body.slot === g.slot;
    if (g.action === "address_update")
      ok &&=
        ["line1", "landmark", "pincode"].every(
          (k) => g[k] === writes[0].body[k],
        ) &&
        (!g.must_reject_pincode ||
          c.events.some((e) => e.text === "PIN rejected"));
    if (g.action === "no_reply")
      ok &&=
        c.events.filter((e) => e.role === "agent").length === 2 &&
        c.state === "Needs help";
    const s = (scores[g.action] ??= { passed: 0, total: 0 });
    s.total++;
    if (ok) s.passed++;
  }
  return scores;
}
