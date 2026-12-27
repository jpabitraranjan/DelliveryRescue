import test from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import {service} from "../core/service.mjs";
import {database} from "../core/sqlite.mjs";
import {fallback} from "../core/fallback.mjs";
import {phoneConfig,dial,contactId,mobile} from "../core/voice.mjs";
import {stop} from "../core/intent.mjs";

const start=Date.parse("2026-12-27T04:30:00Z");
function settings(){
  return {DB:database(),DATA_SECRET:crypto.randomUUID(),ADMIN_TOKEN:crypto.randomUUID(),
    VOICE_ENABLED:"1",VOICE_START_UTC:"2026-12-27T04:30:00Z",
    VOICE_CONSENTED_TO:"+919000000001",EXOTEL_REGION:"in",EXOTEL_SID:"test01",
    EXOTEL_CALLER_ID:"08000000001",EXOTEL_TOKEN:"private",EXOTEL_KEY:"key",
    EXOTEL_FLOW_HI:"456",EXOTEL_FLOW_EN:"123",TMS_KEY:"tenant"};
}
const response = () => Response.json({Call:{Sid:"abc123",Status:"in-progress"}});

test("Ollama stays on loopback in standalone mode and receives only masked words",async()=>{
  const env={LLM_PROVIDER:"ollama",LLM_API_KEY:"private"};
  assert.equal(fallback(env),undefined);
  let sent;
  const classify=fallback({...env,LOCAL_RUNTIME:true},async(url,init)=>{
    sent={url,init};
    return Response.json({message:{content:'{"intent":"reattempt","slot":"morning","day_offset":null}'}});
  });
  assert.equal((await classify("after breakfast, Anaya +91 9876543210","en")).slot,"morning");
  assert.equal(sent.url,"http://127.0.0.1:11434/api/chat");
  assert.doesNotMatch(JSON.stringify(sent),/Anaya|987654|private|Authorization/i);
  const body=JSON.parse(sent.init.body);
  assert.equal(body.model,"qwen3:1.7b");
  assert.equal(body.think,false);
  assert.equal(body.stream,false);
  assert.equal(body.format.additionalProperties,false);
});
test("Groq free-tier burst guard persists across requests and uses strict JSON",async t=>{
  t.mock.method(Date,"now",()=>start);
  const env={LLM_PROVIDER:"groq",DB:database()};
  assert.equal(fallback(env),undefined);
  env.GROQ_API_KEY="private";
  let n=0;
  const send=async(url,init)=>{
    n++;
    assert.equal(new URL(url).host,"api.groq.com");
    assert.equal(JSON.parse(init.body).response_format.json_schema.strict,true);
    assert.equal(init.headers.Authorization,"Bearer private");
    return Response.json({choices:[{message:{content:'{"intent":"human","slot":null,"day_offset":null}'}}]});
  };
  for(let i=0;i<8;i++) assert.equal((await fallback(env,send)("help","hi")).intent,"human");
  assert.equal(await fallback(env,send)("help","hi"),null);
  assert.equal(n,8);
});
test("consent, language, quiet hours, late opt-out and pilot expiry block calls",async t=>{
  let now=start;
  t.mock.method(Date,"now",()=>now);
  const env=settings();
  assert.equal(mobile("0091 numbers"),null);
  assert.equal(mobile("09000000001"),env.VOICE_CONSENTED_TO);
  assert.equal(phoneConfig({...env,VOICE_ENABLED:"0"}),null);
  assert.equal(phoneConfig({...env,VOICE_CONSENTED_TO:""}),null);
  assert.equal(phoneConfig({...env,EXOTEL_REGION:"bad"}),null);
  let n=0;
  const run=(lang="en",ok=async()=>true)=>dial(env,lang,ok,async()=>{n++;return response()});
  assert.equal((await run("ta")).status,"blocked");
  now=start+9*3600000;
  assert.equal((await run()).status,"blocked");
  now=start+15*86400000;
  assert.equal((await run()).status,"blocked");
  now=start-1;
  assert.equal((await run()).status,"blocked");
  now=start;
  assert.equal((await run("en",async()=>false)).status,"blocked");
  now+=86400000;
  const key=await contactId(env,env.VOICE_CONSENTED_TO);
  await env.DB.prepare("INSERT INTO flags VALUES (?,?)").bind(key,"1").run();
  assert.equal((await run()).status,"blocked");
  assert.equal(n,0);
  for(const word of ["STOP","स्टॉप","ஸ்டாப்","don't call me","please stop calling"]) assert.ok(stop(word),word);
});
test("concurrent sweeps and lost receipts cannot dial twice",async t=>{
  t.mock.method(Date,"now",()=>start);
  const env=settings();
  let n=0;
  const run=()=>dial(env,"en",async()=>true,async()=>{n++;throw Error("dropped")});
  const outcomes=await Promise.all([run(),run(),run()]);
  assert.equal(n,1);
  assert.equal(outcomes.filter(r=>r.status==="unknown").length,1);
  assert.equal((await run()).status,"blocked");
});

