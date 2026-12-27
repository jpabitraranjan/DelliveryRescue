// All calendar arithmetic takes place on the Indian civil date.
export const day = (now, offset = 0) =>
  new Date(now + 19800000 + offset * 86400000).toISOString().slice(0, 10);
const dow = (x) => new Date(x + "T00:00:00Z").getUTCDay();
export const valid = (date, now) =>
  !!date &&
  date >= day(now) &&
  date <= day(now, 3) &&
  Number.isFinite(dow(date)) &&
  dow(date) !== 0 &&
  new Date(date).toISOString().slice(0, 10) === date;
const weekdays = [
  "sun sunday ravivar raviwar ravivaar raviwaar raviver reviver revivar ravwar itvaar itwar इतवार रविवार रवि ஞாயிறு ஞாயிற்றுக்கிழமை ஞாயிறன்று nyayiru",
  "mon monday somvar somvaar somwar somwaar सोमवार सोम திங்கள் திங்கட்கிழமை thingal",
  "tue tues tuesday mangalvar mangalwar mangalvaar मंगलवार செவ்வாய் செவ்வாய்க்கிழமை sevvai",
  "wed weds wednesday budhvar budhwar budhvaar बुधवार புதன் புதன்கிழமை budhan",
  "thu thur thurs thursday guruvar guruwar guruvaar brihaspativar गुरुवार बृहस्पतिवार வியாழன் வியாழக்கிழமை viyazhan",
  "fri friday shukravar shukrawar shukravaar शुक्रवार வெள்ளி வெள்ளிக்கிழமை velli",
  "sat saturday shanivar shaniwar shanivaar शनिवार சனி சனிக்கிழமை sani",
].map((v) => v.split(" "));
const months = [
  "jan january जनवरी ஜனவரி",
  "feb february फरवरी फ़रवरी பிப்ரவரி",
  "mar march मार्च மார்ச்",
  "apr april अप्रैल ஏப்ரல்",
  "may मई மே",
  "jun june जून ஜூன்",
  "jul july जुलाई ஜூலை",
  "aug august अगस्त ஆகஸ்ட்",
  "sep sept september सितंबर सितम्बर செப்டம்பர்",
  "oct october अक्टूबर அக்டूबर",
  "nov november नवंबर नवम्बर நவம்பர்",
  "dec december दिसम्बर दिसंबर டிசம்பர்",
].map((v) => v.split(" "));
const localized = {
  sunday: [
    "We don’t deliver on Sundays. Please choose another day from {d}.",
    "Ravivar ko delivery nahi hoti. Inmein se koi din chunein: {d}.",
    "रविवार को डिलीवरी नहीं होती। इनमें से कोई दिन चुनें: {d}।",
    "ஞாயிற்றுக்கிழமை டெலிவரி இல்லை. வேறு நாளைத் தேர்ந்தெடுங்கள்: {d}.",
  ],
  range: [
    "Available dates are {d}. Which works for you?",
    "Delivery ke liye {d} available hain. Kaunsa din theek hai?",
    "उपलब्ध तारीखें हैं {d}। कौन सी ठीक रहेगी?",
    "கிடைக்கும் தேதிகள் {d}. எந்த நாள் வசதியாக இருக்கும்?",
  ],
  when: [
    "Which day should we deliver?",
    "Kis din delivery chahiye?",
    "किस दिन डिलीवरी चाहिए?",
    "எந்த நாள் டெலிவரி வேண்டும்?",
  ],
  which: [
    "For {d}, would you prefer morning, afternoon or evening?",
    "{d} ko subah, dopahar ya shaam?",
    "{d} को सुबह, दोपहर या शाम?",
    "{d} அன்று காலை, மதியம் அல்லது மாலை?",
  ],
  clarify: [
    "I’m unsure of the day or time. Please tell me the date and slot again.",
    "Din ya time samajh nahi aaya. Date aur slot dobara batayein.",
    "दिन या समय समझ नहीं आया। तारीख और समय फिर से बताएँ।",
    "நாள் அல்லது நேரம் புரியவில்லை. தேதி மற்றும் நேரத்தை மீண்டும் சொல்லுங்கள்.",
  ],
  edit: [
    "I haven’t booked it. Which date or time should I change?",
    "Abhi book nahi hua. Kaunsi date ya time badalna hai?",
    "अभी बुक नहीं किया है। कौन सी तारीख या समय बदलना है?",
    "இன்னும் பதிவு செய்யவில்லை. தேதி அல்லது நேரத்தில் என்ன மாற்ற வேண்டும்?",
  ],
};
const langIndex = (c) =>
  Math.max(0, ["en", "hinglish", "hi", "ta"].indexOf(c.lang));
export const prompt = (c, k, d = "") =>
  localized[k][langIndex(c)].replace("{d}", d);
const pad = (n) => String(n).padStart(2, "0");
export const available = (now) =>
  [0, 1, 2, 3]
    .map((i) => day(now, i))
    .filter((x) => valid(x, now))
    .join(", ");
