import { digest } from "./access.mjs";

// Retain the original suppression key so previously opted-out contacts stay muted.
export async function contactId(env, value) {
  const digits = String(value ?? "").replace(/[\s()-]/g, "");
  const match = digits.match(/^(?:\+?91|0)?([6-9]\d{9})$/);
  if (!match) return null;
  return "voice-stop:" + await digest([env.DATA_SECRET, "india", "+91" + match[1]].join("|"));
}

export function unanswered(c) {
  return c.state === "Waiting" && !c.job && !c.assignee && !c.pending &&
    !c.events.some(e => e.role === "customer" || e.role === "operator");
}

export function incoming(c, now = Date.now()) {
  return c.voice?.status === "ringing" && c.voice.until > now && unanswered(c);
}