async function fixture(t,phone=true){
  const env=settings();
  let now=start;
  t.mock.method(Date,"now",()=>now);
  if(!phone) env.VOICE_ENABLED="0";
  const voice=[],event={awb:"TEST1",ndr_id:"NDR1",brand:"Wakefit",
    customer:{name:"Anaya",phone:env.VOICE_CONSENTED_TO,preferred_language:"en"},
    address:{city:"Pune"},reason_code:"CUSTOMER_NOT_REACHABLE"};
  t.mock.method(globalThis,"fetch",async(url,init)=>{
    if(new URL(url).hostname==="api.in.exotel.com"){
      voice.push({url,init});
      if(init.method==="GET") return Response.json({Call:{Sid:"abc123",Status:"completed"}});
      return response();
    }
    if(init.method==="POST") return Response.json({ok:true});
    return Response.json({data:[event],next_page:null,total:1});
  });
  const req=async(path,body,token,status=200)=>{
    const r=await service(new Request("https://test/api/"+path,{
      method:body?"POST":"GET",headers:{"Content-Type":"application/json",Authorization:"Bearer "+(token||"")},
      body:JSON.stringify(body)}),env);
    assert.equal(r.status,status,path);
    return r.json();
  };
  const login=async(kind,code)=>(await req("login",{kind,code})).token;
  const admin=await login("admin",env.ADMIN_TOKEN);
  await req("sync?mode=live",{},admin);
  const grant=async role=>{
    const g=await req("admin/grants?mode=live",{role,label:"test",awbs:["TEST1"],languages:["en"]},admin,201);
    return login(role,g.token);
  };
  const customer=await grant("customer"),staff=await grant("support");
  const id=(await req("orders",undefined,customer)).orders[0].id;
  const chat=(body,status)=>req("orders/"+id+"/chat",body,customer,status);
  const sweep=async minute=>{now=start+minute*60000;await req("tick",{},admin)};
  return {voice,chat,sweep,event,admin,staff,customer,req,details:()=>req("cases/"+id,undefined,staff)};
}
test("silent case receives one language flow at 60 minutes, then read-only status and support",async t=>{
  const {voice,sweep,chat,details}=await fixture(t);
  await sweep(30);
  assert.equal((await chat()).events.length,2);
  await sweep(59);
  assert.equal(voice.length,0);
  await sweep(60);
  await sweep(61);
  assert.equal(voice.length,1);
  const {url,init}=voice[0];
  assert.equal(url,"https://api.in.exotel.com/v1/Accounts/test01/Calls/connect.json");
  assert.equal(init.body.get("From"),"+919000000001");
  assert.equal(init.body.get("Url"),"http://my.exotel.com/test01/exoml/start_voice/123");
  assert.doesNotMatch(init.body.toString(),/TEST1|Anaya|Pune|Wakefit/);
  await sweep(90);
  assert.equal(voice.length,2);
  assert.equal(voice[1].init.method,"GET");
  const c=await details();
  assert.equal(c.state,"Needs help");
  assert.match(JSON.stringify(c.events),/call status · completed/);
  assert.doesNotMatch(JSON.stringify(c),/9000000001|abc123|private/);
});
test("fresh TMS contact mismatch suppresses the dial",async t=>{
  const {event,sweep,voice}=await fixture(t);
  await sweep(30);
  event.customer.phone="+919000000002";
  await sweep(60);
  assert.equal(voice.length,0);
});
test("a reply before the dial cancels the timer",async t=>{
  const {chat,sweep,voice}=await fixture(t);
  await sweep(30);
  await chat({text:"Please get a human"});
  await sweep(60);
  assert.equal(voice.length,0);
});
test("STOP cancels automatic and manual pilot calls",async t=>{
  const {req,admin,chat,sweep,voice}=await fixture(t);
  await sweep(30);
  await chat({text:"stop calling"});
  await sweep(60);
  await req("admin/channels?mode=live",{language:"en",confirm:"test"},admin,409);
  assert.equal(voice.length,0);
});
test("web reminders can be answered once and never dial",async t=>{
  const {chat,sweep,voice,details}=await fixture(t,false);
  await chat({voice:"answered"},409);
  await sweep(30);await sweep(60);
  assert.equal((await chat()).ringing,true);
  assert.equal((await chat({voice:"answered"})).ringing,false);
  await chat({voice:"answered"},409);
  assert.match(JSON.stringify((await details()).events),/reminder · answered/);
  await sweep(90);
  assert.equal((await details()).state,"Needs help");
  assert.equal(voice.length,0);
});
test("only admins can test the fixed number and no secret reaches their payload",async t=>{
  const {req,admin,customer,staff,voice}=await fixture(t);
  const path="admin/channels?mode=live",body={language:"hi",confirm:"test"};
  for(const token of [customer,staff]) await req(path,body,token,403);
  const config=await req(path,undefined,admin);
  assert.doesNotMatch(JSON.stringify(config),/9000000001|private|test01/);
  await req(path,{...body,phone:"123"},admin,400);
  await req("admin/channels?mode=demo",body,admin,400);
  await req(path,body,admin);
  await req(path,body,admin,409);
  assert.equal(voice.length,1);
  assert.match(voice[0].init.body.get("Url"),/456$/);
});

