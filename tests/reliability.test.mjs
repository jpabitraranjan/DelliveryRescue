import { test } from "node:test";
import assert from "node:assert/strict";
import { stop, turn, openCase } from "../core/agent.mjs";
import { service } from "../core/service.mjs";
import { database } from "../core/sqlite.mjs";
import { estimate, rupees } from "../core/cost.mjs";
import { fake } from "../core/demo.mjs";
const now = Date.parse("2026-12-21T04:00Z");
const ndr = (awb = "TEST1", reason_code = "CUSTOMER_NOT_REACHABLE") => ({
  awb,
  ndr_id: "NDR" + awb,
  customer: { preferred_language: "en" },
  brand: "Wakefit",
  address: { city: "Bengaluru" },
  reason_code,
});
function setup(reason) {
  const c = openCase(ndr("QA", reason), now),
    writes = [],
    io = { ...fake, write: async (j) => writes.push(j) };
  return { c, writes, send: (t) => turn(c, t, io, now) };
}
test("natural opt-outs, multilingual messaging requests and landmarks", () => {
  for (const s of [
    "STOP texting me about this order",
    "please stop, I don't want messages",
    "Can you please unsubscribe me?",
    "I want to opt out of WhatsApp",
    "stop messaging me please",
    "Do not contact me again",
    "No more messages",
    "please msg bhejna band karo",
    "कृपया मुझे संदेश भेजना बंद करें",
    "எனக்கு இனி செய்தி அனுப்ப வேண்டாம்",
    "Please stop sending me notifications",
  ])
    assert.equal(stop(s), true, s);
  for (const s of [
    "Near the bus stop",
    "Can you stop by tonight?",
    "stop the delivery",
    "Don’t stop texting me",
    "Do not unsubscribe me",
    "I do not want to opt out",
    "मतलब मैसेज बंद मत करो",
    "please stop at gate 2",
    "The last stop",
    "nonstop delivery",
    "stop mat karo",
    "செய்தி அனுப்புவதை நிறுத்த வேண்டாம்",
  ])
    assert.equal(stop(s), false, s);
});
test("STOP outranks pending return and suppresses all future replies", async () => {
  const { send, c, writes } = setup();
  await send("please cancel");
  await send("Please stop texting me about this order");
  let n = c.events.length;
  await send("yes");
  assert.equal(c.events.length, n);
  assert.deepEqual(
    writes.map((w) => w.act),
    ["opt_out"],
  );
  assert(!c.cancelRequested);
});
test("cancellation alerts are reversible, takeovers and ambiguous questions block automatic returns", async () => {
  for (const negation of [
    "no",
    "don't cancel",
    "cancel mat karo",
    "रद्द मत करो",
    "ரத்து செய்யாதீர்கள்",
    "I changed my mind",
  ]) {
    const { send, c, writes } = setup();
    await send("cancel it");
    assert(c.cancelRequested);
    assert.equal(c.pending.act, "rto");
    await send(negation);
    assert(!c.cancelRequested && !c.pending, negation);
    await send("yes");
    assert.equal(writes.length, 0);
  }
  for (const q of [
    "Is there a cancellation fee?",
    "Ask a human to cancel this",
    "Cancel the delivery slot",
    "What if I cancel?",
  ]) {
    const { send, c, writes } = setup();
    await send(q);
    await send("yes");
    assert.equal(writes.length, 0, q);
    assert.equal(c.state, "Needs help", q);
  }
});
test("payment methods are proposals and a refusal to use them is never an RTO", async () => {
  for (const name of [
    "GPay",
    "Google Pay",
    "PhonePe",
    "Paytm",
    "QR code",
    "card",
    "debit card",
    "फोनपे",
    "கார்டு",
  ]) {
    const { send, c, writes } = setup("COD_NOT_READY");
    await send("Can I pay via " + name + "?");
    assert.equal(c.pending?.act, "prepaid", name);
    assert.equal(writes.length, 0);
    await send("yes");
    assert.deepEqual(
      writes.map((w) => w.act),
      ["prepaid"],
    );
  }
  for (const s of [
    "I don’t want to pay by card",
    "no online payment",
    "already paid via GPay",
    "I lost my card",
  ]) {
    const { send, c } = setup();
    await send(s);
    assert(!c.pending, s);
  }
});
test("numberless addresses retain the street through PIN and landmark follow-ups", async () => {
  for (const parts of [
    ["Shanti Niketan, Indiranagar, near Metro, 560038"],
    ["Shanti Niketan, Indiranagar", "560038", "Metro"],
    ["Shanti Niketan, Indiranagar, near Metro, 999999", "Sorry, 560038"],
  ]) {
    const { send, c, writes } = setup("ADDRESS_ISSUE");
    for (const t of parts) await send(t);
    assert.deepEqual(c.pending?.body, {
      city: "Bengaluru",
      pincode: "560038",
      line1: "Shanti Niketan, Indiranagar",
      landmark: "Metro",
    });
    assert.equal(writes.length, 0);
    await send("yes");
    assert.equal(writes.length, 1);
  }
});
test("flexible scheduling preserves context without treating ambiguous or negated slots as consent", async () => {
  for (const [phrase, slot] of [
    ["tomorow evning", "evening"],
    ["tmrw aftrnoon", "afternoon"],
    ["naalai kaalai vaanga", "morning"],
    ["naalaikku maalai varunga", "evening"],
    ["tomorrow evening would be great", "evening"],
    ["Tomorrow morning please", "morning"],
  ]) {
    const { send, c } = setup();
    await send(phrase);
    assert.equal(c.pending?.body.date, "2026-12-22", phrase);
    assert.equal(c.pending.body.slot, slot);
  }
  const { send, c } = setup();
  await send("tomorrow");
  await send("evening would be great");
  assert.equal(c.pending?.body.slot, "evening");
  await send("not in the evening");
  assert(!c.pending);
  await send("sunddey evening");
  assert(!c.pending);
  const ta = setup();
  await ta.send("vendam");
  assert.equal(ta.c.lang, "ta");
  assert.equal(ta.c.pending?.act, "rto");
  await ta.send("aama");
  assert.equal(ta.writes.length, 1);
});
test("same tenant, city and date allow five independent eval bookings with no local seats or holds", async (t) => {
  const env = {
    DB: database(),
    ENABLE_EVAL: "1",
    DATA_SECRET: crypto.randomUUID(),
  };
  let clock = now;
  t.mock.method(Date, "now", () => (clock += 3000));
  const writes = [];
  t.mock.method(globalThis, "fetch", async (url, req) => {
    if (req.method === "GET")
      return Response.json({
        data: [ndr(new URL(url).searchParams.get("awb"))],
      });
    writes.push({
      body: JSON.parse(req.body),
      key: req.headers["Idempotency-Key"],
    });
    return Response.json({ ok: true });
  });
  async function call(path, body) {
    const res = await service(
      new Request("https://example.org/api/eval/conversations" + path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      }),
      env,
    );
    assert.equal(res.status, 200);
    return res.json();
  }
  for (let i = 0; i < 5; i++) {
    let d = await call("", { awb: "QA" + i, tms_api_key: "tenant-qa" });
    const send = (text) =>
      call("/" + d.conversation_id + "/messages", { text });
    await send("tomorow evning please");
    assert.equal(writes.length, i);
    let receipt = await send("yes");
    assert.match(receipt.messages[0].text, /scheduled/);
    await send("yes");
  }
  assert.equal(writes.length, 5);
  assert.equal(new Set(writes.map((x) => x.key)).size, 5);
  assert(
    writes.every(
      (x) => x.body.date === "2026-12-22" && x.body.slot === "evening",
    ),
  );
  assert.equal(
    env.DB.prepare("SELECT count(*) AS n FROM flags WHERE k GLOB 'seat|*'")
      .bind()
      .first().n,
    0,
  );
});
test("charges all contacted cases and includes reminders and assisted time in the numerator", () => {
  assert.equal(rupees(estimate([]).perRescue), "—");
  const c = {
    contacted: true,
    state: "Resolved",
    outcome: "reattempt",
    turns: 2,
  };
  const x = estimate(
    [c, { ...c, handled: true, reminded: true, outcome: "rto" }],
    {
      template: 1,
      minutes: 4,
      humanMinute: 3,
      modelPerTurn: 0.5,
      infrastructure: 1,
    },
  );
  assert.equal(x.perRescue, 19);
});
test("sync resumes at the last committed page, avoids duplicates and scopes cursors by key", async (t) => {
  const env = {
    DB: database(),
    TMS_KEY: "tenant-a",
    DATA_SECRET: crypto.randomUUID(),
    SYSTEM_JOB: true,
  };
  let clock = now,
    fail = true;
  t.mock.method(Date, "now", () => (clock += 3000));
  let pages = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    const page = Number(new URL(url).searchParams.get("page"));
    pages.push(page);
    if (fail && page === 2) return new Response("", { status: 400 });
    return Response.json({
      data: [ndr("A" + page)],
      next_page: page < 5 ? page + 1 : null,
      total: 5,
    });
  });
  const sync = () =>
    service(
      new Request("https://test/api/sync?mode=live", {
        method: "POST",
        body: "{}",
        headers: { "Content-Type": "application/json" },
      }),
      env,
    );
  assert.equal((await sync()).status, 503);
  fail = false;
  assert.deepEqual(await (await sync()).json(), {
    page: 4,
    next: 5,
    total: 5,
    pages: 3,
  });
  assert.equal((await (await sync()).json()).next, null);
  assert.deepEqual(pages, [1, 2, 2, 3, 4, 5]);
  await sync();
  assert.equal(
    env.DB.prepare("SELECT count(*) n FROM cases").bind().first().n,
    5,
  );
  env.TMS_KEY = "tenant-b";
  await sync();
  assert.deepEqual(pages.slice(-3), [1, 2, 3]);
});
