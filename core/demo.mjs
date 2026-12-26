import { openCase, turn, day, valid, add, reasons } from "./agent.mjs";
export const fake = {
  pin: async (pin) => !["999999", "000000", "123456"].includes(pin),
  write: async () => {},
};
export function draft(name, reason, lang, brand, city, amount, item, at, n) {
  let c = openCase(
    {
      awb:
        "DLV" +
        (n ??
          crypto.randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase()),
      customer: { name, preferred_language: lang },
      reason_code: reason,
      brand,
      address: { city },
      cod_amount: amount,
      items: [{ name: item }],
      attempt_no: 1,
      attempted_at: new Date(at - 180000).toISOString(),
    },
    at,
  );
  c.demo = true;
  return c;
}
export async function seed() {
  let rows = [
    [
      "Aarav Sharma",
      0,
      "en",
      "boAt",
      "Bengaluru",
      1499,
      "Airdopes 141",
      "Sorry, I was at work. Can you deliver tomorrow evening?",
    ],
    [
      "Priya Nair",
      1,
      "en",
      "Mamaearth",
      "Mumbai",
      749,
      "Vitamin C Face Wash",
      "I moved last week. I need to change the address.",
    ],
    [
      "Rohit Kumar",
      4,
      "hinglish",
      "Snitch",
      "Delhi",
      1299,
      "Linen shirt",
      "Kya main UPI se pay kar sakta hoon?",
    ],
    [
      "Sneha Iyer",
      2,
      "ta",
      "Plum",
      "Chennai",
      599,
      "Green Tea Toner",
      "நாளை காலை வாருங்கள்.",
    ],
    [
      "Kabir Singh",
      3,
      "hi",
      "Wakefit",
      "Lucknow",
      899,
      "Cotton pillow",
      "कर्मचारी से बात करनी है",
    ],
    [
      "Meera Joshi",
      0,
      "en",
      "Bewakoof",
      "Pune",
      549,
      "Graphic tee",
      "tomorrow morning",
      "Yes",
    ],
    [
      "Ananya Rao",
      4,
      "en",
      "Sugar Cosmetics",
      "Hyderabad",
      999,
      "Lip tint",
      "Send a payment link",
      "Yes",
    ],
    [
      "Arjun Patel",
      3,
      "en",
      "Snitch",
      "Mumbai",
      1399,
      "Denim jacket",
      "Return it",
      "Yes",
    ],
    [
      "Diya Verma",
      1,
      "en",
      "Plum",
      "Delhi",
      649,
      "Cleanser",
      "House 62, Model Town, near City Park, 110009",
      "Yes",
    ],
    ["Vikram Das", 0, "hi", "boAt", "Patna", 1099, "Earphones"],
    [
      "Dev Shah",
      2,
      "en",
      "Bewakoof",
      "Pune",
      849,
      "Joggers",
      "Can you deliver today evening?",
    ],
    [
      "Kavya Menon",
      4,
      "en",
      "Mamaearth",
      "Chennai",
      599,
      "Face serum",
      "Pay online",
      "yes",
    ],
  ];
  return Promise.all(
    rows.map(
      async ([name, r, lang, brand, city, amount, item, msg, yes], i) => {
        let at = Date.now() - (8 + i * 4) * 60000;
        let c = draft(
          name,
          reasons[r],
          lang,
          brand,
          city,
          amount,
          item,
          at,
          8274103621 - i * 371,
        );
        if (msg) {
          if (!valid(day(at, 1), at))
            msg = msg
              .replace("tomorrow", "day after tomorrow")
              .replace("நாளை", "நாளை மறுநாள்");
          await turn(c, msg, fake, at + 300000);
        }
        if (yes) await turn(c, yes, fake, at + 360000);
        return c;
      },
    ),
  );
}
