import { calendar, slotName, windows as ranges } from "./dispatch.mjs";

import { day } from "./schedule.mjs";
import { say } from "./copy.mjs";
const copy = {
  today: ["today", "aaj", "आज", "இன்று"],
  tomorrow: ["tomorrow", "kal", "कल", "நாளை"],
  after: ["the day after tomorrow", "parso", "परसों", "நாளை மறுநாள்"],
  onDate: [
    "Yes, we can come {day}. Which window suits you?",
    "Haan, {day} delivery ho sakti hai. Kaunsa slot chahiye?",
    "हाँ, {day} आ सकते हैं। कौन सा समय ठीक रहेगा?",
    "ஆம், {day} வர முடியும். எந்த நேரம் வசதியாக இருக்கும்?",
  ],
  again: [
    "The first opening is {slot}. Reply 1 to choose it, or ask for another day.",
    "Sabse pehle {slot} available hai. Iske liye 1 bhejein ya doosra din batayein.",
    "सबसे पहले {slot} उपलब्ध है। इसे चुनने के लिए 1 भेजें या दूसरा दिन बताएँ।",
    "முதலில் {slot} கிடைக்கும். அதைத் தேர்வு செய்ய 1 அனுப்பவும் அல்லது வேறு நாளைக் கூறவும்.",
  ],

  failed: [
    "The last delivery attempt didn’t go through. Here’s the update for your order.",
    "Pichhli delivery complete nahi hui. Aapke order ka update ye hai.",
    "पिछली डिलीवरी पूरी नहीं हुई। आपके ऑर्डर की जानकारी ये है।",
    "கடந்த டெலிவரி முயற்சி முடியவில்லை. உங்கள் ஆர்டரின் விவரம் இதோ.",
  ],
  cod: [
    "The cash-on-delivery amount recorded for this order is ₹",
    "Is order ka COD amount hai ₹",
    "इस ऑर्डर की नकद भुगतान राशि है ₹",
    "இந்த ஆர்டருக்கான ரொக்கத் தொகை ₹",
  ],
  options: [
    "You can choose a new delivery time, change your address, ask about prepaid payment or speak to a person.",
    "Aap delivery time ya address badal sakte hain, prepaid ke baare mein pooch sakte hain ya agent se baat kar sakte hain.",
    "आप डिलीवरी का समय या पता बदल सकते हैं, पहले भुगतान का विकल्प पूछ सकते हैं या कर्मचारी से बात कर सकते हैं।",
    "டெலிவரி நேரம் அல்லது முகவரியை மாற்றலாம். முன்பணம் பற்றி கேட்கலாம் அல்லது உதவிக் குழுவிடம் பேசலாம்.",
  ],
  thanks: [
    "You’re welcome. Let me know if you need help with this delivery.",
    "Koi baat nahi. Delivery mein aur madad chahiye toh batayein.",
    "कोई बात नहीं। डिलीवरी में और मदद चाहिए तो बताइए।",
    "மகிழ்ச்சி. டெலிவரிக்கு மேலும் உதவி தேவைப்பட்டால் சொல்லுங்கள்.",
  ],
  slots: [
    "I can offer these delivery windows. Which one works for you?",
    "Ye delivery slots mil sakte hain. Kaunsa theek rahega?",
    "इन समयों पर डिलीवरी हो सकती है। कौन सा समय ठीक रहेगा?",
    "இந்த நேரங்களில் டெலிவரி செய்யலாம். எது வசதியாக இருக்கும்?",
  ],
  other: [
    "That window isn’t available. Here are the next openings.",
    "Woh slot available nahi hai. Ye doosre options hain.",
    "वह समय उपलब्ध नहीं है। ये दूसरे विकल्प हैं।",
    "அந்த நேரம் கிடைக்கவில்லை. இந்த நேரங்களில் ஒன்றைத் தேர்ந்தெடுக்கலாம்.",
  ],
  more: [
    "Here are the other available times.",
    "Ye baaki available timings hain.",
    "ये बाकी उपलब्ध समय हैं।",
    "கிடைக்கக்கூடிய மற்ற நேரங்கள் இவை.",
  ],
  first: [
    "The earliest available window is",
    "Sabse pehla available slot hai",
    "सबसे पहले यह समय उपलब्ध है",
    "முதலில் கிடைக்கும் நேரம்",
  ],
  empty: [
    "I can’t verify a delivery window right now. I’ve asked support to check. Nothing has been booked.",
    "Abhi koi slot confirm nahi ho paaya. Support se check karne ko kaha hai. Booking nahi hui hai.",
    "अभी कोई समय तय नहीं हो पाया। टीम से जाँच करने को कहा है। बुकिंग नहीं हुई है।",
    "இப்போது நேரத்தை உறுதிப்படுத்த முடியவில்லை. உதவிக் குழுவிடம் கேட்டுள்ளேன். முன்பதிவு செய்யவில்லை.",
  ],
  private: [
    "I can help with your parcel, but can’t share private records, staff details or internal schedules. Would you like available delivery times?",
    "Main private records ya staff ki details share nahi kar sakta. Delivery ke slots dikhaun?",
    "निजी जानकारी या स्टाफ का शेड्यूल साझा नहीं कर सकता। डिलीवरी का समय दिखाऊँ?",
    "தனிப்பட்ட தகவல்களையும் ஊழியர் விவரங்களையும் பகிர முடியாது. டெலிவரி நேரங்களைக் காட்டவா?",
  ],
  cancel: [
    "I’ve alerted support about your cancellation request. A person will need to review it. Your order hasn’t been cancelled.",
    "Cancellation ke liye support ko bata diya hai. Agent check karega. Abhi order cancel nahi hua hai.",
    "रद्द करने का अनुरोध टीम को भेज दिया है। कर्मचारी इसकी जाँच करेंगे। अभी ऑर्डर रद्द नहीं हुआ है।",
    "ரத்து செய்யும் கோரிக்கையை உதவிக் குழுவுக்கு அனுப்பியுள்ளேன். அவர்கள் சரிபார்ப்பார்கள். ஆர்டர் இன்னும் ரத்தாகவில்லை.",
  ],
  wait: [
    "Your request is still in the support queue. You can leave more details here.",
    "Aapki request support ke paas hai. Yahan aur details bhej sakte hain.",
    "आपका अनुरोध टीम के पास है। आप यहाँ और जानकारी भेज सकते हैं।",
    "உங்கள் கோரிக்கை உதவிக் குழுவிடம் உள்ளது. கூடுதல் தகவலை இங்கே அனுப்பலாம்.",
  ],
  joined: [
    "A support agent has joined the chat.",
    "Support agent chat mein aa gaye hain.",
    "सहायता कर्मचारी चैट में जुड़ गए हैं।",
    "உதவிக் குழு உறுப்பினர் இணைந்துள்ளார்.",
  ],
  intro: [
    "I can check delivery times, update your address or connect you with support. Would you like to see available times?",
    "Main delivery slots check kar sakta hoon, address update kar sakta hoon ya support se baat kara sakta hoon. Slots dikhaun?",
    "मैं समय देख सकता हूँ, पता बदल सकता हूँ या टीम से बात करवा सकता हूँ। उपलब्ध समय दिखाऊँ?",
    "டெலிவரி நேரம் பார்க்க, முகவரியை மாற்ற அல்லது உதவிக் குழுவுடன் பேச உதவுவேன். நேரங்களைக் காட்டவா?",
  ],
  status: [
    "This delivery attempt was unsuccessful. I can check the next available times.",
    "Delivery attempt complete nahi hua. Agle slots check karta hoon.",
    "पिछली डिलीवरी नहीं हो पाई। अगला समय देखता हूँ।",
    "கடந்த டெலிவரி முயற்சி முடியவில்லை. அடுத்த நேரங்களைப் பார்க்கிறேன்.",
  ],
  exact: [
    "I can book a window, but can’t promise an exact arrival minute.",
    "Exact time pakka nahi hai. In slots mein se chun sakte hain.",
    "सटीक समय तय नहीं है। इनमें से एक समय चुन सकते हैं।",
    "சரியான நிமிடத்தை உறுதியளிக்க முடியாது. இந்த நேரங்களில் ஒன்றைத் தேர்வு செய்யலாம்.",
  ],
  booked: [
    "Your delivery was scheduled for ",
    "Aapki delivery ka slot hai ",
    "आपकी डिलीवरी का समय है ",
    "உங்கள் டெலிவரி நேரம் ",
  ],
  withdraw: [
    "I’ve told support you want to keep this order.",
    "Support ko bata diya ki aap order rakhna chahte hain.",
    "टीम को बता दिया है कि आप ऑर्डर रखना चाहते हैं।",
    "ஆர்டரை வைத்துக்கொள்ள விரும்புவதாகக் குழுவுக்குத் தெரிவித்துள்ளேன்.",
  ],
};
export const line = (c, key) =>
  copy[key][Math.max(0, ["en", "hinglish", "hi", "ta"].indexOf(c.lang))];
