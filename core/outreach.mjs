import { unanswered } from "./voice.mjs";
import { modelConfig } from "./fallback.mjs";
import { add, tick } from "./agent.mjs";
import { response, fail } from "./access.mjs";

export function channels(env, post) {
  if (post) return fail(405, "Read only");
  const model = modelConfig(env);
  return response({
    provider: model?.provider || "offline",
    model: model && model.provider !== "custom" ? model.model : null,
    voice: "browser",
  });
}

export function outreach({ save, flag, suppressed }) {
  return async function sweep(c, tenant) {
    const now = Date.now();
    if (!c.due || now < c.due) return;
    if (await suppressed(c)) {
      c.state = "Opted out";
      c.due = null;
    } else if (c.state !== "Waiting") {
      c.due = null;
    } else if (tenant !== "eval" && c.voiceAt && c.reminded && !c.voice &&
               now < c.handoffAt && unanswered(c)) {
      c.due = c.handoffAt;
      const rules = await flag("brand:" + tenant + ":" + c.brand);
      if (rules && !JSON.parse(rules).languages.includes(c.lang)) {
        add(c, "event", "Voice reminder skipped · language restriction");
      } else {
        c.voice = { status: "ringing", until: Math.min(now + 120000, c.handoffAt) };
        add(c, "event", "In-app voice reminder offered");
      }
    } else {
      if (c.voice?.status === "ringing") {
        c.voice.status = "missed";
        add(c, "event", "In-app voice reminder missed");
      }
      const first = !c.reminded;
      tick(c, now);
      if (first && tenant !== "eval" && c.reminded && unanswered(c)) {
        c.handoffAt = c.due;
        c.voiceAt = c.due = now + 1800000;
      }
    }
    await save(c);
  };
}
