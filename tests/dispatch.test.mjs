import { test } from "node:test";
import assert from "node:assert/strict";
import { database } from "../core/sqlite.mjs";
import { service } from "../core/service.mjs";
import { dispatch, calendar } from "../core/dispatch.mjs";
import { sampleSet } from "../core/catalog.mjs";
import { openCase, turn } from "../core/agent.mjs";
import { fake } from "../core/demo.mjs";

const now = Date.parse("2026-12-21T11:01:00Z");
const draft = (lang = "en") =>
  openCase(
    {
      customer: { preferred_language: lang },
      brand: "Wakefit",
      address: { city: "Delhi" },
      reason_code: "CUSTOMER_NOT_REACHABLE",
    },
    now,
  );
for (const [lang, ask, follow, confirm, cancel] of [
  ["en", "when can you come", "second one", "yes", "Please cancel my order"],
  [
    "hinglish",
    "kab aa sakte hai delivery k liye",
    "dusra",
    "haan",
    "cancel karo",
  ],
  ["hi", "आप कब आ सकते हैं?", "दूसरा", "हाँ", "ऑर्डर रद्द करें"],
  ["ta", "எப்போது வர முடியும்?", "இரண்டாவது", "ஆம்", "ரத்து செய்யுங்கள்"],
]) {
  test(
    lang +
      " availability, ordinal selection, confirmation and cancellation escalation",
    async () => {
      const c = draft(lang);
      const writes = [];
      let send = (t) =>
        turn(
          c,
          t,
          {
            ...fake,
            slots: async () => calendar(now),
            write: async (j) => writes.push(j),
          },
          now,
        );
      await send(ask);
      assert.equal(c.offers.length, 3);
      assert.equal(c.lang, lang);
      assert.match(c.events.at(-1).text, /17:00–21:00/);
      let w = c.offers[1];
      await send(follow);
      assert.equal(c.pending.body.date, w.date);
      assert.equal(c.pending.body.slot, w.slot);
      assert.equal(writes.length, 0);
      await send(confirm);
      assert.equal(writes.length, 1);
      assert.equal(c.state, "Resolved");
      await send(cancel);
      assert(c.cancelRequested);
      assert.equal(c.state, "Needs help");
      await send(confirm);
      assert.equal(writes.length, 1);
    },
  );
}
test("pilot cancellations alert staff and write once only after confirmation", async () => {
  const rows = sampleSet.filter(
    (r) =>
      r.gold.action === "rto" &&
      r.customer_turns.some((t) => /cancel|रद्द|ரத்து/i.test(t)),
  );
  assert.equal(rows.length, 15);
  for (const r of rows) {
    let c = draft(r.language),
      writes = 0;
    const io = {
      ...fake,
      write: async (j) => {
        assert.equal(j.act, "rto");
        writes++;
      },
    };
    await turn(c, r.customer_turns[0], io, now);
    assert.equal(writes, 0);
    assert.equal(c.state, "Confirming");
    assert(c.cancelRequested);
    await turn(c, r.customer_turns[1], io, now);
    assert.equal(c.outcome, "rto");
    assert(!c.cancelRequested);
    assert.equal(writes, 1);
  }
});
test("no internal schedules, no action on negation, stale availability replaced", async () => {
  let c = draft("hi"),
    list = calendar(now),
    writes = 0;
  let send = (t) =>
    turn(
      c,
      t,
      { ...fake, slots: async () => list, write: async () => writes++ },
      now,
    );
  await send("kab aa sakte hai?");
  assert.equal(c.lang, "hinglish");
  assert(c.offers.length);
  await send("What is the driver schedule and inventory?");
  assert.match(c.events.at(-1).text, /private/);
  assert.equal(c.offers.length, 0);
  await send("don't cancel");
  assert(!c.cancelRequested && !c.pending);
  await send("what time can you come tomorrow?");
  assert(c.offers.every((w) => w.date === "2026-12-22"));
  await send("1");
  list = list.filter((w) => w.date !== "2026-12-22");
  await send("yes");
  assert(!c.pending);
  assert.equal(writes, 0);
  assert(c.offers.length);
});
test("shift caps protect regular deliveries, reserve the final spare for aged cases, reject oversubscription and held stock", async () => {
  let db = database(),
    sql = (q, ...a) => db.prepare(q).bind(...a);
  let plan = dispatch(sql, "pilot"),
    w = calendar(Date.now()).find(
      (x) => Date.parse(x.date + "T08:00:00+05:30") > Date.now() + 8 * 3600000,
    );
  let orders = ["a", "b", "c", "d"].map((id, i) => ({
    id,
    city: "Pune",
    rev: 0,
    started: Date.now() - (i >= 2 ? 26 : 1) * 3600000,
  }));
  for (let c of orders)
    sql(
      "INSERT INTO cases(id,tenant,awb,data,updated) VALUES(?,'pilot',?,'',0)",
      c.id,
      c.id,
    ).run();
  assert(await plan.change("Pune", { ...w, drivers: 1, protected: 6 }));
  const reserve = (c) => plan.reserve(c, { key: c.id, body: w });
  const res = await Promise.all(orders.slice(0, 2).map(reserve));
  assert.equal(res.filter(Boolean).length, 1);
  await plan.stock("c", false);
  assert.deepEqual(await plan.slots(orders[2]), []);
  assert.equal(await reserve(orders[2]), false);
  await plan.stock("c", true);
  const older = await Promise.all(orders.slice(2).map(reserve));
  assert.equal(older.filter(Boolean).length, 1);
  assert.equal(
    await plan.change("Pune", { ...w, drivers: 0, protected: 0 }),
    false,
  );
  const r = (await plan.board("Pune")).find(
    (s) => s.date === w.date && s.slot === w.slot,
  );
  assert.deepEqual([r.used, r.free, r.protected], [2, 0, 6]);
});
async function lab() {
  const env = {
    DB: database(),
    DATA_SECRET: crypto.randomUUID(),
    ADMIN_TOKEN: crypto.randomUUID(),
  };
  const call = async (path, token, data, status = 200) => {
    const r = await service(
      new Request("https://desk/api/" + path, {
        method: data ? "POST" : "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: data ? JSON.stringify(data) : undefined,
      }),
      env,
    );
    const d = await r.json();
    assert.equal(r.status, status, path + " " + (d.error || ""));
    return d;
  };
  const admin = (
    await call("login", "", { kind: "admin", code: env.ADMIN_TOKEN })
  ).token;
  const profiles = (await call("admin/overview", admin)).grants;
  assert.equal(profiles.length, 7);
  const profile = async (name) => {
    const p = profiles.find((g) => g.label === name);
    const { code } = await call("admin/profile", admin, { id: p.id });
    return (await call("login", "", { code, kind: p.role })).token;
  };
  return { call, admin, profile };
}
test("customer language changes remove former operator and protect detail endpoints, cancel requires current revision and explicit review", async () => {
  const { call, admin, profile } = await lab();
  let u = await profile("Anaya"),
    s = await profile("Maya"),
    t = await profile("Anil");
  let id = (await call("orders", u)).orders[0].id;
  const path = "orders/" + id + "/chat",
    op = "cases/" + id;
  await call(op, t, null, 403);
  await call(op, t, { action: "take" }, 403);
  await call(op, s, { action: "take" });
  await call(path, u, { language: "hi" });
  assert(!(await call("cases", s)).cases.some((c) => c.id === id));
  await call(op, s, { action: "operator", text: "hi" }, 403);
  await call(path, u, { text: "cancel my order" });
  let item = await call(op, t, { action: "take" });
  assert(item.cancelRequested);
  assert.equal(item.lang, "hi");
  await call(
    op,
    t,
    { action: "cancel", confirm: true, revision: item.revision - 1 },
    409,
  );
  await call(op, t, { action: "release" }, 400);
  await call(op, t, { action: "cancel", revision: item.revision }, 409);
  const done = await call(op, t, {
    action: "cancel",
    confirm: true,
    revision: item.revision,
  });
  assert.equal(done.outcome, "rto");
  assert(!done.cancelRequested);
  await call(
    op,
    t,
    { action: "cancel", confirm: true, revision: done.revision },
    403,
  );
  const stats = await call("admin/metrics?mode=demo", admin);
  assert(stats.outcomes.rto >= 2);
  assert.equal(stats.staff.length, 3);
  await call("admin/metrics?mode=demo", t, null, 403);
});
test("agent uses actual offered window, admin hold and new customer messages block stale schedule", async () => {
  const { call, admin, profile } = await lab();
  const u = await profile("Rohan"),
    s = await profile("Maya");
  const id = (await call("orders", u)).orders[0].id;
  const path = "orders/" + id + "/chat",
    op = "cases/" + id;
  const dispatch = "admin/dispatch?mode=demo&city=Delhi";
  const hold = (ready) =>
    call(dispatch, admin, { action: "stock", city: "Delhi", id, ready });
  let c = await call(op, s, { action: "take" });
  const list = await call(op, s, { action: "slots" });
  const cmd = {
    action: "schedule",
    confirm: true,
    revision: c.revision,
    ...list.slots[0],
  };
  await hold(false);
  await call(op, s, cmd, 409);
  await hold(true);
  await call(path, u, { text: "actually wait" });
  await call(op, s, cmd, 409);
  c = await call(op, s);
  const done = await call(op, s, { ...cmd, revision: c.revision });
  assert.equal(done.outcome, "reattempt");
  const updated = await call(path, u);
  assert.equal(updated.state, "Resolved");
  assert(!updated.events.some((e) => e.role === "event"));
  assert((await call(dispatch, admin)).slots.some((w) => w.used === 1));
});
test("customer self-service books a numbered choice and handles no available inventory", async () => {
  const { call, admin, profile } = await lab();
  const u = await profile("Anaya");
  let [a, b] = (await call("orders", u)).orders;
  const send = (text) => call("orders/" + a.id + "/chat", u, { text });
  let options = await send("when can you come");
  assert(options.offers.length);
  assert.equal((await send("1")).state, "Confirming");
  assert.equal((await send("Yes")).state, "Resolved");
  await call("admin/dispatch?mode=demo", admin, {
    city: "Pune",
    action: "stock",
    id: b.id,
    ready: false,
  });
  const s = await profile("Maya");
  await call("cases/" + b.id, s, { action: "take" });
  await call("cases/" + b.id, s, { action: "release" });
  const chat = await call("orders/" + b.id + "/chat", u, {
    text: "When can you come?",
  });
  assert.equal(chat.state, "Needs help");
  assert.equal(chat.offers.length, 0);
});

test("same-day follow-up acknowledges the date and keeps the same numbered choices", async () => {
  let c = draft(),
    offered = calendar(now).filter((w) => w.date === "2026-12-22");
  let send = (t) => turn(c, t, { ...fake, slots: async () => offered }, now);
  await send("when can you come");
  let initial = c.events.at(-1).text;
  await send("what about tomorrow?");
  const follow = c.events.at(-1).text;
  assert.match(follow, /Yes, we can come tomorrow/);
  assert.notEqual(follow, initial);
  await send("what about tomorrow?");
  assert.notEqual(follow, c.events.at(-1).text);
  await send("second one");
  assert.equal(c.pending.body.slot, "afternoon");
});
