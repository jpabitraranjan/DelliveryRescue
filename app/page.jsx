"use client";
import { useState, useEffect, useRef } from "react";
import {
  Boxes,
  Inbox,
  ChartNoAxesCombined,
  RefreshCw,
  Plus,
  MessagesSquare,
  CheckCheck,
  Clock3,
  ShieldCheck,
  Search,
  SlidersHorizontal,
  Headphones,
  Package,
  MapPin,
  Languages,
  Clipboard,
  SendHorizontal,
  Bot,
  UserRound,
  Check,
  ChevronLeft,
  PanelRight,
  ChevronDown,
  AlertCircle,
  Truck,
  CalendarDays,
  Wallet,
  MapPinned,
  Ban,
  PhoneOff,
  X,
  History,
  MessageSquareText,
  Radio,
} from "lucide-react";
import { reasons } from "../core/agent.mjs";
const labels = [
  "Unreachable",
  "Address issue",
  "Requested later",
  "Customer refused",
  "COD not ready",
];
const full = [
  "Customer not reachable",
  "Address issue",
  "Future delivery requested",
  "Customer refused",
  "COD not ready",
];
const langs = {
  en: "English",
  hi: "हिन्दी",
  hinglish: "Hinglish",
  ta: "தமிழ்",
};
const reason = (r) => labels[reasons.indexOf(r)];
const time = (t) =>
  new Date(t)
    .toLocaleTimeString("en-IN", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
      timeZone: "Asia/Kolkata",
    })
    .toUpperCase();
const ago = (t) => {
  const m = Math.floor((Date.now() - t) / 60000);
  return m < 1
    ? "Now"
    : m < 60
      ? m + "m"
      : m < 1440
        ? Math.floor(m / 60) + "h"
        : Math.floor(m / 1440) + "d";
};
const terminal = (c) => ["Resolved", "Opted out", "Closed"].includes(c.state);
const rescue = (c) =>
  c.state === "Resolved" &&
  ["reattempt", "prepaid", "address_update"].includes(c.outcome);
