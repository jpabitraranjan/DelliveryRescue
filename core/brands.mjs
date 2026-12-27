// Only validated settings are persisted. STOP is unconditional.
export const defaultRules = {
  actions: ["reattempt", "prepaid", "address_update", "rto"],
  languages: ["en", "hinglish", "hi", "ta"],
  tone: "neutral",
};
const presets = new Map([
  ["Mamaearth", { tone: "warm" }],
  ["Wakefit", { tone: "formal" }],
]);
export const policy = (brand) => ({ ...defaultRules, ...presets.get(brand) });
export function validatePolicy(value) {
  const subset = (a, allowed) =>
    Array.isArray(a) &&
    a.length <= allowed.length &&
    new Set(a).size === a.length &&
    a.every((x) => allowed.includes(x));
  if (
    !value ||
    !["neutral", "warm", "formal"].includes(value.tone) ||
    !subset(value.actions, defaultRules.actions) ||
    !subset(value.languages, defaultRules.languages) ||
    !value.languages.length
  )
    return null;
  return {
    tone: value.tone,
    actions: value.actions,
    languages: value.languages,
  };
}
