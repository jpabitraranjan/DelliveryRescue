import {phoneConfig,dial,checkCall,clock,contactId,unanswered} from "./voice.mjs";
import {modelConfig} from "./fallback.mjs";
import {add,tick} from "./agent.mjs";
import {tms} from "./tms.mjs";
import {digest,response,fail} from "./access.mjs";

export async function channels(env,flag,mode,post,body) {
  const cfg=phoneConfig(env), model=modelConfig(env), {day,open}=clock(Date.now());
  const used=await flag("voice-day:"+day);
  const blocked=cfg && await flag(await contactId(env,cfg.phone));
  if (post) {
    if (body.confirm !== "test" || typeof body.language!=="string" ||
        Object.keys(body).length!==2 || mode!=="live")
      return fail(400,"Confirm a test in the TMS workspace");
    if (!cfg?.active || !open || used || blocked || !Object.hasOwn(cfg.flows,body.language))
      return fail(409,"Test call unavailable");
    const result=await dial(env,body.language,async()=>true);
    return response({status:result.status});
  }
  return response({
    provider:model?.provider || "offline",
    model:model && model.provider!=="custom"? model.model:null,
    phone:cfg ? {languages:Object.keys(cfg.flows),end:cfg.end,
      active:cfg.active,open,used:used||null,blocked:!!blocked} : null,
  });
}

export function outreach(env,{save,get,flag,suppressed}) {
  return async function sweep(c,t) {
    const now=Date.now();
    if (!c.due || now<c.due) return;
    if (await suppressed(c)) {
      c.state="Opted out";
      c.due=null;
    } else if (c.state!=="Waiting") {
      c.due=null;
    } else if (c.voiceAt && c.reminded && !c.voice && now<c.handoffAt && unanswered(c)) {
      c.due=c.handoffAt;
      const cfg=t==="live" && env.TMS_KEY && phoneConfig(env,now);
      const byPhone=cfg?.active && Object.hasOwn(cfg.flows,c.lang) && clock(now).open &&
        c.contactId===await contactId(env,cfg.phone);
      const rules=await flag("brand:"+t+":"+c.brand);
      if (rules && !JSON.parse(rules).languages.includes(c.lang)) {
        add(c,"event","Voice reminder skipped · language restriction");
      } else if (!byPhone) {
        c.voice={status:"ringing",until:Math.min(now+120000,c.handoffAt)};
        add(c,"event","In-app voice reminder offered");
      } else {
        // Commit the claim before crossing the network. Recover by handoff, never redial.
        c.voice={status:"reserved"};
        add(c,"event","Voice reminder reserved");
        await save(c);
        let result={status:"blocked"};
        try {
          const account=await digest(env.TMS_KEY);
          const current=await tms(env.TMS_KEY,env.DB,account).lookup(c.awb);
          if (c.ndr && current?.ndr_id===c.ndr && c.id===await digest([env.DATA_SECRET,t,account,c.ndr].join("|")) &&
              await contactId(env,current?.customer?.phone)===c.contactId)
            result=await dial(env,c.lang,async()=>{
              const fresh=await get(c.id,t);
              return fresh?.rev===c.rev && unanswered(fresh) && !(await suppressed(fresh)) &&
                Date.now()<c.handoffAt;
            });
        } catch { result={status:"unverified"}; }
        // Retain any reply, opt-out or takeover that arrived mid-request.
        c=await get(c.id,t);
        if (c?.voice?.status!=="reserved") return;
        c.voice=result;
        add(c,"event","Outbound phone call · "+result.status);
      }
    } else {
      if (c.voice?.status==="submitted" && c.voice.sid) {
        c.voice.status=await checkCall(env,c.voice.sid);
        add(c,"event","Outbound call status · "+c.voice.status);
      }
      if (c.voice?.status==="ringing") {
        c.voice.status="missed";
        add(c,"event","In-app voice reminder missed");
      }
      const first=!c.reminded;
      tick(c,now);
      if (first && t!=="eval" && c.reminded && unanswered(c)) {
        c.handoffAt=c.due;
        c.voiceAt=c.due=now+1800000;
      }
    }
    await save(c);
  };
}
