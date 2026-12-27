"use client";
import { useEffect, useState } from "react";
import { PhoneCall, PhoneOff, Volume2, CircleStop, Headphones, ShieldCheck } from "lucide-react";

const voices = {
  en: ["English","en-IN","Hello, this is Dellivery. We missed you. Please open your delivery chat to choose another time or speak with support. To stop reminders, reply STOP.","Delivery reminder","Answer","Decline","Close"],
  hi: ["हिन्दी","hi-IN","नमस्ते, हम डेलिवरी से बोल रहे हैं। आपका पार्सल नहीं पहुँच पाया। नया समय चुनने या सहायता के लिए डिलीवरी चैट खोलें। संदेश बंद करने के लिए स्टॉप लिखें।","डिलीवरी का रिमाइंडर","सुनें","अस्वीकार करें","बंद करें"],
  hinglish: ["Hinglish","hi-IN","नमस्ते, डेलिवरी से कॉल है। आपका पार्सल डिलीवर नहीं हो पाया। नया स्लॉट बुक करने या सपोर्ट से बात करने के लिए डिलीवरी चैट खोलें। रिमाइंडर बंद करने के लिए स्टॉप लिखें।","Delivery reminder","Sunein","Mana karein","Band karein"],
  ta: ["தமிழ்","ta-IN","வணக்கம், டெல்லிவரியிலிருந்து அழைக்கிறோம். உங்கள் பார்சலை வழங்க முடியவில்லை. வேறு நேரத்தைத் தேர்வு செய்ய அல்லது உதவி பெற டெலிவரி உரையாடலைத் திறக்கவும். நினைவூட்டல்களை நிறுத்த ஸ்டாப் என்று அனுப்பவும்.","டெலிவரி நினைவூட்டல்","ஏற்கவும்","நிராகரிக்கவும்","மூடவும்"],
};

function useSpeech(language) {
  const [,locale,script]=voices[language] || voices.en;
  const [status,set]=useState("");
  function stop(){
    window.speechSynthesis?.cancel();
    set("");
  }
  useEffect(()=>{
    set("");
    return ()=>window.speechSynthesis?.cancel();
  },[locale,script]);
  function play(){
    const api=window.speechSynthesis;
    if(!api || !window.SpeechSynthesisUtterance) return set("text");
    api.cancel();
    const utterance=new SpeechSynthesisUtterance(script);
    utterance.lang=locale;
    const available=api.getVoices();
    const local=available.find(v=>v.lang===locale) ||
      available.find(v=>v.lang.startsWith(locale.slice(0,2)));
    if(local) utterance.voice=local;
    else if(available.length) return set("text");
    utterance.onend=()=>set("");
    utterance.onerror=e=>set(["interrupted","canceled"].includes(e.error)?"":"text");
    set("playing");
    api.speak(utterance);
  }
  return {play,stop,status,script};
}

export function Incoming({lang,ringing,respond,finish}) {
  const [answered,set]=useState(false);
  const {play,stop,script}=useSpeech(lang);
  const [,,,title,answer,decline,close]=voices[lang]||voices.en;
  if(!ringing && !answered) return null;
  return <div className="voiceInvite" role="status">
    <strong><PhoneCall size={17}/>{title}</strong>
    {answered && <p>{script}</p>}
    {!answered && <button className="answer" onClick={()=>{
      set(true); play(); respond("answered");
    }}>{answer}</button>}
    <button onClick={()=>{
      if(!answered) respond("declined");
      stop();set(false);finish?.();
    }}><PhoneOff size={16}/>{answered?close:decline}</button>
  </div>;
}