// Only discard a rejected relative day when its replacement is explicit.
export function applyDateCorrection(s) {
  // Discard today's unavailability only when the customer names a future
  // day in a separate clause. A time alone could still refer to today.
  const contrast = s.match(
    /^(?:i(?:'m|m| am) |main |मैं |நான் )?(?:(?:busy|unavailable|not free|not available) today|(?:today|aaj|आज|இன்று|inniku) (?:i(?:'m|m| am) )?(?:busy|unavailable|व्यस्त|बिजी|பிஸி)(?: hu| hoon| हूँ| hai| தான்)?)(?:\s*[,;।.]\s*|\s+(?:but|so|lekin|पर|ஆனால்)\s+)(.+)$/iu,
  );
  if (contrast && /^(?:(?:but|so|please|instead|deliver|come|try|again|on|send|it|for|lekin|पर|ஆனால்)\s+)*(?:tomorrow\b|day after tomorrow\b|kal\b|parso\b|कल|परसों|நாளை|naalai\b)/iu.test(contrast[1]))
    s = contrast[1];
  return s.replace(
    /^(?:(?:not (?:today|tomorrow)|(?:aaj|kal|parso) nahin?|(?:आज|कल|परसों) नहीं|(?:இன்று|நாளை) வேண்டாம்)[,।\s]+)(?=(?:instead |but )?(?:day after tomorrow|today|tomorrow|kal\b|parso\b|aaj\b|आज|कल|परसों|நாளை|இன்று))/i,
    "",
  );
}
export function parseSchedule(s, now, context) {
  s = applyDateCorrection(s);
  s = s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\b(?:tom+or+o+w?|tmr+w?|tmrw|2moro|tomm?or?ow)\b/g, "tomorrow")
    .replace(/\b(?:ev[e]?n[i]?ng|evenin|eveng|evng|evenign|eve)\b/g, "evening")
    .replace(
      /\b(?:aft[e]?rn[o]+n|afternoon|afternon|after noon|aftrnun|aftrnoon)\b/g,
      "afternoon",
    )
    .replace(/\b(?:mornin|mrng|morningg|moring|morng)\b/g, "morning")
    .replace(/\b(?:naa?lai(?:kku)?|naaliku|naliku)\b/g, "naalai")
    .replace(/\b(?:kaalaila|kaalail[a]?|kalai)\b/g, "kaalai")
    .replace(/\b(?:saayankaalam|saa?yangalam|maalaila|malai)\b/g, "maalai")
    .replace(/\b(?:mathiyam|madhyanam)\b/g, "madhiyam")
    .replace(/[०-९௦-௯]/g, (v) =>
      String(v.charCodeAt(0) - (v < "௦" ? 2406 : 3046)),
    )
    .replace(/(\d)(?:st|nd|rd|th|वीं|ஆம்|ம்)(?=\s|$)/g, "$1")
    .replace(/(\d)(?=[a-z])/g, "$1 ")
    .replace(/([a-z])(?=\d)/g, "$1 ")
    .replace(/([ap])\.m\.?/g, "$1m")
    .replace(/^(?:no|nahi|नहीं|இல்லை)[, ]+/, "")
    .replace(
      /(?:^|\s)(?:three|teen|तीन|மூன்று)(?=\s*(?:pm|baje|बजे|மணி|o.clock))/g,
      " 3",
    )
    .replace(
      /(?:^|\s)(?:two|do|दो|இரண்டு)(?=\s*(?:pm|baje|बजे|மணி|o.clock))/g,
      " 2",
    );
  const today = day(now),
    y = +today.slice(0, 4),
    m = +today.slice(5, 7);
  const words = new Set(s.split(/[^\p{L}\p{M}]+/u));
  const days = weekdays.flatMap((group, index) =>
    group.some((word) => words.has(word)) ? [index] : [],
  );
  if (days.length > 1) return { issue: "clarify" };
  const wd = days[0] ?? -1;
  const rel =
    /day after tomorrow|day after tmr|pars[o0]n?|parson|परसों|परसो|நாளை மறுநாள்|மறுநாள்|naalai marunaal/.test(
      s,
    )
      ? 2
      : /tomorrow|tmrw|tmr|\bkal\b|कल|நாளை|naalai/.test(s)
        ? 1
        : /today|\baaj\b|आज|இன்று|indru|\b(?:inniku|innaikku|innikki)\b/.test(s)
          ? 0
          : null;
  let date = rel === null ? null : day(now, rel),
    slot;
  let monthIndex = months.findIndex((group) => group.some((w) => words.has(w)));
  let exact = s.match(/\b(\d{4})-(\d\d)-(\d\d)\b/),
    numeric = s.match(
      /(?:^|\s)(\d{1,2})[./-](\d{1,2})(?:[./-](\d{2,4}))?(?=\s|$)/,
    );
  let datePart = "",
    n,
    month,
    year;
  if (exact) {
    date = exact[0];
    datePart = date;
  } else if (numeric) {
    [, n, month, year] = numeric;
    datePart = numeric[0];
  } else if (monthIndex !== -1) {
    month = monthIndex + 1;
    const names = months[monthIndex].join("|");
    const match = s.match(
      new RegExp(
        "(?:^|\\s)(?:(\\d{1,2})\\s*(?:" +
          names +
          ")|(?:" +
          names +
          ")\\s*(\\d{1,2}))(?:[ ,]+(20\\d\\d))?(?=\\s|$|[,.!?।])",
      ),
    );
    if (!match) return { issue: "clarify" };
    n = match[1] || match[2];
    year = match[3];
    datePart = match[0];
  } else if (context) {
    let bare = s.match(
      /^(?:on |date |tarikh |तारीख )?(\d{1,2})(?:\s*(?:ko|को|तारीख|தேதி|morning|evening|afternoon|shaam|sham|dopahar|subah|सुबह|शाम|दोपहर|காலை|மாலை|மதியம்))?[.!।]?$/,
    );
    if (bare) {
      n = bare[1];
      datePart = n;
      let next = available(now)
        .split(", ")
        .find((d) => +d.slice(8) === +n);
      month = next ? +next.slice(5, 7) : m;
      year = next ? +next.slice(0, 4) : y;
    }
  }
  if (n !== undefined) {
    year = year
      ? +year < 100
        ? 2000 + Number(year)
        : Number(year)
      : y + Number(m === 12 && +month === 1);
    date = year + "-" + pad(month) + "-" + pad(n);
  }
  if (
    ["next week", "agle hafte", "अगले हफ्ते", "அடுத்த வாரம்"].some((x) =>
      s.includes(x),
    )
  )
    return { issue: "range" };
  if (wd === 0) return { issue: "sunday" };
  if (wd >= 0) {
    if (date && dow(date) !== wd) return { issue: "clarify" };
    date = day(now, (wd - dow(today) + 7) % 7);
  }
  let offset = s.match(/\bin (\d+) days?\b/);
  if (offset) {
    date = day(now, Math.min(30, +offset[1]));
    datePart = offset[0];
  }
  if (date && !valid(date, now))
    return { issue: dow(date) === 0 ? "sunday" : "range" };
  let t = datePart ? s.replace(datePart, " ") : s;
  let periods = [
    /morning|subah|subha|सवेरे|सुबह|காலை|kaalai/,
    /afternoon|noon|dop[ae]?h?a?r|दोपहर|மதியம்|பிற்பகல்|madhiyam/,
    /evening|sha+m|शाम|மாலை|maalai/,
  ];
  let matches = periods.map((r) => r.test(t));
  if (matches.filter(Boolean).length > 1) return { issue: "clarify" };
  slot = ["morning", "afternoon", "evening"][matches.indexOf(true)];
  let clock = t.match(
    /(?:^|\s)(\d{1,2})(?::(\d{2}))?\s*(am|pm|baj[ae]y?|बजे|மணி|mani|o'clock)?(?=$|\s|[,.!।?])/,
  );
  if (clock && (clock[2] || clock[3] || date || slot || /\bat\s+\d/.test(t))) {
    let h = +clock[1],
      suffix = clock[3];
    if (
      h > 23 ||
      h === 0 ||
      +clock[2] > 59 ||
      (h > 12 && ["am", "pm"].includes(suffix))
    )
      return { issue: "clarify" };
    if (suffix === "am" && h === 12) h = 0;
    if (
      h < 12 &&
      (suffix === "pm" ||
        (suffix !== "am" && slot !== "morning" && (h < 8 || slot)))
    )
      h += 12;
    let bucket =
      h >= 8 && h < 12
        ? "morning"
        : h >= 12 && h < 17
          ? "afternoon"
          : h >= 17 && h < 21
            ? "evening"
            : null;
    if (!bucket || (slot && slot !== bucket)) return { issue: "clarify" };
    slot = bucket;
  }
  // Keep conversational filler, but never silently reuse an old day for an
  // unrecognized day-like token or a negated time preference.
  if (
    context &&
    !date &&
    /\b(?:[a-z]{2,}v[aei]r|[a-z]+d[ae]y|[a-z]+waar|sund[a-z]+|tom[oar]+[a-z]*|weekend)\b/.test(
      t,
    )
  )
    return { issue: "clarify" };
  if (
    (slot || date) &&
    /\b(?:except|not (?:in |the )?(?:morning|evening|afternoon|today|tomorrow)|avoid|no (?:morning|evening|afternoon)|(?:morning|evening|afternoon) (?:won't|doesn't|doesnt|wont|isn't)|(?:shaam|subah|kal|aaj) nahi)\b|(?:शाम|सुबह|कल) नहीं|வராத/.test(
      t,
    )
  )
    return { issue: "clarify" };
  return { date, slot };
}
