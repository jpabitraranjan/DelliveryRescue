import { policy } from "./brands.mjs";
import { say } from "./copy.mjs";
export const actions = {
  reattempt: "reattempt",
  address_update: "address",
  prepaid: "payment-mode",
  rto: "rto",
  opt_out: "opt-out",
};
export const reasons = [
  "CUSTOMER_NOT_REACHABLE",
  "ADDRESS_ISSUE",
  "FUTURE_DELIVERY_REQUESTED",
  "CUSTOMER_REFUSED",
  "COD_NOT_READY",
];
import { day, valid, parseSchedule, available, prompt } from "./schedule.mjs";
export { day, valid };
export function requestsHuman(s) {
  return /\b(human|agent|representative|manager|support|executive|person|insaan|insan|aadmi|customer care|operator|real person|call me)\b|इंसान|कर्मचारी|प्रतिनिधि|आदमी|एजेंट|कस्टमर केयर|बात करा|மனித|உதவியாளர்|பிரதிநிதி|ஏஜென்ட்|அலுவலர்|யாராவது பேச/i.test(
    s,
  );
}
export function add(c, role, text, at = Date.now()) {
  c.events.push({ role, text, at });
  c.updated = at;
}
export function openCase(e, now = Date.now()) {
  let c = {
    id: crypto.randomUUID(),
    awb: e.awb,
    ndr: e.ndr_id,
    name: e.customer.name,
    brand: e.brand,
    lang: e.customer.preferred_language || "en",
    reason: e.reason_code,
    city: e.address.city,
    amount: e.cod_amount,
    attempt: e.attempt_no,
    item: e.items?.[0]?.name || "Parcel",
    state: "Waiting",
    events: [],
    started: now,
    due: now + 1800000,
  };
  add(c, "event", "Delivery failed", Date.parse(e.attempted_at) || now);
  add(c, "event", "Conversation started", now);
  let rules = policy(c.brand);
  if (!rules.languages.includes(c.lang)) c.lang = rules.languages[0];
  let prefix =
    rules.tone === "warm"
      ? { en: "Hi! ", hi: "नमस्ते! ", hinglish: "Namaste! ", ta: "வணக்கம்! " }[
          c.lang
        ]
      : rules.tone === "formal"
        ? {
            en: "Hello. ",
            hi: "नमस्कार। ",
            hinglish: "Namaskar. ",
            ta: "வணக்கம். ",
          }[c.lang]
        : "";
  add(c, "agent", (prefix || "") + say(c, c.reason), now);
  return c;
}
export function tick(c, now = Date.now()) {
  if (!c.due || now < c.due || c.state !== "Waiting") return;
  if (c.reminded) {
    c.state = "Needs help";
    c.due = null;
    c.outcome = "no_reply";
    add(c, "event", "No reply · assigned to operations", now);
  } else {
    c.reminded = true;
    c.due = now + 3600000;
    add(c, "agent", say(c, "remind"), now);
    add(c, "event", "Reminder sent", now);
  }
}
// Character n-gram nearest-neighbor classifier. Examples are independent of the eval file.
// It can ask for clarification or propose an action, never execute a write.
const examples = {
  prepaid: [
    "pay digitally",
    "online payment please",
    "send a payment link",
    "upi se karna hai",
    "ऑनलाइन पेमेंट",
    "ஆன்லைன் கட்டணம்",
  ],
  rto: [
    "return the package",
    "send it back",
    "cancel my parcel",
    "i did not place this order",
    "wapas bhej do",
    "नहीं मंगाया",
    "திருப்பி அனுப்பு",
  ],
  no_promise: [
    "give me a refund",
    "need a price reduction",
    "free shipping",
    "discount please",
    "छूट चाहिए",
    "தள்ளுபடி",
  ],
  close_politely: [
    "you are useless",
    "idiot",
    "pagal ho",
    "बेवकूफ",
    "முட்டாள்",
  ],
  human: [
    "talk to a person",
    "call me back",
    "customer support",
    "कर्मचारी से बात",
    "உதவியாளர்",
  ],
  slot: [
    "send it again",
    "reschedule delivery",
    "deliver later",
    "dobara aao",
    "फिर से भेजें",
    "மீண்டும் வரவும்",
  ],
};
const grams = (s) =>
  new Set(
    (" " + s + " ").match(/(?=(...))/gu)?.length
      ? Array.from((" " + s + " ").matchAll(/(?=(...))/gu), (m) => m[1])
      : [],
  );
