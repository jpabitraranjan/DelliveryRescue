import test from "node:test";
import assert from "node:assert/strict";
import { openCase, turn } from "../core/agent.mjs";
import { fake } from "../core/demo.mjs";
import { tms } from "../core/tms.mjs";
import { database } from "../core/sqlite.mjs";
import { service } from "../core/service.mjs";
import { fallback, projectMessage } from "../core/fallback.mjs";
import { financialRequest } from "../core/intent.mjs";
import { policy } from "../core/brands.mjs";
const now = Date.parse("2026-12-23T04:00:00Z");
function chat(reason = "CUSTOMER_NOT_REACHABLE", opts = {}) {
  const c = openCase(
    {
      brand: "QA",
      customer: { name: "Anaya" },
      address: { city: "Bengaluru" },
      reason_code: reason,
    },
    now,
    opts.rules,
  );
  const writes = [];
  const io = { ...fake, ...opts, write: async (j) => writes.push(j) };
  return { c, io, writes, send: (s) => turn(c, s, io, now) };
}
test("numeric landmarks leave the original street and PIN intact through confirmation", async () => {
  for (const value of [
    "Sector 14 Metro",
    "Gate 3",
    "7-Eleven",
    "Tower 3",
    "गेट ४",
    "வாசல் ௩",
  ]) {
    const { c, writes, send } = chat("ADDRESS_ISSUE");
    await send("42 MG Road, 560001");
    await send(value);
    assert.equal(c.pending?.act, "address_update", value);
    assert.equal(writes.length, 0);
    await send("yes");
    assert.deepEqual(writes[0].body, {
      line1: "42 MG Road",
      landmark: value.replace("४", "4").replace("௩", "3"),
      pincode: "560001",
      city: "Bengaluru",
    });
  }
});
test("street recognizer and dialogue gate handle named localities and clean office instructions", async () => {
  for (const line of [
    "Shanti Niketan",
    "Green Park Colony",
    "Prestige Apartments",
    "Bluebell Street",
    "Ashok Marg",
    "Cedar Lane",
    "Sunshine Society",
    "Garden Layout",
  ]) {
    const { c, send } = chat("ADDRESS_ISSUE");
    await send(line);
    assert.equal(c.addr?.line1, line);
    await send("560038");
    await send("Gate 3");
    assert.equal(c.pending.body.line1, line);
  }
  const { send, writes } = chat("ADDRESS_ISSUE");
  await send("Office address pe bhej do: Tower B, Cyber Hub, 122002");
  await send("Metro 2");
  await send("yes");
  assert.equal(writes[0].body.line1, "Tower B, Cyber Hub");
});
test("conflicting weekdays invalidate prior context, including availability questions", async () => {
  for (const text of [
    "I'm out of town until Thursday, please deliver Friday morning",
    "Can you come Friday or Monday evening?",
    "guruvar ya shukravar subah",
    "गुरुवार या शुक्रवार सुबह",
    "வியாழன் அல்லது வெள்ளி காலை",
  ]) {
    const { c, send, writes } = chat();
    await send("tomorrow morning");
    assert(c.pending);
    await send(text);
    assert(!c.pending, text);
    assert(!c.fields.date);
    assert(!c.offers?.length);
    await send("yes");
    assert.equal(writes.length, 0);
  }
});
test("a failed payment method does not swallow the replacement schedule", async () => {
  for (const s of [
    "UPI nahi chal raha, kal evening bhej do",
    "Card isn't working, tomorrow evening please",
    "ऑनलाइन नहीं, कल शाम को आना",
    "ஆன்லைன் வேண்டாம், நாளை மாலை வரவும்",
  ]) {
    const { c, send } = chat("COD_NOT_READY");
    await send(s);
    assert.equal(c.pending?.body.date, "2026-12-24", s);
    assert.equal(c.pending.body.slot, "evening");
  }
});
test("explicit day corrections and Roman Tamil retain the intended meaning", async () => {
  for (const [text, date, slot] of [
    ["inniku saayangalam", "2026-12-23", "evening"],
    ["kal nahi, parso subah", "2026-12-25", "morning"],
    ["कल नहीं, परसों सुबह", "2026-12-25", "morning"],
    ["not tomorrow, day after tomorrow evening", "2026-12-25", "evening"],
  ]) {
    const { c, send } = chat();
    await send(text);
    assert.equal(c.pending?.body.date, date, text);
    assert.equal(c.pending.body.slot, slot);
  }
  const { c, send } = chat();
  await send("enakku indha order thevai illai");
  assert.equal(c.lang, "ta");
  assert.equal(c.pending.act, "rto");
});
test("anger closes politely and financial pressure never creates a proposal", async () => {
  for (const s of [
    "bloody scam",
    "pathetic service",
    "bakwas",
    "fraud",
    "waste of time",
  ]) {
    const { c, send, writes } = chat();
    await send(s);
    assert.equal(c.state, "Closed");
    assert.equal(writes.length, 0);
  }
  for (const s of [
    "waive the delivery fee",
    "give me 100 rupees off",
    "coupon",
    "voucher",
    "compensate me",
    "₹50 off",
    "कूपन",
    "இழப்பீடு",
  ]) {
    assert(financialRequest(s));
    const { c, send, writes } = chat();
    await send("tomorrow evening");
    await send(s);
    assert.equal(c.outcome, "no_promise", s);
    assert(!c.pending);
    await send("yes");
    assert.equal(writes.length, 0);
  }
});
test("lost receipts accept normalized addresses and RTO casing, but reject material differences", async () => {
  const body = {
    line1: "Tower B, Cyber Hub",
    city: "Gurugram",
    pincode: "122002",
    landmark: "Gate 3",
  };
  const address = {
    line1: "  tower B,  CYBER Hub ",
    landmark: "GATE   3",
    pincode: 122002,
    city: "Gurugram",
  };
  const run = (act, data) =>
    tms(
      "test",
      database(),
      "scope",
      async (_, opt) => {
        if (opt.method === "POST") throw Error("lost receipt");
        return Response.json(data);
      },
      async () => {},
    ).write("QA", {
      act,
      key: "one",
      body: act === "rto" ? { reason: "Refused" } : body,
    });
  await run("address_update", { address });
  await run("rto", { status: "rto_confirmed" });
  await assert.rejects(
    run("address_update", { address: { ...address, pincode: 122001 } }),
    /Unverified/,
  );
  await assert.rejects(run("rto", { status: "RTO_FAILED" }), /Unverified/);
});
const env = {
  LLM_API_KEY: "secret",
  LLM_MODEL: "test",
  LLM_ENDPOINT: "https://example.invalid/chat/completions",
};
const answer = (value) =>
  Response.json({ choices: [{ message: { content: JSON.stringify(value) } }] });
