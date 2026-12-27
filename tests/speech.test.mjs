import test from "node:test";
import assert from "node:assert/strict";
import { draftWithSpeech, listen, localeFor, narrate } from "../app/speech.mjs";
import { openCase, turn } from "../core/agent.mjs";
import { fake } from "../core/demo.mjs";

function device(local = true) {
  const calls = { started: 0, aborted: 0, spoken: [], statuses: [], drafts: [] };
  const scope = {
    SpeechRecognition: class {
      constructor() {
        if (local) this.processLocally = false;
        calls.session = this;
      }
      start() { calls.started++; }
      abort() { calls.aborted++; this.onend?.(); }
    },
    setTimeout(fn) { calls.timeout = fn; return 1; },
    clearTimeout() { calls.timeout = null; },
    SpeechSynthesisUtterance: class { constructor(text) { this.text = text; } },
    speechSynthesis: {
      getVoices: () => calls.voices || [],
      cancel() {},
      speak(u) { calls.spoken.push(u); }
    }
  };
  const start = (lang = "en", remote = false) =>
    listen(scope, lang, remote, s => calls.drafts.push(s), s => calls.statuses.push(s));
  const say = (transcript, isFinal = true) => calls.session.onresult({
    results: [Object.assign([{ transcript }], { isFinal })]
  });
  return { scope, calls, start, say };
}

test("speech produces one reviewed draft in the selected language", () => {
  for (const [lang, tag, words] of [
    ["en","en-IN","tomorrow morning"], ["hi","hi-IN","कल सुबह"],
    ["hinglish","hi-IN","kal shaam"], ["ta","ta-IN","நாளை மாலை"],
  ]) {
    const { start, calls, say } = device();
    start(lang);
    assert.equal(calls.session.processLocally,true);
    assert.equal(calls.session.lang,tag);
    assert.equal(calls.session.continuous,false);
    say("yes", false);
    assert.equal(calls.drafts.length,0);
    say(words);
    say("yes");
    assert.deepEqual(calls.drafts,[words]);
    assert.deepEqual(calls.statuses,["review"]);
    assert.equal(calls.timeout,null);
  }
  assert.equal(draftWithSpeech("Please  "," try tomorrow "), "Please try tomorrow");
  assert.equal(draftWithSpeech("x".repeat(1999),"words").length,2000);
});
test("missing local recognition needs an explicit opt-in and never retries remotely", () => {
  const {calls,start,say}=device(false);
  start();
  assert.deepEqual(calls.statuses,["local"]);
  assert.equal(calls.started,0);
  start("ta",true);
  say("நாளை");
  assert.deepEqual(calls.drafts,["நாளை"]);
  assert.equal(calls.started,1);
  assert.equal(localeFor("unknown"),"en-IN");
});
test("cancel, timeout, denied permissions and missing language packs cannot submit a transcript",()=>{
  for (const why of ["cancel","timeout","not-allowed","language-not-supported","no-speech"]) {
    const {calls,start,say}=device();
    const cancel=start();
    if(why==="cancel") cancel();
    else if(why==="timeout") calls.timeout();
    else calls.session.onerror({error:why});
    say("yes");
    assert.deepEqual(calls.drafts,[]);
    assert.equal(calls.started,1);
    assert.equal(calls.timeout,null);
    if(why==="language-not-supported") assert.deepEqual(calls.statuses,["local"]);
  }
  let state;
  listen({},"en",true,()=>assert.fail(),s=>{state=s;});
  assert.equal(state,"unsupported");
});
test("delivery messages can only be narrated by a matching local voice",()=>{
  const {scope,calls}=device();
  const results=[];
  calls.voices=[{lang:"hi-IN",localService:false},{lang:"en-US",localService:true}];
  narrate(scope,"hi","private",s=>results.push(s));
  assert.deepEqual(results,["text"]);
  assert.deepEqual(calls.spoken,[]);
  narrate(scope,"en","delivery window",s=>results.push(s));
  assert.equal(calls.spoken[0].voice.localService,true);
  calls.spoken[0].onend();
  assert.deepEqual(results,["text",""]);
});
test("spoken yes stays a draft until the customer sends it for a pending action", async()=>{
  const now=Date.parse("2026-12-23T04:00:00Z");
  const c=openCase({brand:"QA",customer:{},address:{city:"Pune"},reason_code:"CUSTOMER_NOT_REACHABLE"},now);
  const writes=[];
  const io={...fake,write:async j=>writes.push(j)};
  const {calls,start,say}=device();
  start();say("Tomorrow evening");
  assert(!c.pending);
  await turn(c,calls.drafts.shift(),io,now);
  assert.equal(c.pending.act,"reattempt");
  start();say("yes");
  assert.equal(writes.length,0);
  await turn(c,calls.drafts.shift(),io,now);
  assert.equal(writes.length,1);
  assert.equal(writes[0].body.slot,"evening");
});
