// Add overrides by brand. STOP bypasses every brand policy.
const defaults = {
  actions: ["reattempt", "prepaid", "address_update", "rto"],
  languages: ["en", "hinglish", "hi", "ta"],
  tone: "neutral",
};
const rules = { Mamaearth: { tone: "warm" }, Wakefit: { tone: "formal" } };
export const policy = (brand) => ({ ...defaults, ...rules[brand] });
