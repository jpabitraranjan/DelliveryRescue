import test from "node:test";
import assert from "node:assert/strict";
import { database } from "../core/sqlite.mjs";
import { service } from "../core/service.mjs";
import { events, samples } from "../core/pilot.mjs";
import { openCase, turn } from "../core/agent.mjs";
import { fake } from "../core/demo.mjs";
import { replay } from "../core/catalog.mjs";
const env = {
  DB: database(),
  DATA_SECRET: crypto.randomUUID(),
  ADMIN_TOKEN: crypto.randomUUID(),
};
async function req(path, body, token, status = 200) {
  const res = await service(
    new Request("https://test/api/" + path, {
      method: body ? "POST" : "GET",
      body: body ? JSON.stringify(body) : undefined,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: "Bearer " + token } : {}),
      },
    }),
    env,
  );
  const d = await res.json();
  assert.equal(
    res.status,
    status,
    path + " " + (d.error || "unexpected success"),
  );
  return d;
}
const login = async (kind, code, awb) =>
  (await req("login", { kind, code, awb })).token;
const admin = await login("admin", env.ADMIN_TOKEN);
const mint = (role, awbs = [], mode = "pilot") =>
  req(
    "admin/grants?mode=" + mode,
    { label: "testing", role, awbs, languages: ["en", "hi", "ta", "hinglish"] },
    admin,
    201,
  );
