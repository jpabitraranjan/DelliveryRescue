"use client";
import { useRef, useState, useEffect } from "react";
import { Mic, Square, Volume2, X } from "lucide-react";
import { listen, narrate, recognizer, draftWithSpeech } from "./speech.mjs";

const copy = {
  en: ["Speak", "Listening…", "Read reply", "Close", "Check the text, then send.", "Allow browser recognition. Audio may leave this device.", "Device recognition unavailable. Type or allow browser recognition.", "Microphone unavailable. Type your message.", "No speech detected. Try again.", "No matching device voice. Read the reply in chat.", "Stop", "Read new replies aloud", "Speech input unavailable here. Type your message."],
  hinglish: ["Bolein", "Sun rahe hain…", "Jawab sunein", "Band karein", "Text check karke bhejein.", "Browser ko awaaz samajhne dein. Audio device se bahar ja sakta hai.", "Device par voice input nahi mila. Type karein ya browser ko allow karein.", "Mic nahi mila. Type karein.", "Awaaz nahi aayi. Phir bolein.", "Device par voice nahi mili. Chat mein padhein.", "Rokein", "Naye jawab sunein", "Voice input nahi hai. Type karein."],
  hi: ["बोलें", "सुन रहे हैं…", "जवाब सुनें", "बंद करें", "लिखा हुआ जाँचकर भेजें।", "ब्राउज़र को आवाज़ पहचानने दें। ऑडियो डिवाइस से बाहर जा सकता है।", "डिवाइस पर आवाज़ पहचानने की सुविधा उपलब्ध नहीं है। टाइप करें या ब्राउज़र को अनुमति दें।", "माइक उपलब्ध नहीं है। टाइप करें।", "आवाज़ सुनाई नहीं दी। फिर बोलें।", "इस भाषा की आवाज़ उपलब्ध नहीं है। चैट में पढ़ें।", "रोकें", "नए जवाब सुनें", "आवाज़ से लिखने की सुविधा नहीं है। टाइप करें।"],
  ta: ["பேசவும்", "கேட்கிறோம்…", "பதிலைக் கேட்க", "மூடு", "உரையைச் சரிபார்த்து அனுப்பவும்.", "உலாவியின் குரல் அங்கீகாரத்தை அனுமதிக்கவும். ஒலி சாதனத்திற்கு வெளியே செல்லலாம்.", "சாதனத்தில் குரல் உள்ளீடு இல்லை. தட்டச்சு செய்யவும் அல்லது உலாவியை அனுமதிக்கவும்.", "மைக்ரோஃபோன் கிடைக்கவில்லை. தட்டச்சு செய்யவும்.", "குரல் கேட்கவில்லை. மீண்டும் பேசவும்.", "இந்த மொழிக்கான குரல் இல்லை. உரையாடலில் படிக்கவும்.", "நிறுத்து", "புதிய பதில்களை வாசிக்கவும்", "குரல் உள்ளீடு இல்லை. தட்டச்சு செய்யவும்."],
};

export function VoiceControls({ lang, events, busy, type, close, listening, setListening }) {
  const labels = copy[lang] || copy.en;
  const [allow, opt] = useState(false);
  const [automatic, read] = useState(false);
  const [status, set] = useState("");
  const recording = useRef();
  const playback = useRef();
  const seen = useRef(events.length);
  const last = events.findLast(e => e.role === "agent" || e.role === "operator");
  const supported = typeof window !== "undefined" && !!recognizer(window);
  function stop() {
    recording.current?.();
    playback.current?.();
    setListening(false);
    set("");
  }
  function speak(text) {
    stop();
    set("playing");
    playback.current = narrate(window, lang, text, set);
  }
  function dictate() {
    stop();
    setListening(true);
    set("listening");
    recording.current = listen(window, lang, allow,
      text => type(previous => draftWithSpeech(previous, text)),
      state => { setListening(false); set(state); });
  }
  useEffect(() => {
    const pause = () => { if (document.hidden) stop(); };
    document.addEventListener("visibilitychange", pause);
    return () => {
      document.removeEventListener("visibilitychange", pause);
      recording.current?.();
      playback.current?.();
      setListening(false);
    };
  }, []);
  useEffect(() => {
    const fresh = events.slice(seen.current);
    seen.current = events.length;
    if (!automatic || listening) return;
    const text = fresh.filter(e => e.role === "agent" || e.role === "operator").map(e => e.text).join(" ");
    if (text) speak(text);
  }, [events.length, automatic, listening]);
  const help = {listening:1, review:4, local:6, denied:7, error:7, silent:8, text:9, unsupported:12};
  return <section className="voicePanel" aria-label={labels[0]}>
    <div>
      <button type="button" className="voiceTalk" disabled={busy || !supported}
        onClick={listening ? stop : dictate}>
        {listening ? <Square size={15}/> : <Mic size={16}/>}
        {listening ? labels[10] : labels[0]}
      </button>
      <button type="button" disabled={!last || listening} onClick={() => status === "playing" ? stop() : speak(last.text)}>
        <Volume2 size={16}/>{status === "playing" ? labels[10] : labels[2]}
      </button>
      <button type="button" aria-label={labels[3]} onClick={close}><X size={17}/></button>
    </div>
    <label><input type="checkbox" checked={automatic} onChange={e => {read(e.target.checked); if (!e.target.checked) stop();}}/>{labels[11]}</label>
    {supported && (allow || status === "local") &&
      <label><input type="checkbox" checked={allow} disabled={listening} onChange={e => {opt(e.target.checked); set("");}}/>{labels[5]}</label>}
    <span role="status">{labels[help[status]] || (!supported && labels[12])}</span>
  </section>;
}