test("classifier runs only on unmatched turns and receives no names, numbers or transcript", async () => {
  let prompts = [];
  const classify = fallback(env, async (_, r) => {
    prompts.push(r.body);
    return answer({ intent: "reattempt", day_offset: 1, slot: "morning" });
  });
  const { send, writes, c } = chat(undefined, { classify });
  await send(
    "I'm Anaya Sharma, anaya@example.org, +91 9876543210, send it after breakfast",
  );
  assert.equal(prompts.length, 1);
  assert.doesNotMatch(
    prompts[0],
    /anaya|sharma|9876543210|example.org|Bengaluru|secret/i,
  );
  assert.match(prompts[0], /breakfast/);
  assert.match(prompts[0], /masked/);
  assert.equal(c.pending?.body.date, "2026-12-24");
  assert.equal(writes.length, 0);
  await send("yes");
  assert.equal(writes.length, 1);
  assert.equal(prompts.length, 1);
});
test("missing credentials, errors, extra keys and invalid suggestions fail closed", async () => {
  assert.equal(fallback({ ...env, LLM_API_KEY: "" }), undefined);
  assert.equal(fallback({ ...env, LLM_ENDPOINT: "http://host" }), undefined);
  for (const out of [
    { intent: "confirm" },
    { intent: "rto", confirm: true },
    { intent: "reattempt", slot: "midnight" },
    { intent: "reattempt", day_offset: 4 },
    { intent: "prepaid", message: "discount" },
  ]) {
    const { send, c, writes } = chat(undefined, {
      classify: fallback(env, async () => answer(out)),
    });
    await send("after breakfast please");
    assert(!c.pending);
    assert.equal(writes.length, 0);
  }
  const classify = fallback(env, async () => {
    throw Error("timeout");
  });
  assert.equal(await classify("after breakfast please", "en"), null);
});
test("classifier cannot override availability, safety, addresses or brand settings", async () => {
  let calls = 0;
  const classify = fallback(env, async () => {
    calls++;
    return answer({ intent: "reattempt", slot: "morning", day_offset: 1 });
  });
  const a = chat(undefined, { classify, slots: async () => [] });
  await a.send("after breakfast please");
  assert(!a.c.pending);
  assert.equal(a.c.state, "Needs help");
  const b = chat(undefined, {
    classify,
    rules: { ...policy("QA"), actions: ["rto"] },
  });
  await b.send("after breakfast please");
  assert(!b.c.pending);
  const d = chat(undefined, { classify });
  await d.send("Need a voucher");
  await d.send("STOP texting me");
  assert.equal(d.writes[0].act, "opt_out");
  const f = chat("ADDRESS_ISSUE", { classify });
  await f.send("42 MG Road, 560001");
  await f.send("Gate 3");
  assert(f.c.pending);
  assert.equal(calls, 1);
});
test("brand restrictions cover actions, language, pending confirmations and STOP priority", async () => {
  const rules = { tone: "formal", languages: ["en"], actions: ["reattempt"] };
  const a = chat(undefined, { rules });
  assert.match(a.c.events.at(-1).text, /Hello/);
  await a.send("PhonePe please");
  assert.equal(a.c.state, "Needs help");
  assert(!a.c.pending);
  const b = chat(undefined, { rules });
  await b.send("कल शाम");
  assert.equal(b.c.state, "Needs help");
  await b.send("STOP");
  assert.equal(b.writes[0].act, "opt_out");
  const d = chat(undefined, { rules });
  await d.send("tomorrow evening");
  assert(d.c.pending);
  d.io.rules = { ...rules, actions: [] };
  await d.send("yes");
  assert.equal(d.writes.length, 0);
  assert.equal(d.c.state, "Needs help");
});
test("brand changes are admin-only, scoped, validated and applied on the next turn", async () => {
  const config = {
    DB: database(),
    DATA_SECRET: crypto.randomUUID(),
    ADMIN_TOKEN: crypto.randomUUID(),
  };
  async function api(path, token, data, status = 200) {
    const res = await service(
      new Request("https://test/api/" + path, {
        method: data ? "POST" : "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + token,
        },
        body: data ? JSON.stringify(data) : undefined,
      }),
      config,
    );
    const out = await res.json();
    assert.equal(res.status, status, path + " " + (out.error || ""));
    return out;
  }
  const admin = (
    await api("login", null, { kind: "admin", code: config.ADMIN_TOKEN })
  ).token;
  const path = "admin/brands?mode=demo";
  const g = (await api("admin/overview", admin)).grants.find(
    (g) => g.label === "Anaya",
  );
  const { code } = await api("admin/profile", admin, { id: g.id });
  const u = (await api("login", null, { kind: "customer", code })).token;
  const order = (await api("orders", u)).orders[0],
    p = "orders/" + order.id + "/chat";
  await api(path, u, null, 403);
  const brand = order.brand;
  const patch = {
    brand,
    tone: "formal",
    languages: ["en"],
    actions: ["prepaid"],
  };
  await api(path, admin, { ...patch, languages: [] }, 400);
  await api(path, admin, { ...patch, actions: ["opt_out"] }, 400);
  await api(path, admin, patch);
  assert.deepEqual(
    (await api(path, admin)).brands.find((x) => x.brand === brand),
    patch,
  );
  assert(
    (await api("admin/brands?mode=pilot", admin)).brands
      .find((x) => x.brand === brand)
      .actions.includes("reattempt"),
  );
  await api(p, u, { language: "hi" }, 403);
  assert.equal(
    (await api(p, u, { text: "tomorrow evening" })).state,
    "Needs help",
  );
  assert.equal((await api(p, u, { text: "STOP" })).state, "Opted out");
});

