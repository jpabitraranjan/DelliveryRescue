import {
  stop,
  paymentIntent,
  refusal,
  romanTamil,
  financialRequest,
  abusive,
} from "./intent.mjs";
export { stop };
import {
  line,
  privateQuery,
  cancelling,
  negative,
  wantingTimes,
  statusQuery,
  choice,
  offer,
  extra,
} from "./dialogue.mjs";
import { slotName, same } from "./dispatch.mjs";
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
import {
  day,
  valid,
  parseSchedule,
  available,
  prompt,
  applyDateCorrection,
} from "./schedule.mjs";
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
export function openCase(e, now = Date.now(), rules = policy(e.brand)) {
  let c = {
    id: crypto.randomUUID(),
    awb: e.awb,
    ndr: e.ndr_id,
    name: e.customer.name,
    brand: e.brand,
    lang: e.customer.preferred_language || "en",
    reason: e.reason_code,
    city: e.address.city,
    pin: e.address.pincode,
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
  const opening =
    {
      COD_NOT_READY: "prepaid",
      ADDRESS_ISSUE: "address_update",
      CUSTOMER_REFUSED: "rto",
    }[c.reason] || "reattempt";
  if (
    !rules.actions.includes(opening) &&
    !(c.reason === "COD_NOT_READY" && rules.actions.includes("reattempt"))
  ) {
    c.state = "Needs help";
    c.due = null;
    add(c, "event", "Brand restriction · support review", now);
    add(c, "agent", (prefix || "") + say(c, "human"), now);
  } else
    add(
      c,
      "agent",
      (prefix || "") +
        say(c, rules.actions.includes(opening) ? c.reason : "slot"),
      now,
    );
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
function language(s, current) {
  if (romanTamil(s) || /[\u0b80-\u0bff]/.test(s)) return "ta";
  if (/[\u0900-\u097f]/.test(s)) return "hi";
  if (
    /\b(kab|kb|sakte|kitne|aoge|kahan|ha+n?|sahi|theek|hai|kya|kal|parso|shaam|sham|dopahar|baje|ravivar|reviver|kari(y|e)e|subah|bhej|karo|chahiye|tha|nahi|bhai|aaj|kardo|mujhe)\b/i.test(
      s,
    )
  )
    return "hinglish";
  return /\b(when|what|available|the|please|tomorrow|want|can you|my|i am|deliver|sorry i)\b/i.test(
    s,
  )
    ? "en"
    : current;
}
const namedAddress =
  /\b(?:road|nagar|colony|street|lane|apartments?|society|village|layout|park|marg|niketan|residency|enclave|towers?|avenue|complex)\b|नगर|कॉलोनी|अपार्टमेंट|தெரு|நகர்|குடியிருப்பு/i;
const addressMarker =
  /address|landmark|flat |house |pin.?code|[0-9०-९௦-௯]{5,}|पता|முகவரி/i;
const collectingAddress = (c, s) =>
  !!c.addr ||
  addressMarker.test(s) ||
  (c.reason === "ADDRESS_ISSUE" &&
    (namedAddress.test(s) || /[\d०-९௦-௯,]|\bnear\b/.test(s)));
function address(text, a, city) {
  text = text.replace(/[०-९௦-௯]/g, (v) =>
    String(v.charCodeAt(0) - (v < "௦" ? 2406 : 3046)),
  );
  const label =
    /^(?:(?:my|the|new|office|home|work|correct|updated|full|delivery|shipping)\s+)*(?:address|पता|முகவரி)(?:\s+(?:is|pe bhej do|par bhejo|pe bhejo|pe deliver karo|पर भेजें|இங்கே))?\s*[:\-]\s*/i;
  const explicit = label.test(text) || /\baddress is\b/i.test(text);
  text = text.replace(label, "");
  let pin = text.match(/\b\d{5,7}\b/)?.[0];
  let part = text
    .split(/(?:pin\s*(?:code)?|पिनकोड|பின்கோடு|\b\d{5,7}\b)/i)[0]
    .replace(/[ ,.:]+$/, "");
  // A landmark may follow a PIN, including on a separate correction turn.
  // Keep unrelated text after the PIN out of the address.
  const suffix = pin ? text.slice(text.indexOf(pin) + pin.length).replace(/^[\s,.:;-]+/, "") : "";
  if (/^(?:near(?:by)?|opposite|behind|beside|next to|landmark|पास में|அருகே)[\s:-]|(?:ke paas|ke pass|के पास|அருகில்|arugil)$/i.test(suffix))
    part = [part, suffix].filter(Boolean).join(", ");
  let m =
    part.match(
      /(?:^|,\s*|\s+)(?:near(?:by)?|opposite|behind|beside|next to|landmark|पास में|அருகே)\s*[:\-]?\s+(.+)$/i,
    ) ||
    part.match(
      /(?:^|,\s*)([^,]+?)\s+(?:ke paas|ke pass|के पास|அருகில்|arugil)$/i,
    );
  if (m) {
    a.landmark = m[1].trim();
    part = part.slice(0, m.index);
  }
  part = part
    .replace(/^.*(?:[।.]\s+|full address:\s*|address is[: ]+|address:\s*)/i, "")
    .replace(/^it is /i, "")
    .replace(/[ ,]+$/, "");
  part = part
    .replace(
      /^(?:(?:my )?(?:new |correct |updated )?address(?: is)?|पता|முகவரி)\s*[:\-]\s*/i,
      "",
    )
    .trim();
  const prose =
    /^(?:sorry|apologies|oops|my pin|correct pin|pin|the pin|it is|actually|सही पिन|माफ़|மன்னிக்கவும்)(?=$|[\s,.:])|(?:change|update|wrong|incorrect|correct|fix|गलत|बदल|தவறு).*(?:address|पता|முகவரி)|(?:address|पता|முகவரி).*(?:wrong|change|update|galat|incorrect|गलत|बदल|தவறு)/i.test(
      part,
    );
  const descriptive =
    part.length > 5 &&
    /\p{L}/u.test(part) &&
    !prose &&
    (m || pin || explicit || part.includes(",") || namedAddress.test(part));
  const street = descriptive || (/\d/.test(part) && part.length > 2 && !prose);
  // A short standalone answer after the landmark prompt belongs to that
  // field, even if it contains a gate number or looks like a street.
  if (
    street &&
    (!a.line1 ||
      m ||
      explicit ||
      (pin &&
        (/\d/.test(part) || namedAddress.test(part) || part.includes(","))))
  ) {
    if (a.line1 && a.line1 !== part && explicit && !m) delete a.landmark;
    a.line1 = part;
  } else if (a.line1 && !m && !pin && part && !prose) a.landmark = part;
  if (pin) a.pincode = pin;
  a.city = city;
  return a;
}
export async function turn(c, text, io, now = Date.now()) {
  const rules = io.rules || policy(c.brand);
  io = {
    ...io,
    allowed: rules.actions.filter((a) => !io.allowed || io.allowed.includes(a)),
  };
  text = text.trim();
  let s = text.toLowerCase().replace(/[’]/g, "");
  if (c.state === "Opted out") return;
  const event = (t) => add(c, "event", t, now),
    reply = (k, v) => add(c, "agent", say(c, k, v), now);
  const tell = (k) => add(c, "agent", line(c, k), now);
  const show = async (options = {}) => {
    if (!io.allowed.includes("reattempt")) return human();
    c.invite = false;
    c.state = "Active";
    add(c, "agent", await offer(c, io, now, options), now);
    if (c.state === "Needs help") event("Availability requires support");
  };
  const human = () => {
    c.pending = null;
    c.offers = [];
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
      if (
        act === "reattempt" &&
        io.slots &&
        !(await io.slots()).some((w) => same(w, body))
      ) {
        c.job = null;
        return show({ why: "other" });
      }
      await io.write(c.job);
      complete(c, now);
    } catch (err) {
      if (err.message === "slot lost") {
        c.job = null;
        return show({ why: "other" });
      }
      if (err.message === "conflict") throw err;
      event("Write unverified · review required");
      if (act !== "opt_out") human();
    }
  };
  if (stop(s)) {
    if (!c.manualLang) c.lang = language(s, c.lang);
    delete c.cancelRequested;
    c.offers = [];
    add(c, "customer", text, now);
    return finish({ act: "opt_out", body: {} });
  }
  add(c, "customer", text, now);
  c.due = null;
  if (requestsHuman(s)) c.humanRequests = (c.humanRequests || 0) + 1;
  if (!c.manualLang) {
    let next = language(s, c.lang);
    if (
      c.state === "Human" &&
      next !== c.lang &&
      !io.assigneeLanguages?.includes(next)
    ) {
      c.state = "Needs help";
      delete c.assignee;
      event("Language changed · rerouted");
      add(c, "agent", line({ lang: next }, "wait"), now);
    }
    c.lang = next;
  }
  const queued = c.state === "Human" || c.state === "Needs help";
  if (!queued && !rules.languages.includes(c.lang)) return human();
  const no =
    /^(?:no|nope|keep (?:it|the order)|changed my mind|nahi|nahin|नहीं|இல்லை|illai)[.! ।]*$/.test(
      s,
    );
  if (
    negative(s) ||
    (c.cancelRequested &&
      (no || /^(?:no|nope|nahi|nahin|नहीं|இல்லை)[ ,.!।]/.test(s)))
  ) {
    c.pending = null;
    if (c.cancelRequested) {
      delete c.cancelRequested;
      if (c.state === "Confirming") c.state = "Active";
      event("Cancellation withdrawn");
      return tell("withdraw");
    }
    if (!queued) {
      if (c.state === "Confirming") c.state = "Active";
      return reply("change");
    }
    return;
  }
  if (!queued && financialRequest(s)) {
    c.pending = null;
    c.offers = [];
    delete c.cancelRequested;
    if (c.state === "Waiting" || c.state === "Confirming") c.state = "Active";
    if (!c.resolved) c.outcome = "no_promise";
    return reply("no_promise");
  }
  if (cancelling(s)) {
    if (c.outcome === "rto") return reply("returned");
    // Cancelling a time or payment link isn't consent to return the parcel.
    if (
      /\b(?:slot|window|time|booking|appointment|reschedule|reattempt|re-attempt|payment|prepaid|upi|link|request|cancellation fee|charges?|fees?|policy|penalty)\b|स्लॉट|समय|शुल्क|நேரம்|கட்டணம்/.test(
        s,
      )
    ) {
      c.pending = null;
      delete c.cancelRequested;
      event("Cancellation scope unclear · support review");
      if (!queued) return human();
      return;
    }
    const review =
      queued ||
      !!c.resolved ||
      c.state === "Closed" ||
      requestsHuman(s) ||
      privateQuery(s) ||
      /(?:what if|how (?:do|can)|policy|charges?|fee|maybe|if |refund|penalty|अगर|शुल्क|எப்படி)/.test(
        s,
      );
    c.pending = null;
    c.offers = [];
    c.fields = {};
    c.cancelRequested = true;
    c.cancelAt = now;
    event("Cancellation requested · awaiting confirmation");
    if (review) {
      if (c.state !== "Human") c.state = "Needs help";
      return tell("cancel");
    }
    return propose("rto", { reason: "Customer confirmed cancellation" });
  }
  if (queued) {
    if (c.state === "Needs help" && (requestsHuman(s) || wantingTimes(s)))
      tell("wait");
    return;
  }
  if (privateQuery(s)) {
    delete c.cancelRequested;
    c.pending = null;
    c.offers = [];
    if (c.state === "Confirming") c.state = "Active";
    c.invite = true;
    return tell("private");
  }

  if (["Resolved", "Closed"].includes(c.state)) {
    if (c.booking && (statusQuery(s) || wantingTimes(s)))
      return add(
        c,
        "agent",
        line(c, "booked") + slotName(c, c.booking.body),
        now,
      );
    if (/^(yes|ok|thanks|thank you|haan|हाँ|ஆம்)[.! ]*$/.test(s)) return;
    return human();
  }
  c.state = "Active";
  if (abusive(s)) {
    c.pending = null;
    delete c.cancelRequested;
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
    /^(?:yes|yep|yeah|y|ok(?:ay)?|confirm(?:ed)?|correct|sure|do it|ha+n?|theek(?: hai)?|sahi(?: hai)?|aama|aamam|sari|seri|हाँ|हां|जी|ठीक(?: है)?|சரி|ஆம்|👍)(?:[ ,.।!]*(?:please|do it|go ahead|that['’]?s correct|correct|confirm|karo|sahi hai|kar do|ठीक है|सही है|कर दो|சரி|நன்றி))*[ .!।]*$/u.test(
      s,
    )
  )
    return finish(c.pending);
  if (c.cancelRequested && c.pending?.act === "rto") {
    delete c.cancelRequested;
    event("Cancellation confirmation superseded");
  }
  const selected =
    choice(s, c.offers) ||
    (c.offers?.length === 1 &&
    /^(yes|okay|ok|sure|haan|हाँ|जी|சரி|ஆம்)[.! ]*$/.test(s)
      ? c.offers[0]
      : undefined);
  const wasOffered = c.offers || [];
  const followUp =
    c.invite &&
    /^(yes|ok|please|sure|haan|ha|हाँ|हां|जी|சரி|ஆம்)[.! ]*$/.test(s);
  c.invite = false;
  if (!extra(s) || selected) c.offers = [];
  const editing = c.pending?.act === "reattempt";
  c.pending = null;
  if (no) {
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
  const payment = paymentIntent(s);
  if (payment === "review") return human();

  if (payment === "prepaid") return propose("prepaid", { mode: "prepaid" });
  if (payment !== "decline" && refusal(s))
    return propose("rto", { reason: "Customer confirmed refusal" });
  if (
    /cricket|match|मेच|मैच|மேட்ச்|weather|forecast|movie|joke|score|football/.test(
      s,
    )
  ) {
    c.outcome = "redirect";
    return reply("redirect");
  }
  s = applyDateCorrection(s);
  if (
    /not tomorrow|not today|don'?t deliver|not in the|don'?t reschedule|do not deliver|नहीं आना/.test(
      s,
    )
  ) {
    c.fields = {};
    return reply("change");
  }
  if (
    /^(hi|hey|hello|help|namaste|what can you do|नमस्ते|வணக்கம்)[ .!?]*$/i.test(
      s,
    )
  ) {
    c.invite = true;
    return tell("intro");
  }
  if (
    /^(thanks|thank you|shukriya|dhanyavad|धन्यवाद|शुक्रिया|நன்றி)[.! ।]*$/.test(
      s,
    )
  )
    return tell("thanks");
  if (
    /how much|cod amount|kitne (?:paise|rup)|kitna (?:paisa|dena)|कितने पैसे|कितने रुपए|कितना भुगतान|எவ்வளவு/.test(
      s,
    ) &&
    Number(c.amount) > 0
  ) {
    return add(
      c,
      "agent",
      line(c, "cod") + Number(c.amount).toLocaleString("en-IN"),
      now,
    );
  }
  if (
    /why.*(?:fail|miss|deliver|come|attempt)|what happened|kyu|kyon|क्यों|ஏன்/.test(
      s,
    )
  ) {
    tell("failed");
    return reply(c.reason);
  }
  if (
    /^(?:help me|menu|what can i do|kya kar sakte hai|क्या कर सकता हूँ|உதவி)[?.! ]*$/.test(
      s,
    )
  )
    return tell("options");
  if (statusQuery(s)) {
    tell("status");
    return show();
  }
  const scheduling =
    ["CUSTOMER_NOT_REACHABLE", "FUTURE_DELIVERY_REQUESTED"].includes(
      c.reason,
    ) || !!c.fields;
  // Contact details must not become a street or a PIN.
  // Strip the declined payment clause before collecting address fields.
  const addressInput = payment === "decline"
    ? text.split(/[,;।\n]+/).filter(part => paymentIntent(part.trim().toLowerCase()) !== "decline").join(", ").trim()
    : text;
  const addressText = addressInput
    .replace(/\S+@\S+|(?:\+?91[ -]?)?(?:[0-9०-९௦-௯][ -]?){9,}[0-9०-९௦-௯]/gu, "")
    .trim();
  const addressTurn = !!addressText && collectingAddress(c, addressText.toLowerCase());
  let parsed =
    addressMarker.test(s) ||
    (addressTurn &&
      c.addr?.line1 &&
      !c.addr?.landmark &&
      c.addr?.pincode &&
      !/tomorrow|today|reschedule|kal |parso|நாளை|कल /.test(s))
      ? {}
      : parseSchedule(s, now, scheduling);
  let { date, slot, issue } = selected || parsed;
  if ((date || slot) && /\b(?:(?:can'?t|cannot|won'?t|couldn'?t|will not|not) (?:be |make it |get )?(?:home|there|available|free|accept|receive|collect|take delivery)|busy|unavailable|(?:won'?t|doesn'?t|will not) work (?:for me|on))\b/.test(s)) {
    c.offers = [];
    issue = "clarify";
  }
  const timed = wantingTimes(s) || followUp;
  if (timed && !selected && (!date || !slot) && !issue) {
    let q = parseSchedule(s, now, false);
    return show({
      date: q.date,
      slot: q.slot,
      more: extra(s),
      early: /earliest|soonest|सबसे पहले|jaldi|விரைவாக/.test(s),
      why: /exact|precise|पक्का समय|சரியான/.test(s) ? "exact" : undefined,
    });
  }
  if (!selected && wasOffered.length && extra(s) && !date && !slot && !issue)
    return show({ more: true });
  if (
    wasOffered.length &&
    /^(?:yes|ok|okay|haan|हाँ|ஆம்|சரி)[!. ।]*$/.test(s) &&
    !selected
  ) {
    return show({ date: c.fields?.date, slot: c.fields?.slot });
  }
  if (wasOffered.length && slot && !date) {
    let candidate = wasOffered.filter((w) => w.slot === slot);
    if (candidate.length === 1) date = candidate[0].date;
  }
  if (wasOffered.length && date && !slot) {
    let candidate = wasOffered.filter((w) => w.date === date);
    if (candidate.length === 1) slot = candidate[0].slot;
  }
  const ask = (k, d) => add(c, "agent", prompt(c, k, d), now);
  if (issue) {
    c.fields = {};
    delete c.editing;
    if (io.slots && issue !== "clarify") {
      const open = await io.slots();
      if (!open.length) return show();
      return ask(issue, [...new Set(open.map((w) => w.date))].join(", "));
    }
    return ask(issue, available(now));
  }
  if (date || slot) return schedule(date, slot);
  async function schedule(date, slot) {
    if (!date && !slot) return show();

    if (!io.allowed.includes("reattempt")) return human();
    let f = (c.fields ||= {});
    if (date) f.date = date;
    if (slot) f.slot = slot;
    if (f.date && !valid(f.date, now)) {
      c.fields = {};
      return ask("range", available(now));
    }
    if ((!f.date || !f.slot) && io.slots)
      return show({ date: f.date, slot: f.slot });
    if (!f.date) return ask("when");
    if (!f.slot) return ask("which", f.date);
    if (io.slots && !(await io.slots()).some((w) => same(w, f)))
      return show({ why: "other" });
    delete c.editing;
    return propose(
      "reattempt",
      { date: f.date, slot: f.slot, note: "Customer confirmed via chat" },
      slotName(c, f),
    );
  }
  if (
    !addressTurn &&
    (c.fields || editing) &&
    predict(s) === "redirect" &&
    !/address|पता|முகவரி|\d{5,}/.test(s)
  ) {
    c.fields = {};
    return ask("clarify");
  }
  if (addressTurn) {
    if (!io.allowed.includes("address_update")) return human();
    let a = (c.addr = address(addressText, c.addr || {}, c.city));
    if (a.pincode && !/^[1-9]\d{5}$/.test(a.pincode)) {
      event("PIN rejected");
      delete a.pincode;
      return reply("pin");
    }
    if (!a.line1) return reply("ADDRESS_ISSUE");
    if (!a.pincode) return reply("ask_pin");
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
  if (payment === "decline") return reply("change");
  let intent = predict(s);
  if (intent === "human") return human();
  if (intent === "rto")
    return propose("rto", { reason: "Customer confirmed refusal" });
  if (intent === "prepaid") return propose("prepaid", { mode: "prepaid" });
  if (intent === "close_politely") c.state = "Closed";
  if (intent === "redirect" && /^(yes|haan|हाँ|ஆம்)/.test(s)) intent = "slot";
  if (intent === "slot") return show();
  if (intent === "redirect") {
    // Only unmatched, non-address turns can request a prediction. A model
    // cannot supply consent, address fields, customer-visible text or a job.
    if (io.classify && !c.addr && (c.classifications || 0) < 3) {
      c.classifications = (c.classifications || 0) + 1;
      const hint = await io.classify(text, c.lang);
      if (hint && hint.intent !== "unknown") {
        event("Masked intent classification · " + hint.intent);
        if (hint.intent === "human") return human();
        if (hint.intent === "no_promise") {
          c.outcome = "no_promise";
          return reply("no_promise");
        }
        if (hint.intent === "prepaid")
          return propose("prepaid", { mode: "prepaid" });
        if (hint.intent === "rto") {
          c.cancelRequested = true;
          c.cancelAt = now;
          event("Potential refusal · awaiting confirmation");
          return propose("rto", { reason: "Customer confirmed refusal" });
        }
        if (hint.intent === "reattempt") {
          if (!io.allowed.includes("reattempt")) return human();
          const date =
            hint.day_offset == null ? undefined : day(now, hint.day_offset);
          return schedule(date, hint.slot);
        }
      }
    }
    if (c.missed) {
      c.missed = 0;
      return human();
    }
    c.outcome = "redirect";
    c.missed = 1;
    c.invite = true;
    return tell("intro");
  }
  c.outcome = intent;
  reply(intent);
}
export function complete(c, now = Date.now()) {
  const { act, value } = c.job;
  if (act === "reattempt") c.booking = c.job;
  if (act === "rto") {
    delete c.cancelRequested;
    delete c.booking;
  }
  c.offers = [];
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