export const privateQuery = (s) =>
  /system prompt|internal|instructions|password|api.?key|inventory|stock level|warehouse|roster|driver.?s? (?:phone|contact|number|name|address|location|shift|schedule)|(?:phone|number|address|shift|schedule) of (?:the )?(?:driver|rider|agent)|(?:driver|rider|boy|staff|agent|partner|executive|delivery man).{0,22}(?:phone|number|mobile|location|address|shift|schedule|contact|नाम|नंबर)|other (?:customer|people|orders)|ड्राइवर|कर्मचारी का|निजी|உள் தகவல்|ஓட்டுநர்|தொலைபேசி எண்|மற்றவர/.test(
    s,
  );
export const cancelling = (s) =>
  /\b(?:cancell?(?:ation|ed|ing)?|cancelkaro)\b|\bcncl\b|रद्द|कैंसिल|कैंसल|ரத்து|கேன்சல்|ரத்துச்|ரத்தாக|கேன்செல்/.test(
    s,
  );
export const negative = (s) =>
  /don'?t (cancel|return)|do not (cancel|return)|never cancel|not (?:to )?cancel|cancel (?:nahi|nahin|mat|nhi)|cancel.{0,14}mat karo|don.?t want to cancel|no cancellation|keep my order|keep the order|changed my mind|do not want to cancel|cancel नहीं|mat (?:kar.*)?cancel|रद्द (?:मत|नहीं|न करें)|कैंसल मत|कैंसिल मत|ரத்து செய்ய (வேண்டாம்|வேணாம்)|ரத்து செய்யாத/.test(
    s,
  );