const [a, b, c] = events.map((e) => e[0]);
test("no implicit operator, no customer link bypass, no self-assigned roles", async () => {
  await req("cases", null, null, 401);
  await req("login", { kind: "admin", owner: true }, null, 401);
  await req("login", { kind: "order", awb: a }, null, 401);
  await req("chat/" + "a".repeat(64), null, null, 401);
  await req("cases", null, admin, 403);
  const card = await mint("order", [a]);
  await req("login", { kind: "order", awb: b, code: card.token }, null, 401);
  await req("login", { kind: "support", code: card.token }, null, 401);
  const u = await login("order", card.token, a);
  await req("orders/order-" + b + "/chat", null, u, 403);
  await req(
    "orders/order-" + a + "/chat",
    { action: "take", text: "test" },
    u,
    403,
  );
  await req("cases", null, u, 403);
  await req("admin/overview", null, u, 403);
  await req("admin/datasets", {}, u, 403);
  await req("login", { kind: "admin" }, u, 403);
  await req("admin/revoke", { id: card.id }, admin);
  await req("orders", null, u, 401);
});
test("account, repeated human requests, long chats, takeover ownership, STOP and logout", async () => {
  const account = await mint("customer", [a, b]);
  const u = await login("customer", account.token);
  let rows = (await req("orders", null, u)).orders;
  assert.deepEqual(
    rows.map((x) => x.awb),
    [a, b],
  );
  const path = "orders/" + rows[1].id + "/chat";
  await req("orders/order-" + c + "/chat", null, u, 403);
  const s = await login("support", (await mint("support")).token);
  const s2 = await login("support", (await mint("support")).token);
  const post = (text) => req(path, { text }, u);
  let w = await req(path, null, u);
  assert(!w.job && !w.key && !w.awb && !w.name);
  await post("please call a human");
  await post("इंसान से बात करनी है");
  for (let i = 0; i < 4; i++) await post("Hello?");
  let list = (await req("cases", null, s)).cases;
  const ticket = list.find((x) => x.id === rows[1].id);
  assert.equal(ticket.requests, 2);
  assert(ticket.long);
  assert.equal(ticket.state, "Needs help");
  let p = "cases/" + ticket.id;
  await req(p, { action: "operator", text: "Hello" }, s, 403);
  await req(p, { action: "customer", text: "yes" }, s, 403);
  await req(p, { action: "link" }, s, 403);
  await req("admin/datasets", {}, s, 403);
  await req("orders", null, s, 403);
  await req(path, null, s, 403);
  const t = await req(p, { action: "take" }, s);
  assert(
    !t.awb && !t.city && !t.amount && !t.phoneHash && !t.key && !t.pending,
  );
  await req(p, { action: "take" }, s2, 409);
  await req(p, { action: "operator", text: "Oops" }, s2, 403);
  await req(p, { action: "operator", text: "Hello" }, s);
  assert.equal((await post("tomorrow evening")).events.at(-1).role, "customer");
  let stopped = await post("STOP");
  assert.equal(stopped.state, "Opted out");
  await req(p, { action: "operator", text: "late" }, s);
  assert.equal((await post("Hello")).events.length, stopped.events.length);
  await req("logout", {}, s);
  await req("cases", null, s, 401);
});
test("2,000 event catalogue, 300 sample replays and isolated imports", async () => {
  assert.equal((await req("admin/orders", null, admin)).orders.length, 2000);
  let scores = await req("admin/replay", { id: "samples" }, admin);
  assert.equal(
    Object.values(scores).reduce((a, b) => a + b.passed, 0),
    285,
  );
  assert.deepEqual(scores.rto, { passed: 11, total: 26 }); // 15 explicit cancellations now require staff review.
  const record = {
    awb: a,
    ndr_id: "N01",
    brand: "Brand",
    reason_code: "ADDRESS_ISSUE",
    address: { city: "City" },
    attempted_at: new Date().toISOString(),
    items: [{ name: "Item" }],
    customer: { preferred_language: "en" },
    attempt_no: 1,
    cod_amount: 100,
  };
  const upload = (rows, status = 201) =>
    req(
      "admin/datasets",
      { kind: "orders", name: "source", rows },
      admin,
      status,
    );
  await upload([record, record], 400);
  let file = await upload([record]);
  assert.equal(file.id, (await upload([record])).id);
  const cust = await login(
    "order",
    (await mint("order", [a], file.id)).token,
    a,
  );
  const row = (await req("orders", null, cust)).orders[0];
  assert.equal(row.brand, "Brand");
  await req("orders/" + row.id + "/chat", null, cust);
  await req("orders/order-" + a + "/chat", null, cust, 403);
  let support = await login(
    "support",
    (await mint("support", [], file.id)).token,
  );
  assert.equal((await req("cases?mode=pilot", null, support)).cases.length, 1);
  assert.equal(
    (
      await req(
        "admin/datasets",
        { name: "samples", rows: samples, kind: "samples" },
        admin,
        201,
      )
    ).count,
    300,
  );
});
const now = Date.parse("2026-12-21T10:30Z");
for (const [language, times, month, no, number, sunday, unknown] of [
  [
    "en",
    "day after tomorrow at 3 pm",
    "23 Dec afternoon",
    "No",
    "24",
    "Sunday",
    "sunddey evening",
  ],
  [
    "hinglish",
    "parso 3 baje",
    "23 dec dopahar",
    "No",
    "24",
    "ravivar",
    "reviver sham",
  ],
  [
    "hi",
    "परसों ३ बजे",
    "२३ दिसंबर दोपहर",
    "नहीं",
    "२४",
    "रविवार",
    "रविवार शाम",
  ],
  [
    "ta",
    "நாளை மறுநாள் ௩ மணி",
    "௨௩ டிசம்பர் மதியம்",
    "இல்லை",
    "௨௪",
    "ஞாயிறு",
    "ஞாயிற்றுக்கிழமை மாலை",
  ],
])
  test(
    language +
      " parses dates, preserves unconfirmed corrections and blocks Sunday",
    async () => {
      const x = openCase(
        {
          brand: "boAt",
          reason_code: "FUTURE_DELIVERY_REQUESTED",
          address: { city: "Pune" },
          customer: { preferred_language: language },
        },
        now,
      );
      let writes = 0;
      const send = (s) =>
        turn(x, s, { ...fake, write: async () => writes++ }, now);
      await send(times);
      assert.equal(x.pending?.body.date, "2026-12-23");
      assert.equal(x.pending.body.slot, "afternoon");
      await send(month);
      assert.equal(x.pending?.body.date, "2026-12-23");
      await send(no);
      assert(!x.pending);
      await send(number);
      assert.equal(x.pending?.body.date, "2026-12-24");
      if (language === "hinglish") {
        await send("parso deliver kariye");
        assert.equal(x.pending?.body.date, "2026-12-23");
        await send("kal");
        assert.equal(x.pending?.body.date, "2026-12-22");
      }
      await send(sunday);
      assert(!x.pending);
      assert(!x.fields.date);
      await send(unknown);
      assert(!x.pending);
      await send("yes");
      assert.equal(writes, 0);
    },
  );
