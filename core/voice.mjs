import { digest } from "./access.mjs";

const DAY = 86400000;
const terminal = new Set(["completed","failed","busy","no-answer","canceled","cancelled"]);
const validId = x => typeof x === "string" && /^[\w-]{1,96}$/.test(x);
export function mobile(value) {
  const digits = String(value ?? "").replace(/[\s()-]/g,"");
  const m = digits.match(/^(?:\+?91|0)?([6-9]\d{9})$/);
  return m ? "+91"+m[1] : null;
}
export async function contactId(env, value) {
  const phone = mobile(value);
  return phone ? "voice-stop:"+await digest([env.DATA_SECRET,"india",phone].join("|")) : null;
}
export function clock(now) {
  const ist = new Date(now+19800000);
  return {day:ist.toISOString().slice(0,10),open:ist.getUTCHours()>=9 && ist.getUTCHours()<19};
}
export function unanswered(c) {
  return c.state==="Waiting" && !c.job && !c.assignee && !c.pending &&
    !c.events.some(e=>e.role==="customer" || e.role==="operator");
}
export function incoming(c, now=Date.now()) {
  return c.voice?.status==="ringing" && c.voice.until>now && unanswered(c);
}

// The pilot deliberately limits real calls to one consented mobile.
// No address, name, order identifier, chat text or arbitrary URL goes to Exotel.
export function phoneConfig(env, now=Date.now()) {
  const start = Date.parse(env.VOICE_START_UTC);
  const end = start + 15*DAY;
  const phone = mobile(env.VOICE_CONSENTED_TO);
  const sid = env.EXOTEL_SID;
  if (env.VOICE_ENABLED!=="1" || !phone || !validId(sid) ||
      !env.EXOTEL_KEY || !env.EXOTEL_TOKEN || !/^\+?\d{8,15}$/.test(env.EXOTEL_CALLER_ID||"") ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/.test(env.VOICE_START_UTC||"") ||
      !Number.isFinite(start) || !["in","sg"].includes(env.EXOTEL_REGION)) return null;
  const zone = env.EXOTEL_REGION==="in" ? "in." : "";
  // ExoML flow IDs use the dashboard URL printed in App Bazaar. This is
  // independent of the regional HTTPS API endpoint that receives the POST.
  const host = env.EXOTEL_FLOW_HOST || "my.exotel.com";
  if (!["my.exotel.com", "my.in.exotel.com"].includes(host)) return null;
  const flows = Object.fromEntries(["en","hi","hinglish","ta"]
    .map(l=>[l,env["EXOTEL_FLOW_"+l.toUpperCase()]])
    .filter(([,id])=>/^\d{1,16}$/.test(id||"")));
  if (!Object.keys(flows).length) return null;
  return {phone,flows,start,end,active:now>=start && now<end,
    api:"https://api."+zone+"exotel.com/v1/Accounts/"+sid+"/Calls/",
    app:"http://"+host+"/"+sid+"/exoml/start_voice/"};
}
export function channelSettings(env) {
  return Object.fromEntries([
    "GROQ_API_KEY","LLM_PROVIDER","VOICE_ENABLED","VOICE_START_UTC","VOICE_CONSENTED_TO",
    "EXOTEL_SID","EXOTEL_REGION","EXOTEL_FLOW_HOST","EXOTEL_CALLER_ID","EXOTEL_TOKEN","EXOTEL_KEY",
    "EXOTEL_FLOW_EN","EXOTEL_FLOW_HI","EXOTEL_FLOW_HINGLISH","EXOTEL_FLOW_TA"
  ].map(k=>[k,env[k]]));
}

async function provider(env,config,path,body,send) {
  const auth=btoa(env.EXOTEL_KEY+":"+env.EXOTEL_TOKEN);
  const result=await send(config.api+path,{
    method:body?"POST":"GET", redirect:"error", signal:AbortSignal.timeout(5500),
    headers:{Authorization:"Basic "+auth, Accept:"application/json",
      ...(body?{"Content-Type":"application/x-www-form-urlencoded"}:{})},
    body,
  });
  if(!result.ok) return {status:result.status>=400&&result.status<500?"rejected":"unknown"};
  const call=(await result.json()).Call;
  if (!validId(call?.Sid)) return {status:"unknown"};
  return {sid:call.Sid,status:terminal.has(call.Status)?call.Status:"submitted"};
}
export async function checkCall(env,sid,send=fetch) {
  const config=phoneConfig(env);
  if (!config?.active || !validId(sid)) return "unknown";
  try {
    const r=await provider(env,config,sid+".json",undefined,send);
    return r.sid===sid ? r.status : "unknown";
  } catch { return "unknown"; }
}
export async function dial(env,lang,stillEligible,send=fetch) {
  const now=Date.now(), cfg=phoneConfig(env,now), {open,day}=clock(now);
  if(!cfg?.active || !Object.hasOwn(cfg.flows,lang) || !open) return {status:"blocked"};
  const stopKey=await contactId(env,cfg.phone);
  const key="voice-day:"+day;
  // Reserve atomically, then release only if the provider was never invoked.
  const claim=await env.DB.prepare(
    "INSERT OR IGNORE INTO flags(k,v) SELECT ?,? WHERE NOT EXISTS (SELECT 1 FROM flags WHERE k=?)"
  ).bind(key,"reserved",stopKey).run();
  if(!claim.meta.changes) return {status:"blocked"};
  let result = {status:"unknown"};
  let dispatched = false;
  try {
    const eligible = await stillEligible();
    const stopped = await env.DB.prepare("SELECT 1 FROM flags WHERE k=?").bind(stopKey).first();
    const at = Date.now();
    if (!eligible || stopped || !clock(at).open || clock(at).day !== day ||
        at < cfg.start || at >= cfg.end) return {status:"blocked"};
    const body = new URLSearchParams({
      From:cfg.phone, CallerId:env.EXOTEL_CALLER_ID, Url:cfg.app+cfg.flows[lang],
      CallType:"trans", TimeLimit:"45", TimeOut:"20",
    });
    result = await provider(env,cfg,"connect.json",body,(...args) => {
      dispatched = true;
      return send(...args);
    });
  } catch {
    if (!dispatched) return {status:"blocked"};
    // A timeout can mean that Exotel accepted the call. Never redial.
  } finally {
    if (!dispatched)
      await env.DB.prepare("DELETE FROM flags WHERE k=? AND v='reserved'").bind(key).run();
  }
  await env.DB.prepare("UPDATE flags SET v=? WHERE k=?").bind(result.status,key).run();
  return result;
}
