import test from "node:test";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import {service} from "../core/service.mjs";
import {database} from "../core/sqlite.mjs";
import {fallback} from "../core/fallback.mjs";
import {contactId,incoming,unanswered} from "../core/voice.mjs";
import {stop} from "../core/intent.mjs";

const start=Date.parse("2026-12-27T04:30:00Z");
function settings() {
  return {
    DB: database(), DATA_SECRET: crypto.randomUUID(),
    ADMIN_TOKEN: crypto.randomUUID(), TMS_KEY: "tenant",
  };
}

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
test("normalized mobile suppression and multilingual voice opt-outs survive upgrades",async()=>{
  const env=settings();
  assert.equal(await contactId(env,"missing"),null);
  assert.equal(await contactId(env,"09000000001"),await contactId(env,"+91 90000 00001"));
  for(const word of ["STOP","स्टॉप","ஸ்டாப்","don't call me","please stop calling"]) assert.ok(stop(word),word);
});
async function fixture(t){
  const env=settings();
  let now=start;
  t.mock.method(Date,"now",()=>now);
  const requests=[],event={awb:"TEST1",ndr_id:"NDR1",brand:"Wakefit",
    customer:{name:"Anaya",phone:"+919000000001",preferred_language:"en"},
    address:{city:"Pune"},reason_code:"CUSTOMER_NOT_REACHABLE"};
  t.mock.method(globalThis,"fetch",async(url,init)=>{
    requests.push(new URL(url).pathname);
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
  requests.length=0;
  return {requests,chat,sweep,advance:min=>{now=start+min*60000},event,admin,staff,customer,req,details:()=>req("cases/"+id,undefined,staff)};
}
test("silent customer gets one reminder, one browser prompt and a handoff, without provider requests", async t => {
  const {sweep,chat,requests,details}=await fixture(t);
  await sweep(30);
  assert.equal((await chat()).events.length,2);
  await sweep(59);
  assert.equal((await chat()).ringing,false);
  await sweep(60);
  assert.equal((await chat()).ringing,true);
  await sweep(61);
  await sweep(62);
  assert.equal((await chat()).ringing,false);
  await chat({voice:"answered"},409);
  await sweep(90);
  const c=await details();
  assert.equal(c.state,"Needs help");
  assert.equal(c.events.filter(e=>e.text==="In-app voice reminder offered").length,1);
  assert(c.events.some(e=>e.text==="In-app voice reminder missed"));
  assert.deepEqual(requests,[]);
});
test("the customer poll also advances live browser reminders",async t=>{
  const {chat,advance,details}=await fixture(t);
  advance(30);
  assert.equal((await chat()).events.length,2);
  advance(60);
  assert((await chat()).ringing);
  await chat({voice:"answered"});
  await chat({text:"I want a human"});
  assert.equal((await details()).state,"Needs help");
});
for(const voice of ["answered","declined"]) {
  test("web prompt accepts "+voice+" exactly once and cannot confirm a booking",async t=>{
    const {chat,sweep,details,requests}=await fixture(t);
    await chat({voice},409);
    await sweep(30); await sweep(60);
    assert.equal((await chat()).ringing,true);
    await chat({voice,text:"yes"},403);
    await chat({voice:"book"},409);
    assert.equal((await chat({voice})).ringing,false);
    await chat({voice},409);
    const c=await details();
    assert(c.events.some(e=>e.text.endsWith("· "+voice)));
    assert.equal(c.state,"Waiting");
    await sweep(90);
    assert.equal((await details()).state,"Needs help");
    assert.deepEqual(requests,[]);
  });
}
test("a customer reply cancels the next reminder",async t=>{
  const {chat,sweep,details}=await fixture(t);
  await sweep(30);
  await chat({text:"Please get a human"});
  await sweep(60);
  assert.equal((await chat()).ringing,false);
  assert.equal((await details()).state,"Needs help");
});
test("STOP dismisses an open invitation and prevents subsequent reminders",async t=>{
  const {chat,sweep,details}=await fixture(t);
  await sweep(30);await sweep(60);
  assert((await chat()).ringing);
  const stopped=await chat({text:"STOP"});
  assert.equal(stopped.state,"Opted out");
  assert.equal(stopped.ringing,false);
  await sweep(90);
  assert.equal((await details()).state,"Opted out");
});
test("channel configuration is admin-only and read-only",async t=>{
  const {req,admin,customer,staff,requests}=await fixture(t);
  const path="admin/channels?mode=live";
  for(const token of [customer,staff]) await req(path,undefined,token,403);
  assert.deepEqual(await req(path,undefined,admin),{voice:"browser",model:null,provider:"offline"});
  await req(path,{language:"en",confirm:"test"},admin,405);
  assert.deepEqual(requests,[]);
});
test("a human, operator, customer message or pending write blocks the voice invitation",()=>{
  const base={state:"Waiting",voice:{status:"ringing",until:start+1000},events:[]};
  for(const change of [{state:"Human"},{assignee:"staff"},{job:{}},{pending:{}},{events:[{role:"operator"}]},{events:[{role:"customer"}]}]) {
    assert.equal(unanswered({...base,...change}),false);
    assert.equal(incoming({...base,...change},start),false);
  }
});
test("the tracked environment template has all 13 settings and no credentials",()=>{
  const content=readFileSync(new URL("../.env.example",import.meta.url),"utf8");
  const rows=content.split(/\r?\n/).filter(l=>l && !l.startsWith("#")).map(l=>l.split("="));
  assert.equal(rows.length,13);
  assert.deepEqual(Object.fromEntries(rows),{
    HOST:"127.0.0.1",PORT:"3000",DATA_SECRET:"",ADMIN_TOKEN:"",ENABLE_EVAL:"0",
    TMS_KEY:"",AUTO_POLL:"0",DB_PATH:"desk.sqlite",LLM_API_KEY:"",LLM_ENDPOINT:"",
    LLM_MODEL:"",LLM_PROVIDER:"off",GROQ_API_KEY:""
  });
  const ignore=readFileSync(new URL("../.gitignore",import.meta.url),"utf8").split(/\r?\n/).map(x=>x.replace(/^\//,""));
  for (const f of ["app.js","app.css","app.js.LEGAL.txt"]) assert(ignore.includes("public/"+f));
});