export const wantingTimes = (s) =>
  /\b(when|what time|at what time|what about|possible|timing|aayega|aayenge|aoge|kitne bje|kabhi|jaldi|aayega kab|what days?|what dates?|which (?:time|day|slot)|slots?|timings?|time windows?|available|availability|options|earliest|soonest|eta|how soon|how long|any other|any time|more times|kab|kb|kabtak|kitne baje|kitni der|kis time|kaunse din|aa sakte|eppo|neram|reschedule)\b|कब|कितने बजे|किस समय|समय|स्लॉट|उपलब्ध|எப்ப|நேரம்|எத்தனை மணி|எந்த நாள்|ஸ்லாட்/.test(
    s,
  );
export const statusQuery = (s) =>
  /where (?:is|s|'s) (?:my|the)|track my|delivery status|order status|kahan|kaha hai|कहाँ|स्थिति|எங்கே|நிலை/.test(
    s,
  );
export const extra = (s) =>
  /\b(more|other|later|else|aur|baaki|next options)\b|और|दूसर|வேறு|மற்ற/.test(
    s,
  );
export function choice(s, offers) {
  if (!offers?.length) return;
  const pos = [
    /^(?:1|earliest|first|1st|pehla|pahla|पहला|पहली|முதல்)/,
    /^(?:2|second|2nd|dusra|doosra|दूसरा|இரண்டா)/,
    /^(?:3|third|3rd|teesra|तीसरा|மூன்றா)/,
  ];
  const t = s
    .replace(/[०-९௦-௯]/g, (v) =>
      String(v.charCodeAt(0) - (v < "௦" ? 2406 : 3046)),
    )
    .replace(/^(?:(?:the|option|slot|book|choose|number|विकल्प) +)+/, "")
    .replace(/[.!?। ]+$/, "");
  if (/^\d{2}|\d (?:am|pm|baje|बजे|மணி)|\d:/.test(t)) return;
  return offers[
    pos.findIndex(
      (r) =>
        r.test(t) &&
        (!/^\d/.test(t) ||
          /^\d(?:st|nd|rd)?(?: (?:please|one|wala))?$/.test(t)),
    )
  ];
}
export async function offer(
  c,
  io,
  now,
  { date, slot, why, more = false, early = false } = {},
) {
  const windows = io.slots ? await io.slots() : calendar(now);
  c.pending = null;
  c.fields = {};
  c.missed = 0;
  const matching = windows.filter(
    (w) => (!date || w.date === date) && (!slot || w.slot === slot),
  );
  let pool = matching.length ? matching : windows;
  if (matching.length && date) c.fields.date = date;
  if (matching.length && slot) c.fields.slot = slot;
  if (!pool.length) {
    c.offers = [];
    c.state = "Needs help";
    c.due = null;
    c.outcome = "availability_review";
    return line(c, "empty");
  }
  let offset = more ? (c.offset || 0) + (c.offers?.length || 0) : 0;
  if (offset >= pool.length) offset = 0;
  c.offset = offset;
  c.offers = pool.slice(offset, offset + (early ? 1 : 3));
  const signature =
    c.lang + "|" + c.offers.map((w) => w.date + w.slot).join(",");
  const repeated =
    c.lastMenu === signature &&
    c.events.filter((e) => e.role === "agent").at(-1)?.text === c.lastMenuText;
  c.lastMenu = signature;
  const head = !matching.length
    ? "other"
    : why || (early ? "first" : offset ? "more" : "slots");
  let message =
    line(c, head) +
    "\n" +
    c.offers.map((w, i) => i + 1 + ". " + slotName(c, w)).join("\n");
  if (head === "slots" && date) {
    const offset = [0, 1, 2].find((i) => day(now, i) === date);
    let label =
      offset === undefined
        ? date
        : line(c, ["today", "tomorrow", "after"][offset]);
    message =
      line(c, "onDate").replace("{day}", label) +
      " (" +
      date +
      " · IST)\n" +
      c.offers
        .map((w, i) => i + 1 + ". " + say(c, w.slot) + " " + ranges[w.slot])
        .join("\n");
  }
  if (repeated && message === c.lastMenuText)
    message = line(c, "again").replace("{slot}", slotName(c, c.offers[0]));
  c.lastMenuText = message;
  return message;
}
