"use client";
import { useEffect, useState, useRef } from "react";
import { PhoneCall, PhoneOff, Volume2, CircleStop, Mic, ShieldCheck } from "lucide-react";

import { narrate } from "./speech.mjs";

const voices = {
  en: ["English","en-IN","Hello, this is Dellivery. We missed you. Please open your delivery chat to choose another time or speak with support. To stop reminders, reply STOP.","Delivery reminder","Answer","Decline","Close"],
  hi: ["हिन्दी","hi-IN","नमस्ते, हम डेलिवरी से बोल रहे हैं। आपका पार्सल नहीं पहुँच पाया। नया समय चुनने या सहायता के लिए डिलीवरी चैट खोलें। संदेश बंद करने के लिए स्टॉप लिखें।","डिलीवरी का रिमाइंडर","सुनें","अस्वीकार करें","बंद करें"],
  hinglish: ["Hinglish","hi-IN","नमस्ते, डेलिवरी से कॉल है। आपका पार्सल डिलीवर नहीं हो पाया। नया स्लॉट बुक करने या सपोर्ट से बात करने के लिए डिलीवरी चैट खोलें। रिमाइंडर बंद करने के लिए स्टॉप लिखें।","Delivery reminder","Sunein","Mana karein","Band karein"],
  ta: ["தமிழ்","ta-IN","வணக்கம், டெல்லிவரியிலிருந்து அழைக்கிறோம். உங்கள் பார்சலை வழங்க முடியவில்லை. வேறு நேரத்தைத் தேர்வு செய்ய அல்லது உதவி பெற டெலிவரி உரையாடலைத் திறக்கவும். நினைவூட்டல்களை நிறுத்த ஸ்டாப் என்று அனுப்பவும்.","டெலிவரி நினைவூட்டல்","ஏற்கவும்","நிராகரிக்கவும்","மூடவும்"],
};

function useSpeech(language) {
  const [,locale,script]=voices[language] || voices.en;
  const [status,set]=useState("");
  const cancel = useRef();
  function stop() {
    cancel.current?.();
    set("");
  }
  useEffect(() => {
    set("");
    return () => cancel.current?.();
  }, [locale, script]);
  function play() {
    stop();
    set("playing");
    cancel.current = narrate(window, language, script, set, true);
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
    [demo,show]=useState(false);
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
  return <>
    <div className="adminGrid channels">
      <article>
        <h2><PhoneCall/> Voice reminders</h2>
        <div className="callSteps">
          {[[30,"Send one chat reminder"],[60,"Offer a voice reminder in the chat"],[90,"Assign to support if unanswered"]].map(([n,t])=>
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
            {demo?"End demo":"Try incoming reminder"}
          </button>
          {demo && <Incoming lang={lang} ringing={true} respond={()=>{}} finish={()=>show(false)}/>}
          {status==="text" && <small role="status">A matching device voice is unavailable. Read the script above.</small>}
        </div>
        <p>The reminder appears in an open customer chat for two minutes. Answering plays this script. The app cannot dial a phone number.</p>
      </article>
      <div>
        {error && <p role="alert">{error}</p>}
        <article>
          <h2><Mic/> Browser voice</h2>
          <b>Included with chat</b>
          <p>Open a customer profile and select the microphone. Dictate a reply, review the text and tap Send. The assistant can read its reply with an installed device voice.</p>
          <p>On-device recognition is the default. Customers can choose browser processing when a local language pack is unavailable. Typing always works.</p>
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