export function Channels({call,mode}) {
  const [lang,select]=useState("en"),[data,set]=useState(),[error,fail]=useState(""),
    [busy,wait]=useState(false),[result,report]=useState(""),[demo,show]=useState(false);
  const {play,stop,status,script}=useSpeech(lang);
  async function refresh(){set(await call("admin/channels"))}
  useEffect(()=>{
    refresh().catch(e=>fail(e.message));
    if(mode!=="live") return;
    const timer=setInterval(async()=>{
      try {await call("tick",{}); await refresh()} catch(e){fail(e.message)}
    },30000);
    return ()=>clearInterval(timer);
  },[mode]);
  const phone=data?.phone;
  const ready=mode==="live" && phone?.active && phone.open && !phone.used &&
    !phone.blocked && phone.languages.includes(lang);
  async function test(){
    if(!ready || busy || !window.confirm("Place a real Exotel call to the verified pilot phone? This may use credits and uses today’s single call."))return;
    wait(true);fail("");
    try {
      const r=await call("admin/channels",{language:lang,confirm:"test"});
      report("Test call · "+r.status);
      await refresh();
    } catch(e){fail(e.message);await refresh().catch(()=>{});}
    finally{wait(false)}
  }
  return <>
    <div className="adminGrid channels">
      <article>
        <h2><PhoneCall/> Voice reminders</h2>
        <div className="callSteps">
          {[[30,"Send one chat reminder"],[60,"Offer a voice call if still waiting"],[90,"Assign to support if unanswered"]].map(([n,t])=>
            <div key={n}><b>{n} min</b><span>{t}</span></div>)}
        </div>
        <div className="callPreview">
          <div><b>Browser preview</b>
            <select value={lang} onChange={e=>{show(false);select(e.target.value)}} aria-label="Voice language">
              {Object.entries(voices).map(([k,v])=><option key={k} value={k}>{v[0]}</option>)}
            </select>
          </div>
          <p lang={voices[lang][1]}>{script}</p>
          <button className="primary" onClick={status==="playing"?stop:play}>
            {status==="playing"?<><CircleStop size={17}/>Stop playback</>:<><Volume2 size={17}/>Play reminder</>}
          </button>
          <button className="outline voiceDemo" onClick={()=>{stop();show(!demo)}}>
            {demo?"End demo":"Try incoming call"}
          </button>
          {demo && <Incoming lang={lang} ringing={true} respond={()=>{}} finish={()=>show(false)}/>}
          {status==="text" && <small role="status">A matching device voice is unavailable. Read the script above.</small>}
        </div>
        <p>The preview uses this device’s voice. It never dials a phone. For real calls, use the same script in the Exotel flow.</p>
      </article>
      <div>
        {error && <p role="alert">{error}</p>}
        <article>
          <h2><Headphones/> Phone calls</h2>
          {!data ? "Checking settings…" : !phone ? <>
            <b>In-app calls only</b>
            <p>Customers can answer in an open delivery chat. To reach a mobile, configure a verified recipient and Exotel flow on the server.</p>
          </> : <>
            <b>{phone.blocked?"Opted out":phone.active?"15-day pilot active":"Outside pilot window"}</b>
            <p>One verified phone · 9 am to 7 pm IST · one call per day. Ends {new Date(phone.end).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})} IST.</p>
            <p>{phone.used?"Today’s call · "+phone.used:!phone.open?"Outside calling hours":mode!=="live"?"Choose TMS sandbox to test a real call.":!phone.languages.includes(lang)?"Choose a configured language.":"A test uses today’s call allowance."}</p>
            <button className="outline" disabled={!ready||busy} onClick={test}>Place test call</button>
            {result && <small role="status">{result}</small>}
          </>}
        </article>
        <article>
          <h2><ShieldCheck/> Language model</h2>
          <b>{data?.model || (data?.provider==="custom"?"Custom endpoint":data?"Local rules only":"Checking…")}</b>
          <p>{data?.provider==="offline"?"Enable Qwen locally with Ollama or configure Groq on the server.":"Only unmatched messages can reach the model. The server masks identifying details first."}</p>
          <p>Every booking or return still requires confirmation.</p>
        </article>
      </div>
    </div>
  </>;
}
