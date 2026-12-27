"use client";
import { useState, useEffect, useRef } from "react";
import { Boxes, SendHorizontal, CheckCheck, Mic } from "lucide-react";
import { Incoming } from "./channels";
import { VoiceControls } from "./voice-controls";
export default function Customer({ api, id }) {
  const [data, set] = useState(null),
    [msg, type] = useState(""),
    [error, fail] = useState(""),
    [busy, send] = useState(false),
    [voiceOpen, toggleVoice] = useState(false),
    [listening, setListening] = useState(false);
  const log = useRef(null),
    pending = useRef(false),
    seq = useRef(0);
  async function load(text, language, voice) {
    if (pending.current) return;
    pending.current = !!(text || language || voice);
    const n = ++seq.current;
    try {
      let d = await api(
        "orders/" + id + "/chat",
        voice ? { voice } : language ? { language } : text ? { text } : undefined,
      );
      if (seq.current !== n) return;
      set(d);
      fail("");
      if (text) type("");
    } catch (e) {
      if (e.status === 403 || e.status === 401) set(null);
      fail(e.message);
    } finally {
      if (seq.current === n) pending.current = false;
    }
  }
  useEffect(() => {
    load();
    let t = setInterval(() => load(), 3500);
    return () => clearInterval(t);
  }, [id]);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [data?.events.length, data?.offers?.length]);
  const l = Math.max(0, ["en", "hinglish", "hi", "ta"].indexOf(data?.lang));
  const ask = [
    "When can you come?",
    "Kab aa sakte hai?",
    "कब आ सकते हैं?",
    "எப்போது வர முடியும்?",
  ][l];
  async function quick(text, language) {
    if (busy || listening) return;
    send(true);
    await load(text, language);
    send(false);
  }
  return (
    <div className="phone">
      <div className="chathead">
        <Boxes />
        <div>
          <h2>Dellivery</h2>
          <span>
            {data?.brand} ·{" "}
            {data?.state === "Human" ? "Live support" : "Delivery support"}
          </span>
        </div>
        {data && (
          <select
            aria-label="Chat language"
            className="chatlang"
            disabled={
              busy || listening || ["Resolved", "Closed", "Opted out"].includes(data.state)
            }
            value={
              data.languages.includes(data.language) ? data.language : "auto"
            }
            onChange={(e) => quick(null, e.target.value)}
          >
            <option value="auto">Auto · {data.lang.toUpperCase()}</option>
            {data.languages.map((lang) => (
              <option key={lang} value={lang}>
                {
                  {
                    en: "English",
                    hi: "हिन्दी",
                    hinglish: "Hinglish",
                    ta: "தமிழ்",
                  }[lang]
                }
              </option>
            ))}
          </select>
        )}
      </div>
      {data?.state === "Waiting" && <Incoming key={id} lang={data.lang}
        ringing={data.ringing} respond={(voice)=>load(null,null,voice)}/>}
      {data &&
        !["Opted out", "Human", "Closed", "Resolved"].includes(data.state) && (
          <div className="assist">
            {data.allowSlots && data.state !== "Needs help" && (
              <button disabled={busy || listening} onClick={() => quick(ask)}>
                {
                  [
                    "Check slots",
                    "Slots dekhein",
                    "समय देखें",
                    "நேரம் பார்க்க",
                  ][l]
                }
              </button>
            )}
            <button
              className="handoff"
              disabled={busy || listening}
              onClick={() =>
                quick(
                  {
                    hi: "कर्मचारी से बात करनी है",
                    ta: "மனித உதவியாளர் வேண்டும்",
                    hinglish: "Insaan se baat karni hai",
                    en: "I want to talk to a person",
                  }[data.lang],
                )
              }
            >
              {data.state === "Needs help"
                ? [
                    "Waiting for support · ask again",
                    "Support ka intezaar · phir poochhein",
                    "टीम का इंतज़ार · फिर पूछें",
                    "காத்திருக்கிறோம் · மீண்டும் கேளுங்கள்",
                  ][l]
                : [
                    "Talk to a person",
                    "Agent se baat karein",
                    "कर्मचारी से बात करें",
                    "உதவியுடன் பேச",
                  ][l]}
            </button>
          </div>
        )}
      <div className="thread" ref={log}>
        {data?.events.map((e, i) => (
          <div className={e.role === "customer" ? "out" : "in"} key={i}>
            {e.text}
            <time>
              {new Date(e.at).toLocaleTimeString("en-IN", {
                hour: "2-digit",
                minute: "2-digit",
              })}
              {e.role === "customer" && <CheckCheck />}
            </time>
          </div>
        ))}
        {data?.state === "Confirming" && (
          <section className="choices inlineChoices">
            {[
              ["Yes", "Haan", "हाँ", "ஆம்"],
              ["No", "Nahi", "नहीं", "இல்லை"],
            ].map((values) => (
              <button
                key={values[l]}
                disabled={busy || listening}
                onClick={() => quick(values[l])}
              >
                {values[l]}
              </button>
            ))}
          </section>
        )}
        {data?.offers?.length > 0 && (
          <section className="choices">
            {data.offers.map((v, i) => (
              <button
                disabled={busy || listening}
                key={v}
                onClick={() => quick(String(i + 1))}
              >
                {i + 1} · {v}
              </button>
            ))}
          </section>
        )}
      </div>
      {voiceOpen && data && data.state !== "Opted out" && (
        <VoiceControls key={data.lang} lang={data.lang} events={data.events}
          busy={busy} type={type} listening={listening} setListening={setListening}
          close={() => toggleVoice(false)} />
      )}
      {error && <div className="error">{error}</div>}
      {data?.state === "Opted out" ? (
        <div className="closed">Opted out</div>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!busy && !listening && msg.trim()) {
              send(true);
              await load(msg);
              send(false);
            }
          }}
        >
          <input
            aria-label="Message"
            placeholder={
              ["Message", "Message likhein", "संदेश लिखें", "செய்தி"][l]
            }
            readOnly={listening || busy}
            maxLength={2000}
            value={msg}
            onChange={(e) => type(e.target.value)}
          />
          <button type="button" className="voiceToggle"
            aria-label={["Voice controls","Voice se bolein","आवाज़ से लिखें","குரல் உள்ளீடு"][l]}
            aria-expanded={voiceOpen} disabled={busy || !data}
            onClick={() => toggleVoice(open => !open)}>
            <Mic size={20}/>
          </button>
          <button
            aria-label="Send message"
            disabled={!msg.trim() || busy || listening || !data}
          >
            <SendHorizontal />
          </button>
        </form>
      )}
    </div>
  );
}
