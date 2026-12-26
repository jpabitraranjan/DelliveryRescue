"use client";
import { useState, useEffect, useRef } from "react";
import { Boxes, SendHorizontal, CheckCheck } from "lucide-react";
export default function Customer({ api, id }) {
  const [data, set] = useState(null),
    [msg, type] = useState(""),
    [error, fail] = useState(""),
    [busy, send] = useState(false);
  const log = useRef(null);
  async function load(text) {
    try {
      let d = await api("orders/" + id + "/chat", text ? { text } : undefined);
      set(d);
      fail("");
      if (text) type("");
    } catch (e) {
      if (e.status === 403 || e.status === 401) set(null);
      fail(e.message);
    }
  }
  useEffect(() => {
    load();
    let t = setInterval(() => load(), 3500);
    return () => clearInterval(t);
  }, [id]);
  useEffect(() => {
    if (log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [data?.events.length]);
  return (
    <div className="phone">
      <div className="chathead">
        <Boxes />
        <div>
          <h2>Dellivery</h2>
          <span>{data?.brand} · Delivery support</span>
        </div>
      </div>
      {data &&
        !["Opted out", "Human", "Closed", "Resolved"].includes(data.state) && (
          <button
            className="handoff"
            disabled={busy}
            onClick={() =>
              load(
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
              ? "Waiting for support · ask again"
              : "Talk to a person"}
          </button>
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
      </div>
      {error && <div className="error">{error}</div>}
      {data?.state === "Opted out" ? (
        <div className="closed">Opted out</div>
      ) : (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!busy && msg.trim()) {
              send(true);
              await load(msg);
              send(false);
            }
          }}
        >
          <input
            aria-label="Message"
            placeholder="Message"
            maxLength={2000}
            value={msg}
            onChange={(e) => type(e.target.value)}
          />
          <button
            aria-label="Send message"
            disabled={!msg.trim() || busy || !data}
          >
            <SendHorizontal />
          </button>
        </form>
      )}
    </div>
  );
}