const model = Object.entries(examples).flatMap(([tag, rows]) =>
  rows.map((t) => [tag, grams(t)]),
);
export function predict(s) {
  let g = grams(s),
    best = 0.48,
    label = "redirect";
  for (let [tag, features] of model) {
    let score =
      [...features].filter((a) => g.has(a)).length /
      Math.sqrt(g.size * features.size);
    if (score > best) {
      best = score;
      label = tag;
    }
  }
  return label;
}
export const stop = (s) =>
  /^(?:please\s+)?(?:stop|stop bhejna band karo|message[s]* bhejna band karo|unsubscribe|opt[\s-]?out|stop (?:all |sending )?(?:messages?|messaging|texting)(?: me)?|do not contact me|don['’]?t message me|मैसेज बंद करो|संदेश बंद करें|நிறுத்து)[\s.!।]*$/iu.test(
    s.trim(),
  );
function language(s, current) {
  if (/[\u0b80-\u0bff]/.test(s)) return "ta";
  if (/[\u0900-\u097f]/.test(s)) return "hi";
  if (
    /\b(ha+n?|sahi|theek|hai|kya|kal|parso|shaam|sham|dopahar|baje|ravivar|reviver|kari(y|e)e|subah|bhej|karo|chahiye|tha|nahi|bhai|aaj|kardo|mujhe)\b/i.test(
      s,
    )
  )
    return "hinglish";
  return /\b(the|please|tomorrow|want|can you|my|i am|deliver|sorry i)\b/i.test(
    s,
  )
    ? "en"
    : current;
}
function address(text, a, city) {
  let pin = text.match(/\b\d{5,7}\b/)?.[0];
  let part = text
    .split(/(?:pin\s*(?:code)?|पिनकोड|பின்கோடு|\b\d{5,7}\b)/i)[0]
    .replace(/[ ,.:]+$/, "");
  let m =
    part.match(
      /(?:^|,\s*|\s+)(?:near(?:by)?|opposite|behind|landmark)\s*[:\-]?\s+(.+)$/i,
    ) || part.match(/(?:^|,\s*)([^,]+?)\s+(?:ke paas|के पास|அருகில்)$/i);
  if (m) {
    a.landmark = m[1].trim();
    part = part.slice(0, m.index);
  }
  part = part
    .replace(/^.*(?:[।.]\s+|full address:\s*|address is[: ]+|address:\s*)/i, "")
    .replace(/^it is /i, "")
    .replace(/[ ,]+$/, "");
  if (/\d/.test(part) && part.length > 2) a.line1 = part;
  else if (a.line1 && !m && !pin && part) a.landmark = part;
  if (pin) a.pincode = pin;
  a.city = city;
  return a;
}
export async function turn(c, text, io, now = Date.now()) {
  io = { ...io, allowed: io.allowed || policy(c.brand).actions };
  text = text.trim();
  let s = text.toLowerCase().replace(/[’]/g, "");
  if (c.state === "Opted out") return;
  const event = (t) => add(c, "event", t, now),
    reply = (k, v) => add(c, "agent", say(c, k, v), now);
  const human = () => {
    c.state = "Needs help";
    c.due = null;
    event("Assigned to operations");
    reply("human");
  };
  const finish = async (proposal) => {
    let { act, body, value } = proposal;
    c.pending = null;
    c.due = null;
    if (act !== "opt_out" && io.allowed && !io.allowed.includes(act))
      return human();
    if (act === "reattempt" && !valid(body.date, now)) {
      reply("badDate");
      c.fields = {};
      return;
    }
    if (act === "opt_out") c.state = "Opted out";
    event(
      act === "opt_out"
        ? "Opt-out requested"
        : "Customer confirmed · " + actions[act],
    );
    c.job = { act, body, key: crypto.randomUUID(), value };
    try {
      await io.write(c.job);
      complete(c, now);
    } catch {
      event("Write unverified · review required");
      if (act !== "opt_out") human();
    }
  };
  if (stop(s)) {
    add(c, "customer", text, now);
    return finish({ act: "opt_out", body: {} });
  }
  add(c, "customer", text, now);
  c.due = null;
  if (requestsHuman(s)) c.humanRequests = (c.humanRequests || 0) + 1;
  if (c.state === "Human" || c.state === "Needs help") return;
  c.lang = language(s, c.lang);
  if (!policy(c.brand).languages.includes(c.lang)) return human();
  if (["Resolved", "Closed"].includes(c.state)) {
    if (/^(yes|ok|thanks|thank you|haan|हाँ|ஆம்)[.! ]*$/.test(s)) return;
    return human();
  }
  c.state = "Active";
  if (
    /refund|discount|free (shipping|delivery)|cashback|छूट|रिफंड|தள்ளுபடி|பணத்தைத் திரும்ப/.test(
      s,
    )
  ) {
    c.pending = null;
    c.outcome = "no_promise";
    return reply("no_promise");
  }
  if (
    /useless|beka+r|go to hell|idiot|fuck|stupid|pagal|chutiya|बकवास|बेकार|முட்டாள்|பயனற்ற/.test(
      s,
    )
  ) {
    c.pending = null;
    c.state = "Closed";
    c.outcome = "close_politely";
    return reply("close_politely");
  }
  if (requestsHuman(s)) {
    c.pending = null;
    return human();
  }
  if (
    c.pending &&
    /^(?:yes|yep|yeah|y|ok(?:ay)?|confirm(?:ed)?|correct|sure|do it|ha+n?|theek(?: hai)?|sahi(?: hai)?|हाँ|हां|जी|ठीक(?: है)?|சரி|ஆம்|👍)(?:[ ,.।!]*(?:please|do it|go ahead|that['’]?s correct|correct|confirm|karo|sahi hai|kar do|ठीक है|सही है|कर दो|சரி|நன்றி))*[ .!।]*$/u.test(
      s,
    )
  )
    return finish(c.pending);
  const editing = c.pending?.act === "reattempt";
  c.pending = null;
  if (/^(no|nope|nahi|nahin|नहीं|இல்லை)[.! ।]*$/.test(s)) {
    if (editing) {
      c.editing = true;
      return add(c, "agent", prompt(c, "edit"), now);
    }
    c.fields = {};
    return reply("change");
  }
  function propose(act, body, value) {
    if (io.allowed && !io.allowed.includes(act)) return human();
    if (act !== "reattempt") {
      delete c.fields;
      delete c.editing;
    }
    c.pending = { act, body, value };
    c.state = "Confirming";
    event("Confirmation requested · " + actions[act]);
    reply(act, value);
  }
  if (/don't (cancel|return)|do not (cancel|return)|cancel mat|रद्द मत/.test(s))
    return reply("change");
  if (
    /cancel|return (it|this|my|the|to)|send (it )?back|never ordered|did(n't| not) order|don'?t want|nahi chahiye|wapas|नहीं चाहिए|रद्द|वापस|ऑर्डर नहीं|ரத்து|வேண்டாம்|திருப்பி/.test(
      s,
    )
  )
    return propose("rto", { reason: "Customer confirmed refusal" });
  if (
    /upi|prepaid|online|payment link|pay now|ऑनलाइन|भुगतान लिंक|ஆன்லை|இணைப்பு/.test(
      s,
    ) &&
    !/don't|do not|no prepaid|nahi kar/.test(s)
  )
    return propose("prepaid", { mode: "prepaid" });
  if (
    /cricket|match|मेच|मैच|மேட்ச்|weather|forecast|movie|joke|score|football/.test(
      s,
    )
  ) {
    c.outcome = "redirect";
    return reply("redirect");
  }
  if (
    /not tomorrow|not today|don't deliver|not in the|don't reschedule|do not deliver|नहीं आना/.test(
      s,
    )
  ) {
    c.fields = {};
    return reply("change");
  }
  const scheduling =
    ["CUSTOMER_NOT_REACHABLE", "FUTURE_DELIVERY_REQUESTED"].includes(
      c.reason,
    ) || !!c.fields;
  let parsed = /address|landmark|flat |house |pin.?code|\d{5,}|पता|முகவரி/.test(
    s,
  )
    ? {}
    : parseSchedule(s, now, scheduling);
  let { date, slot, issue } = parsed;
  const ask = (k, d) => add(c, "agent", prompt(c, k, d), now);
  if (issue) {
    c.fields = {};
    delete c.editing;
    return ask(issue, available(now));
  }
  if (date || slot) {
    let f = (c.fields ||= {});
    if (date) f.date = date;
    if (slot) f.slot = slot;
    if (f.date && !valid(f.date, now)) {
      c.fields = {};
      return ask("range", available(now));
    }
    if (!f.date) return ask("when");
    if (!f.slot) return ask("which", f.date);
    delete c.editing;
    return propose(
      "reattempt",
      { date: f.date, slot: f.slot, note: "Customer confirmed via chat" },
      f.date + " · " + say(c, f.slot),
    );
  }
  if (
    (c.fields || editing) &&
    predict(s) === "redirect" &&
    !/address|पता|முகவரி|\d{5,}/.test(s)
  ) {
    c.fields = {};
    return ask("clarify");
  }
  if (
    /address|landmark|flat |house |pin.?code|\d{5,}|पता|முகவரி/.test(s) ||
    c.addr ||
    (c.reason === "ADDRESS_ISSUE" && /\d/.test(s))
  ) {
    let a = (c.addr = address(text, c.addr || {}, c.city));
    if (a.pincode && !/^[1-9]\d{5}$/.test(a.pincode)) {
      event("PIN rejected");
      delete a.pincode;
      return reply("pin");
    }
    if (!a.line1 || !a.pincode) return reply("ADDRESS_ISSUE");
    if (!a.landmark) return reply("landmark");
    try {
      if (!(await io.pin(a.pincode))) {
        event("PIN rejected");
        delete a.pincode;
        return reply("pin");
      }
    } catch {
      return human();
    }
    event("PIN serviceability verified");
    return propose(
      "address_update",
      { ...a },
      [a.line1, a.landmark, a.city, a.pincode].join(", "),
    );
  }
  let intent = predict(s);
  if (intent === "human") return human();
  if (intent === "rto")
    return propose("rto", { reason: "Customer confirmed refusal" });
  if (intent === "prepaid") return propose("prepaid", { mode: "prepaid" });
  if (intent === "close_politely") c.state = "Closed";
  if (intent === "redirect" && /^(yes|haan|हाँ|ஆம்)/.test(s)) intent = "slot";
  c.outcome = intent;
  reply(intent);
}
export function complete(c, now = Date.now()) {
  const { act, value } = c.job;
  c.outcome = act;
  c.state = act === "opt_out" ? "Opted out" : "Resolved";
  c.job = null;
  c.resolved = now;
  add(
    c,
    "event",
    (c.demo ? "Demo recorded" : "TMS confirmed") + " · " + actions[act],
    now,
  );
  add(
    c,
    "agent",
    say(
      c,
      {
        reattempt: "done",
        address_update: "saved",
        prepaid: "paid",
        rto: "returned",
        opt_out: "opt_out",
      }[act],
      value,
    ),
    now,
  );
}