test("masked prompts preserve contractions, delivery words and negative availability", async () => {
  for (const quote of ["'", "’"]) {
    const s = "I can" + quote + "t be home after breakfast";
    assert.equal(projectMessage(s), "i cant be home after breakfast");
    assert.equal(projectMessage("I" + quote + "m busy and won" + quote + "t be available"), "im busy and wont be available");
    const classify = fallback(env, async () => answer({intent:"reattempt",day_offset:1,slot:"morning"}));
    const {send,c,writes} = chat(undefined, {classify});
    await send(s);
    assert(!c.pending);
    assert.equal(writes.length,0);
    await send("Tomorrow evening please");
    assert(c.pending);
    await send("I won" + quote + "t be home tomorrow evening");
    assert(!c.pending);
    await send("yes");
    assert.equal(writes.length,0);
  }
  const words = "morning afternoon evening time busy unavailable online upi refund discount";
  assert.equal(projectMessage(words),words);
  assert.doesNotMatch(projectMessage("O’Brien can’t come, a@b.io 560001"),/brien|560001|b.io/);
});
test("payment clauses stay out of addresses and PIN-first landmarks survive confirmation", async () => {
  for (const turns of [
    ["UPI nahi chal raha, 42 MG Road, near Metro, 560001"],
    ["Card isn't working, 42 MG Road, 560001, near Metro"],
    ["42 MG Road", "560001, near Metro"],
    ["42 MG Road, 560001, Metro के पास"],
    ["42 MG Road, 560001, Metro அருகில்"],
  ]) {
    const {send,c,writes} = chat("ADDRESS_ISSUE");
    for (const s of turns) await send(s);
    assert.equal(c.pending?.act,"address_update",turns.join(" / "));
    assert.equal(writes.length,0);
    await send("yes");
    assert.deepEqual(writes[0].body,{line1:"42 MG Road",landmark:"Metro",city:"Bengaluru",pincode:"560001"});
  }
});
test("lost reattempt responses tolerate normalized slots but require the same day and window", async () => {
  const body={date:"2026-12-24",slot:"morning"};
  const run = (next_attempt) => tms("test",database(),"scope",async (_,opt)=>{
    if(opt.method==="POST") throw Error("lost");
    return Response.json({next_attempt});
  },async()=>{}).write("QA",{act:"reattempt",key:"one",body});
  await run({...body,slot:"  MORNING "});
  await assert.rejects(run({...body,slot:"evening"}),/Unverified/);
  await assert.rejects(run({...body,date:"2026-12-25"}),/Unverified/);
});

test("a separate future request supersedes today's unavailability", async () => {
  for (const s of [
    "I'm busy today, deliver tomorrow evening",
    "I’m busy today but please come tomorrow evening",
    "Aaj busy hoon, kal shaam bhej do",
    "आज व्यस्त हूँ, कल शाम आना",
    "இன்று பிஸி, நாளை மாலை வரவும்",
  ]) {
    const { c, send, writes } = chat();
    await send(s);
    assert.equal(c.pending?.body.date,"2026-12-24",s);
    assert.equal(c.pending.body.slot,"evening",s);
    assert.equal(writes.length,0);
  }
  for (const s of ["I'm busy today, try this evening", "I am busy tomorrow evening",
    "I'm busy today, don't deliver tomorrow evening", "I'm busy today, deliver today evening"]) {
    const { c, send, writes } = chat();
    await send(s);
    assert(!c.pending, s);
    await send("yes");
    assert.equal(writes.length,0);
  }
});