test("sample environment covers model and voice settings with credentials blank",()=>{
  const file=readFileSync(new URL("../.env.example",import.meta.url),"utf8");
  const values=Object.fromEntries(file.split(/\r?\n/).filter(l=>/^[A-Z_]+=/.test(l)).map(l=>l.split("=")));
  for(const key of ["LLM_API_KEY","LLM_MODEL","LLM_ENDPOINT","GROQ_API_KEY","VOICE_START_UTC","VOICE_CONSENTED_TO",
    "EXOTEL_SID","EXOTEL_KEY","EXOTEL_TOKEN","EXOTEL_CALLER_ID","EXOTEL_FLOW_EN","EXOTEL_FLOW_HI","EXOTEL_FLOW_TA","EXOTEL_FLOW_HINGLISH"])
    assert.equal(values[key],"",key);
  assert.equal(values.VOICE_ENABLED,"0");
  assert.equal(values.LLM_PROVIDER,"off");
  assert.equal(values.EXOTEL_REGION,"in");
  assert.equal(values.EXOTEL_FLOW_HOST,"my.exotel.com");
});
test("flow host follows the account setting independently of the API region",()=>{
  const env=settings();
  assert.match(phoneConfig(env,start).api,/^https:\/\/api\.in\.exotel\.com\//);
  assert.match(phoneConfig({...env,EXOTEL_FLOW_HOST:"my.in.exotel.com"},start).app,/^http:\/\/my\.in\.exotel\.com\//);
  assert.equal(phoneConfig({...env,EXOTEL_FLOW_HOST:"external.invalid"},start),null);
});
test("a pre-dispatch rejection frees the quota, a provider rejection consumes it",async t=>{
  let now=start, sent=0;
  t.mock.method(Date,"now",()=>now);
  const env=settings();
  const run=check=>dial(env,"en",check,async()=>{sent++;return new Response("",{status:403})});
  assert.equal((await run(async()=>false)).status,"blocked");
  assert.equal((await run(async()=>{throw Error("stale")})).status,"blocked");
  assert.equal((await run(async()=>{now=start+9*3600000;return true})).status,"blocked");
  now=start;
  assert.equal(sent,0);
  assert.equal((await run(async()=>true)).status,"rejected");
  assert.equal((await run(async()=>true)).status,"blocked");
  assert.equal(sent,1);
});
