import { test } from "node:test";
import assert from "node:assert/strict";
import { service } from "../core/service.mjs";
import { database } from "../core/sqlite.mjs";
import { tms } from "../core/tms.mjs";
import { openCase, turn, day, tick } from "../core/agent.mjs";
import { fake, draft } from "../core/demo.mjs";
const event = {
  awb: "TEST12",
  ndr_id: "n",
  reason_code: "CUSTOMER_NOT_REACHABLE",
  customer: { name: "Test", phone: "0000000000" },
  address: { city: "Pune" },
};
const env = {
  DB: database(),
  ENABLE_EVAL: "1",
  DATA_SECRET: crypto.randomUUID(),
};
const call = async (path, data, config = env) =>
  service(
    new Request("https://example.org/api/" + path, {
      headers: { "Content-Type": "application/json" },
      method: data ? "POST" : "GET",
      body: data ? JSON.stringify(data) : undefined,
    }),
    config,
  );
test("hooks gated", async () =>
  assert.equal(
    (await call("eval/conversations", {}, { ...env, ENABLE_EVAL: "0" })).status,
    404,
  ));
test("lost receipt, 429, 500 and successful retry all use one key", async () => {
  let ids = new Set(),
    calls = 0,
    sleeps = [];
  let t = tms(
    "test",
    database(),
    "hash",
    async (url, o) => {
      ids.add(o.headers["Idempotency-Key"]);
      calls++;
      if (calls === 1)
        return new Response("", {
          status: 429,
          headers: { "Retry-After": "7" },
        });
      if (calls === 2) return new Response("", { status: 500 });
      if (calls === 3) throw Error("lost");
      return Response.json({ ok: true });
    },
    async (n) => sleeps.push(n),
  );
  assert.deepEqual(
    await t.write("AWB", { act: "rto", body: { reason: "test" }, key: "once" }),
    { ok: true },
  );
  assert.deepEqual([...ids], ["once"]);
  assert(sleeps.includes(7000));
  assert.equal(calls, 4);
});
test("Sunday and day four rejected, single reminder followed by handoff", async () => {
  let now = Date.parse("2026-12-25T03:00Z"),
    c = openCase(event, now);
  tick(c, now + 1800000);
  tick(c, now + 5400000);
  tick(c, now + 9999999);
  assert.equal(c.state, "Needs help");
  assert.equal(c.events.filter((x) => x.role === "agent").length, 2);
  for (let n of [2, 4]) {
    let a = openCase(event, now);
    await turn(a, day(now, n) + " evening", fake, now);
    assert(!a.pending);
  }
});
test("eval hooks require confirmation, deduplicate replays and isolate key", async (t) => {
  let calls = [];
  t.mock.method(globalThis, "fetch", async (url, opt) => {
    calls.push(opt);
    return Response.json(
      opt.method === "GET"
        ? { data: [event] }
        : { status: "REATTEMPT_SCHEDULED" },
    );
  });
  let x = await (
    await call("eval/conversations", {
      awb: event.awb,
      tms_api_key: "private-test",
    })
  ).json();
  assert(x.messages[0].text);
  let path = "eval/conversations/" + x.conversation_id + "/messages";
  let send = async (text) => (await call(path, { text })).json();
  let now = Date.now(),
    date = day(now, new Date(day(now, 1)).getUTCDay() === 0 ? 2 : 1);
  assert((await send(date + " evening")).messages[0].text.includes(date));
  assert.equal(calls.length, 1);
  assert((await send("Yes")).messages[0].text.includes("scheduled"));
  await send("Yes");
  assert.equal(calls.length, 2);
  assert.equal((await call("cases/" + x.conversation_id)).status, 401);
  assert(
    !JSON.stringify(
      env.DB.prepare("SELECT * FROM cases").bind().all(),
    ).includes("private-test"),
  );
});
test("invalid or unsupported PIN never reaches write-back", async () => {
  let c = openCase({ ...event, reason_code: "ADDRESS_ISSUE" });
  await turn(c, "Flat 4, Homes, near school, 999999", fake);
  assert(!c.pending);
  await turn(c, "yes", fake);
  assert(!c.resolved);
});
test("permanent lost receipts read back the same booking", async () => {
  let keys = [],
    reads = 0;
  let t = tms(
    "test",
    database(),
    "hash",
    async (url, opts) => {
      if (opts.method === "POST") {
        keys.push(opts.headers["Idempotency-Key"]);
        throw Error("lost");
      }
      reads++;
      return Response.json({
        next_attempt: { date: "2026-12-24", slot: "morning" },
      });
    },
    async () => {},
  );
  await t.write("AWB", {
    key: "reuse",
    act: "reattempt",
    body: { date: "2026-12-24", slot: "morning" },
  });
  assert.equal(reads, 1);
  assert.equal(keys.length, 4);
  assert.equal(new Set(keys).size, 1);
});