function Avatar({ name }) {
  return (
    <span className={"avatar a" + (name.charCodeAt(0) % 6)}>
      {name
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((x) => x[0])
        .join("")
        .toUpperCase()}
    </span>
  );
}
function Tag({ state }) {
  return (
    <span className={"tag " + state.split(" ")[0]}>
      {state === "Confirming" ? "Awaiting confirmation" : state}
    </span>
  );
}
function Select({ children, ...props }) {
  return (
    <label className="sel">
      <select {...props}>{children}</select>
      <ChevronDown size={14} />
    </label>
  );
}
function Metrics({ list }) {
  let resolved = list.filter((x) => x.state === "Resolved"),
    rs = list.filter(rescue),
    mins = resolved
      .map((x) => Math.max(0, Math.round((x.resolved - x.started) / 60000)))
      .sort((a, b) => a - b),
    median = mins.length
      ? Math.round(
          (mins[Math.floor(mins.length / 2)] +
            mins[Math.floor((mins.length - 1) / 2)]) /
            2,
        )
      : null;
  let rows = [
    [
      MessagesSquare,
      "Contacted",
      list.filter((x) => x.contacted).length,
      "blue",
    ],
    [CheckCheck, "Resolved", resolved.length, "green"],
    [
      ShieldCheck,
      "Rescued",
      list.length ? Math.round((rs.length * 100) / list.length) + "%" : "—",
      "violet",
    ],
    [
      Clock3,
      "Median resolution",
      median === null ? "—" : median + " min",
      "orange",
    ],
  ];
  return (
    <div className="metrics">
      {rows.map(([Icon, label, value, color]) => (
        <div key={label}>
          <span className={"stat " + color}>
            <Icon size={21} />
          </span>
          <div>
            <small>{label}</small>
            <strong>{value}</strong>
          </div>
        </div>
      ))}
    </div>
  );
}
function Analytics({ list }) {
  let n = list.filter(rescue).length;
  return (
    <div className="analytics">
      <article>
        <h2>Failure reasons</h2>
        {reasons.map((r, i) => {
          let count = list.filter((x) => x.reason === r).length;
          return (
            <section key={r}>
              <div className="line">
                {full[i]}
                <strong>{count}</strong>
              </div>
              <div className="track">
                <div
                  style={{ width: (count * 100) / (list.length || 1) + "%" }}
                />
              </div>
            </section>
          );
        })}
      </article>
      <article>
        <h2>Rescue outcomes</h2>
        {Object.entries({
          reattempt: "Re-attempt scheduled",
          address_update: "Address updated",
          prepaid: "Switched to prepaid",
          rto: "Returned to sender",
          opt_out: "Opted out",
          no_reply: "No reply",
        }).map(([k, v]) => (
          <p className="line" key={k}>
            {v}
            <b>{list.filter((x) => x.outcome === k).length}</b>
          </p>
        ))}
        <hr />
        <p>
          Estimated direct cost per rescue <b>{n ? "₹0" : "—"}</b>
        </p>
        <small>
          Based on {n} confirmed recovery actions and ₹0 incremental model and
          web chat fees. Excludes staff and infrastructure.
        </small>
      </article>
      <article>
        <h2>Support signals</h2>
        <p>
          {list.filter((x) => x.long).length} chats with at least six customer
          messages · {list.filter((x) => x.requests >= 2).length} chats with
          repeated requests for a human.
        </p>
        <p>
          Contacted means the opening message was sent. Resolved includes
          confirmed returns. Rescued counts confirmed re-attempts, corrected
          addresses and prepaid switches across all cases. These are provisional
          until delivery is verified.
        </p>
        <p>
          Median time runs from opening to confirmed resolution. Actual RTO and
          successful delivery rates need final delivery data.
        </p>
      </article>
    </div>
  );
}
import { Gate } from "./portals";
export default function Page() {
  return <Gate Desk={Desk} />;
}
function Desk({ api, user, exit }) {
  const mode = user.source;
  const [screen, setScreen] = useState("Inbox"),
    [cases, setCases] = useState([]),
    [c, setC] = useState(null),
    [filter, setFilter] = useState("All"),
    [query, setQuery] = useState(""),
    [why, setWhy] = useState(""),
    [filters, setFilters] = useState(false),
    [input, setInput] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [mobile, setMobile] = useState("list"),
    [loaded, setLoaded] = useState(false);
  const [limit, setLimit] = useState(60);
  const chat = useRef(null),
    current = useRef(null),
    generation = useRef(0),
    running = useRef(false);
  const filtered = cases.filter(
    (x) =>
      (filter === "All" ||
        (filter === "Cancellation" && x.cancelRequested) ||
        (filter === "Long" && x.long) ||
        (filter === "Repeated" && x.requests >= 2) ||
        (filter === "Open" && !terminal(x)) ||
        (filter === "Needs help" &&
          ["Needs help", "Human"].includes(x.state)) ||
        (filter === "Resolved" && x.state === "Resolved")) &&
      (!why || x.reason === why) &&
      [x.name, x.preview, x.brand]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  async function choose(id, open = true) {
    const gen = generation.current;
    current.current = id;
    if (open) {
      setC(null);
      setInput("");

      setMobile("chat");
    }
    try {
      let row = await api("cases/" + id);
      if (gen === generation.current && current.current === id) setC(row);
    } catch (e) {
      setError(e.message);
    }
  }
  async function refresh() {
    const gen = generation.current;
    try {
      let d = await api("cases");
      if (gen !== generation.current) return;
      setCases(
        d.cases.sort(
          (a, b) =>
            Number(b.cancelRequested) - Number(a.cancelRequested) ||
            Number(b.state === "Needs help") -
              Number(a.state === "Needs help") ||
            (b.requests >= 2) - (a.requests >= 2) ||
            Number(b.long) - Number(a.long) ||
            Number(b.aged) - Number(a.aged),
        ),
      );
      setLoaded(true);

      if (
        current.current &&
        !d.cases.some((row) => row.id === current.current)
      ) {
        current.current = null;
        setC(null);
        setInput("");
      }
      if (!current.current && d.cases.length)
        await choose(d.cases[0].id, false);
      else if (current.current && !running.current)
        await choose(current.current, false);
    } catch (e) {
      setError(e.message);
    }
  }
  useEffect(() => {
    generation.current++;
    current.current = null;
    setC(null);
    setCases([]);
    setLoaded(false);
    setError("");
    setFilter("All");
    setWhy("");
    setQuery("");
    setMobile("list");
    setInput("");

    refresh();
    let i = 0;
    let id = setInterval(async () => {
      if (document.hidden) return;
      if (++i % 4 === 0) await api("tick", {}).catch(() => {});

      if (!running.current) refresh();
    }, 5000);
    return () => {
      clearInterval(id);
      generation.current++;
    };
  }, [mode]);
  useEffect(() => {
    if (chat.current) chat.current.scrollTop = chat.current.scrollHeight;
  }, [c?.id, c?.events.length, screen]);
  async function act(action, text, fields = {}) {
    if (busy || !c) return;
    running.current = true;
    setBusy(true);
    setError("");
    try {
      let row = await api("cases/" + c.id, { action, text, ...fields });
      if (current.current === c.id) {
        setC(row);
        setInput("");
      }
      await refresh();
    } catch (e) {
      setError(e.message);
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  let human = c?.state === "Human",
    locked = c && terminal(c);
  return (
    <>
      <header>
        <div className="nav">
          <div className="brand">
            <span>
              <Boxes size={23} />
            </span>
            Rescue Desk
          </div>
          <nav>
            {[
              ["Inbox", Inbox],
              ["Analytics", ChartNoAxesCombined],
            ].map(([x, I]) => (
              <button
                key={x}
                className={screen === x ? "active" : ""}
                onClick={() => setScreen(x)}
              >
                <I />
                {x}
              </button>
            ))}
          </nav>
          <div className="spacer" />
          <small>
            {user.label} ·{" "}
            {user.languages?.map((l) => langs[l]).join(" / ") ||
              "Ask admin to set languages"}
          </small>
          <button onClick={exit}>Sign out</button>
        </div>
      </header>
      <main>
        <div className="heading">
          <h1>{screen === "Inbox" ? "Delivery inbox" : "Analytics"}</h1>
          <div className="spacer" />
          {cases.some((x) => x.cancelRequested) && (
            <button
              className="outline urgent"
              role="status"
              onClick={() => {
                setScreen("Inbox");
                setFilter(filter === "Cancellation" ? "All" : "Cancellation");
                setMobile("list");
                setQuery("");
                setWhy("");
              }}
            >
              Cancellation · {cases.filter((x) => x.cancelRequested).length}
            </button>
          )}
          <button
            className="outline"
            onClick={() => setFilter(filter === "Long" ? "All" : "Long")}
          >
            Long chats · {cases.filter((x) => x.long).length}
          </button>
          <button
            className="outline"
            onClick={() =>
              setFilter(filter === "Repeated" ? "All" : "Repeated")
            }
          >
            Repeated requests · {cases.filter((x) => x.requests >= 2).length}
          </button>
        </div>
        {error && (
          <div className="error">
            <AlertCircle />
            {error}
            <button onClick={() => setError("")}>
              <X />
            </button>
          </div>
        )}
        <Metrics list={cases} />
        {screen === "Analytics" ? (
          <Analytics list={cases} />
        ) : (
          <div className={"work view-" + mobile}>
            <aside className="list">
              <div className="tools">
                <div className="search">
                  <Search />
                  <input
                    aria-label="Search"
                    placeholder="Search chat or brand"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </div>
                <button
                  className={"square " + (why || filters ? "on" : "")}
                  aria-label="Filter by reason"
                  onClick={() => setFilters(!filters)}
                >
                  <SlidersHorizontal />
                </button>
              </div>
              {filters && (
                <div className="filter">
                  <Select
                    value={why}
                    aria-label="Failure reason"
                    onChange={(e) => setWhy(e.target.value)}
                  >
                    <option value="">All reasons</option>
                    {reasons.map((r, i) => (
                      <option key={r} value={r}>
                        {full[i]}
                      </option>
                    ))}
                  </Select>
                </div>
              )}
              <div className="tabs">
                {["All", "Open", "Needs help", "Resolved"].map((x) => (
                  <button
                    className={x === filter ? "selTab" : ""}
                    key={x}
                    onClick={() => setFilter(x)}
                  >
                    {x}
                    {x === "All" && <b>{cases.length}</b>}
                  </button>
                ))}
              </div>
              {["Long", "Repeated", "Cancellation"].includes(filter) && (
                <button className="reset" onClick={() => setFilter("All")}>
                  {filter === "Cancellation"
                    ? "Cancellations"
                    : filter === "Long"
                      ? "6+ customer messages"
                      : "2+ requests for a person"}{" "}
                  <X />
                </button>
              )}
              <div className="scroll">
                {filtered.slice(0, limit).map((x) => (
                  <button
                    key={x.id}
                    className={"row " + (c?.id === x.id ? "chosen" : "")}
                    onClick={() => choose(x.id)}
                  >
                    <Avatar name={x.name} />
                    <div>
                      <div className="line">
                        <b>{x.name}</b>
                        <time>{ago(x.updated)}</time>
                      </div>
                      <p>{x.preview || x.state}</p>
                      <span className={"reason r" + reasons.indexOf(x.reason)}>
                        {reason(x.reason)}
                      </span>
                      {x.cancelRequested && (
                        <span className="reason r3">Cancellation</span>
                      )}
                      {x.aged && !terminal(x) && (
                        <span className="reason r2">24h+</span>
                      )}
                      {x.requests > 0 && (
                        <span className="reason r1">Human ×{x.requests}</span>
                      )}
                      {x.long && <span className="reason r0">Long</span>}
                      {x.state === "Resolved" && (
                        <CheckCheck className="success" />
                      )}
                      {x.state === "Needs help" && (
                        <AlertCircle className="help" />
                      )}
                    </div>
                  </button>
                ))}
                {filtered.length > limit && (
                  <button className="more" onClick={() => setLimit(limit + 60)}>
                    Load more
                  </button>
                )}
                {!filtered.length && (
                  <div className="empty">
                    {!loaded
                      ? "Loading chats…"
                      : cases.length
                        ? "No matching chats"
                        : "Customer chats will appear here."}
                  </div>
                )}
              </div>
            </aside>
            {c ? (
              <>
                <section className="convo">
                  <div className="top">
                    <button
                      aria-label="Back to inbox"
                      className="back"
                      onClick={() => setMobile("list")}
                    >
                      <ChevronLeft />
                    </button>
                    <Avatar name={c.name} />
                    <div>
                      <h2>{c.name}</h2>
                      <small>
                        {c.brand} <span>·</span> {langs[c.lang]}
                      </small>
                    </div>
                    <div className="spacer" />
                    {!locked && (
                      <button
                        disabled={
                          busy ||
                          (human &&
                            c.assigned &&
                            (c.unverified || c.cancelRequested))
                        }
                        className="outline"
                        onClick={() =>
                          act(human && c.assigned ? "release" : "take")
                        }
                      >
                        <Headphones />
                        {human && c.assigned ? "Resume AI" : "Take over"}
                      </button>
                    )}
                    <button
                      className="info"
                      aria-label="Chat details"
                      onClick={() => setMobile("detail")}
                    >
                      <PanelRight />
                    </button>
                  </div>
                  <div className="messages" ref={chat}>
                    <div className="day">
                      {new Date(c.started).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        timeZone: "Asia/Kolkata",
                      })}
                    </div>
                    {c.events.map((e, i) =>
                      e.role === "event" ? null : (
                        <div key={i} className={"msg " + e.role}>
                          {e.role !== "customer" && (
                            <span className="mini">
                              {e.role === "agent" ? <Bot /> : <Headphones />}
                            </span>
                          )}
                          <div>
                            <div className="bubble">{e.text}</div>
                            <time>
                              {e.role === "agent"
                                ? "AI assistant"
                                : e.role === "operator"
                                  ? "Operator"
                                  : c.name.split(" ")[0]}{" "}
                              · {time(e.at)}
                            </time>
                          </div>
                        </div>
                      ),
                    )}
                  </div>
                  <div className="composer">
                    {c.cancelRequested && (
                      <p className="danger" role="alert">
                        Customer requested cancellation · review before
                        returning to sender.
                      </p>
                    )}
                    {human && c.assigned && !c.unverified && (
                      <Commands
                        key={c.id + "-" + c.revision}
                        c={c}
                        api={api}
                        act={act}
                        busy={busy}
                      />
                    )}
                    {c.unverified && (
                      <p role="alert">
                        Write unverified. Escalate to operations.
                      </p>
                    )}
                    {locked ? (
                      <div className="closed">
                        <Tag state={c.state} />{" "}
                        {c.outcome?.replaceAll("_", " ")}
                      </div>
                    ) : (
                      <>
                        {human && c.assigned ? (
                          <form
                            className="compose"
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (input.trim()) act("operator", input);
                            }}
                          >
                            <input
                              aria-label="Reply as support"
                              value={input}
                              onChange={(e) => setInput(e.target.value)}
                              placeholder="Reply as support…"
                              maxLength={2000}
                            />
                            <button
                              className="primary"
                              disabled={busy || !input.trim()}
                            >
                              <SendHorizontal />
                            </button>
                          </form>
                        ) : (
                          <small>
                            {human
                              ? "Another operator is handling this chat."
                              : c.state === "Needs help"
                                ? "Waiting for an operator. Take over to reply."
                                : "Assistant active. Take over to reply."}
                          </small>
                        )}
                      </>
                    )}
                  </div>
                </section>
                <section className="detail">
                  <div className="detailHead">
                    <button
                      className="info"
                      aria-label="Back to chat"
                      onClick={() => setMobile("chat")}
                    >
                      <ChevronLeft />
                    </button>
                    <MessagesSquare />
                    <h2>Chat activity</h2>
                  </div>
                  <Tag state={c.state} />
                  <dl>
                    <div>
                      <dt>Customer messages</dt>
                      <dd>{c.turns}</dd>
                    </div>
                    <div>
                      <dt>Human requests</dt>
                      <dd>{c.requests}</dd>
                    </div>
                    <div>
                      <dt>Language</dt>
                      <dd>{langs[c.lang]}</dd>
                    </div>
                  </dl>
                  <div className="callout">
                    <small>Failure reason</small>
                    <strong>{full[reasons.indexOf(c.reason)]}</strong>
                  </div>
                  <hr />
                  <div className="detailHead">
                    <History />
                    <h2>Timeline</h2>
                  </div>
                  <div className="timeline">
                    {c.events.map((e, i) => (
                      <div key={i}>
                        <i />
                        <div>
                          {e.role === "event"
                            ? e.text
                            : e.role === "customer"
                              ? "Customer replied"
                              : e.role === "operator"
                                ? "Operator replied"
                                : "Assistant messaged"}
                          <time>{time(e.at)}</time>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </>
            ) : (
              <div className="blank">
                <Inbox size={32} />
                {loaded ? "No conversation selected" : "Opening inbox…"}
              </div>
            )}
          </div>
        )}
      </main>
    </>
  );
}

function Commands({ c, api, act, busy }) {
  const [rows, set] = useState(null),
    [msg, fail] = useState("");
  async function fetchSlots() {
    try {
      let d = await api("cases/" + c.id, { action: "slots" });
      set(d.slots);
      fail(
        d.slots.length
          ? ""
          : "No available windows. Ask dispatch to check readiness.",
      );
    } catch (e) {
      fail(e.message);
    }
  }
  function confirm(action, w) {
    const title = w
      ? "Schedule " + w.date + " " + w.slot + " IST"
      : "Cancel delivery and return the parcel to the sender";
    if (
      window.confirm(
        title +
          "? Confirm you have checked the customer’s consent in this chat.",
      )
    )
      act(action, undefined, { ...w, revision: c.revision, confirm: true });
  }
  return (
    <div className="commands">
      {c.cancelRequested ? (
        <button
          className="danger"
          disabled={busy}
          onClick={() => confirm("cancel")}
        >
          Cancel delivery · return to sender
        </button>
      ) : (
        <>
          <button disabled={busy} onClick={fetchSlots}>
            <CalendarDays /> {rows ? "Refresh times" : "Schedule delivery"}
          </button>
          {rows?.length > 0 && (
            <select
              value=""
              aria-label="Manual scheduling"
              onChange={(e) => confirm("schedule", rows[+e.target.value])}
            >
              <option disabled value="">
                Choose a slot
              </option>
              {rows.map((w, i) => (
                <option key={i} value={i}>
                  {w.date} · {w.slot} IST
                </option>
              ))}
            </select>
          )}
          {msg && <small>{msg}</small>}
        </>
      )}
    </div>
  );
}
