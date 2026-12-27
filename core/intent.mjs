// Local intent guards. Raw messages remain inside the service.
export function stop(input) {
  const s = input
    .normalize("NFKC")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  // Match requests clause by clause so a landmark cannot override an explicit opt-out.
  return s.split(/[.!?;।\n]+/).some((part) => {
    const q = part.trim();
    if (
      !q ||
      /\b(?:dont|do not|never|not|wont|cant|cannot|no need to|dont want to|do not want to) (?:please )?(?:stop|opt[ -]?out|unsubscribe)\b|\b(?:stop|unsubscribe|band) (?:mat|nahi|nhi)|बंद (?:नहीं|मत|न करें)|நிறுத்த வேண்டாம்|நிறுத்தாத/.test(
        q,
      )
    )
      return false;
    if (
      /\b(?:unsubscribe|opt[ -]?out)\b|\b(?:dont|do not|never) (?:ever )?(?:send (?:me )?(?:any |more )?(?:texts?|messages?|sms|updates)|(?:text|message|contact|notify|ping|whatsapp|call) me)\b|\b(?:no more|dont want|do not want|dont send|do not send|please stop sending) (?:me )?(?:any |more |these |any more )*(?:whatsapp )?(?:texts?|messages?|sms|notifications?|updates?)\b/.test(
        q,
      )
    )
      return true;
    if (
      /\b(?:msgs?|messages?|sms|text|whatsapp|updates?) (?:bhejna |karna |aana )?(?:band (?:kar|kr)|mat (?:karo|bhej))|(?:मैसेज|मेसेज|संदेश|एसएमएस|मैसेजेस|व्हाट्सएप).{0,24}(?:बंद|मत भेज|नहीं चाहिए|न भेज)|(?:செய்தி|மெசேஜ்|தகவல்|எஸ்எம்எஸ்).{0,30}(?:நிறுத்த|வேண்டாம்|அனுப்பாத)|^(?:நிறுத்து|बंद करें|स्टॉप|स्टाप|ஸ்டாப்)$|(?:msg|message|sms) (?:anuppa |anupa )?(?:vendam|venam|anupatha)/.test(
        q,
      )
    )
      return true;
    const clean = q.replace(
      /\b(?:bus|auto|metro|train|last|next|first|pit|pickup|truck|at the|near the|near) (?:\w+ )?stop\b|\bstop (?:by|at|near|outside|opposite|in front of|the delivery|my delivery|delivery|the order|my order|order|the parcel|the shipment|payment|the driver)\b/g,
      " ",
    );
    return (
      /\bstop\b(?:$|[,:\s-]*(?:please|now|it|this|all|any|text(?:ing|s)?|messag(?:ing|es?)|whatsapp|sms|notifications?|updates?|sending|contacting|calling|pinging|bhejna|kar[on]|the (?:messages|texts|notifications))\b|[,:\s-]+$)/.test(
        clean.trim(),
      ) || /^(?:please |kindly )?stop[,!]/.test(clean.trim())
    );
  });
}

export function paymentIntent(s) {
  if (
    !/\b(?:upi|pre[ -]?paid|online|payment link|pay now|pay digitally|digital payment|g[ -]?pay|google ?pay|phone ?pe|pay ?tm|bhim|qr(?: ?code)?|(?:debit |credit )?card)\b|ऑनलाइन|भुगतान लिंक|यूपीआई|गूगल पे|फोनपे|पेटीएम|कार्ड|क्यूआर|ஆன்லை|இணைப்பு|கார்டு|யூபிஐ|பேடிஎம்/.test(
      s,
    )
  )
    return null;
  if (
    /(?:greeting|birthday|gift|id|business|pan|visiting|ration) card|(?:lost|forgot) my card|already paid|already prepaid|paid (?:via|by|using)|पहले ही|ஏற்கனவே/.test(
      s,
    )
  )
    return "review";
  if (
    /(?:don'?t|do not|can'?t|cannot|isn'?t working|won'?t work|doesn'?t work|failed|down|unavailable|no |not |nahi|nahin|mat |vendam|venam|नहीं|मत |வேண்டாம்)/.test(
      s
        .replace(/(?:cash|paise|नकद) (?:nahi|nahin|नहीं|is not|not)/g, "")
        .replace(
          /did not have cash|don'?t have cash|no cash|cash nahi hai/g,
          "",
        ),
    )
  )
    return "decline";
  return "prepaid";
}

export const romanTamil = (s) =>
  /\b(?:naa?lai|naalaikku|naaliku|vendam|vendaam|venam|varunga|vaanga|kaalai|kaalaila|maalai|madhiyam|saayankaalam|saa?yangalam|inni?ku|innaikku|enakku|thevai|illai|anupunga|eppo|sari|aama)\b/.test(
    s,
  );
export const refusal = (s) =>
  /\b(?:send (?:it |this |the parcel )?back|return (?:it|this|my|the|to)|never (?:ordered|placed)|did(?:n'?t| not) (?:order|place)|don'?t want|do not want|refuse (?:it|delivery)|thevai (?:illai|illa)|nahi chahiye|wapas|vaapas|vendam|vendaam|venam)\b|नहीं चाहिए|वापस|ऑर्डर नहीं|வேண்டாம்|திருப்பி/.test(
    s,
  );

// One policy for bot intents and operator messages. Never interpret an incentive
// request as a change to the COD amount.
export const financialRequest = (text) =>
  /refund|discount|free (?:shipping|delivery)|cash ?back|coupons?|vouchers?|promo ?code|compensat(?:e|ion)|waiv(?:e|er|ing)|(?:₹|rs\.? ?|inr ?)?\d+(?:\.\d+)?\s*(?:rupees?|rs\.?|inr|%|रुपये)?\s*(?:off\b|less\b|कम)|money back|price (?:cut|reduction)|reduce (?:the )?(?:price|fee|charge)|paisa wapas|paise wapas|chhoot|maaf (?:kar|karo)|छूट|रिफंड|कूपन|वाउचर|मुआवजा|पैसे वापस|शुल्क माफ|தள்ளுபடி|பணத்தைத் திரும்ப|பணம் திரும்ப|கூப்பன்|இழப்பீடு|கட்டணத்தை ரத்து/iu.test(
    text,
  );
export const abusive = (text) =>
  /\b(?:useless|beka+r|go to hell|idiot|fuck\w*|stupid|pagal|chutiya|bloody scam|pathetic service|bakwa+s|bakva+s|fraud|waste of time)\b|बकवास|बेकार|धोखाधड़ी|முட்டாள்|பயனற்ற|மோசடி/iu.test(
    text,
  );
