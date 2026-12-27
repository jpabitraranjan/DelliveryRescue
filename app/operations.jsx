"use client";
import { Cost } from "./cost";
import { useState, useEffect } from "react";
import {
  Boxes,
  Clock3,
  MessagesSquare,
  ShieldCheck,
  RefreshCw,
  UserRound,
  Headphones,
  ChevronRight,
} from "lucide-react";
import { windows } from "../core/dispatch.mjs";
export const names = {
  en: "English",
  hi: "हिन्दी",
  hinglish: "Hinglish",
  ta: "தமிழ்",
};
const labels = {
  CUSTOMER_NOT_REACHABLE: "Unreachable",
  ADDRESS_ISSUE: "Address issue",
  FUTURE_DELIVERY_REQUESTED: "Requested later",
  CUSTOMER_REFUSED: "Refusal",
  COD_NOT_READY: "COD not ready",
  reattempt: "Re-attempt",
  address_update: "Address update",
  prepaid: "Prepaid",
  opt_out: "Opted out",
  rto: "Return to sender",
  ...names,
};
function Bars({ title, data }) {
  const rows = Object.entries(data).sort((a, b) => b[1] - a[1]);
  let sum = rows.reduce((a, b) => a + b[1], 0);
  return (
    <article>
      <h2>{title}</h2>
      {!sum && <small>No activity yet</small>}
      {rows.map(([k, n]) => (
        <section key={k} className="bucket">
          <div className="line">
            <span>{labels[k] || k}</span>
            <b>{n}</b>
          </div>
          <div className="track">
            <div style={{ width: (100 * n) / sum + "%" }} />
          </div>
        </section>
      ))}
    </article>
  );
}
export function Dashboard({ call }) {
  const [s, set] = useState(null),
    [error, fail] = useState(""),
    [refresh, reload] = useState(0);
  useEffect(() => {
    let live = true;
    async function update() {
      try {
        let d = await call("admin/metrics");
        if (live) {
          set(d);
          fail("");
        }
      } catch (e) {
        if (live) fail(e.message);
      }
    }
    update();
    let t = setInterval(() => {
      if (!document.hidden) update();
    }, 20000);
    return () => {
      live = false;
      clearInterval(t);
    };
  }, [refresh]);
  if (error) return <p role="alert">{error}</p>;
  if (!s) return <p>Loading activity…</p>;
  return (
    <>
      <div className="metrics">
        {[
          [Boxes, "Orders", s.orders, "blue"],
          [MessagesSquare, "Contacted", s.contacted, "violet"],
          [
            ShieldCheck,
            "Rescued",
            s.rate === null ? "—" : s.rate + "%",
            "green",
          ],
          [
            Clock3,
            "Median resolution",
            s.median === null ? "—" : s.median + " min",
            "orange",
          ],
        ].map(([Icon, title, n, color]) => (
          <div key={title}>
            <span className={"stat " + color}>
              <Icon />
            </span>
            <div>
              <small>{title}</small>
              <strong>{n}</strong>
            </div>
          </div>
        ))}
      </div>
      <div className="opnote">
        <small>
          Rescue rate counts confirmed recovery actions across chats. Final
          delivery is unverified.
        </small>
        <button
          aria-label="Refresh analytics"
          onClick={() => reload(refresh + 1)}
        >
          <RefreshCw /> Refresh
        </button>
      </div>
      <div className="adminGrid">
        <div>
          <article>
            <h2>Delivery recovery</h2>
            {Object.entries({
              "Customer replies": s.replies,
              "Open chats": s.open,
              Resolved: s.resolved,
              "Provisional rescues": s.rescued,
              "Return to sender": s.outcomes.rto || 0,
              "Opted out": s.outcomes.opt_out || 0,
            }).map(([k, n]) => (
              <div className="tally" key={k}>
                {k}
                <b>{n}</b>
              </div>
            ))}
          </article>
          <article>
            <h2>Unit economics</h2>
            <Cost counts={s.cost} />
          </article>
          <Bars title="Failed attempts by reason" data={s.reasons} />
          <Bars title="Confirmed outcomes" data={s.outcomes} />
        </div>
        <div>
          <article>
            <h2>Support queue</h2>
            {Object.entries({
              "Waiting for support": s.waiting,
              "With an agent": s.handling,
              "Cancellation requests": s.cancel,
              "Waiting without language coverage": s.uncovered,
              "Open over 24h since failure": s.old,
              "Long chats · 6+ messages": s.long,
              "Repeated human requests": s.repeated,
            }).map(([k, n]) => (
              <div className="tally" key={k}>
                {k}
                <b
                  className={
                    n && /Cancellation|coverage/.test(k) ? "danger" : ""
                  }
                >
                  {n}
                </b>
              </div>
            ))}
          </article>
          <Bars title="Orders by language" data={s.languages} />
          <article>
            <h2>Support team</h2>
            {!s.staff.length && (
              <small>No staff assigned to this dataset.</small>
            )}
            {s.staff.map((g, i) => (
              <div key={i} className="tally">
                <div>
                  <b>{g.name}</b>
                  <small>{g.languages.map((l) => names[l]).join(" · ")}</small>
                </div>
                <small>
                  {g.active} active · {g.resolved} resolved
                </small>
              </div>
            ))}
          </article>
        </div>
      </div>
    </>
  );
}
export function Profiles({ grants, open }) {
  return (
    <>
      <p className="opnote">
        Use separate tabs for customer and support. Open Anaya and Maya to try
        the same English chat.
      </p>
      <div className="adminGrid">
        {["customer", "support"].map((kind) => (
          <article key={kind}>
            <h2>{kind === "customer" ? "Customers" : "Support staff"}</h2>
            {grants
              .filter((g) => g.role === kind && g.profile)
              .map((g) => (
                <button key={g.id} className="persona" onClick={() => open(g)}>
                  <span
                    className={
                      "stat " + (g.role === "customer" ? "blue" : "violet")
                    }
                  >
                    {g.role === "customer" ? <UserRound /> : <Headphones />}
                  </span>
                  <div>
                    <b>{g.label}</b>
                    <small>
                      {g.role === "customer"
                        ? {
                            Anaya: "Wakefit · boAt",
                            Rohan: "boAt · Wakefit",
                            Kavya: "Plum · Tamil",
                            Nitin: "Snitch · cancellation",
                          }[g.label]
                        : g.languages.map((l) => names[l]).join(" · ")}
                    </small>
                  </div>
                  <div className="spacer" />
                  <ChevronRight />
                </button>
              ))}
          </article>
        ))}
      </div>
    </>
  );
}
export function Dispatch({ call }) {
  const [data, set] = useState(null),
    [query, search] = useState(""),
    [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [version, update] = useState(0);
  async function refresh(city, change) {
    wait(true);
    fail("");
    try {
      set(
        await call(
          "admin/dispatch&city=" + encodeURIComponent(city || ""),
          change ? { ...change, city } : undefined,
        ),
      );
      update((x) => x + 1);
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    refresh();
  }, []);
  return (
    <>
      {error && <p role="alert">{error}</p>}
      {data?.city ? (
        <>
          <div className="opnote">
            <select
              aria-label="Dispatch city"
              disabled={busy}
              value={data.city}
              onChange={(e) => {
                search("");
                refresh(e.target.value);
              }}
            >
              {data.cities.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
            <button onClick={() => refresh(data.city)}>
              <RefreshCw /> Refresh
            </button>
          </div>
          <article>
            <h2>Delivery shifts · IST</h2>
            <small>
              Each driver has 8 stops per window. Protect stops for regular
              orders first. One spare stop goes to failures over 24 hours old
              until four hours before dispatch, when at least two rescue stops
              exist. Changes cannot displace existing bookings.
            </small>
            <div className="shiftTable" key={version}>
              <div className="shift header">
                <span>Window</span>
                <span>Drivers</span>
                <span>Protected</span>
                <span>Booked</span>
                <span>Spare</span>
                <span />
              </div>
              {data.slots.map((w) => (
                <form
                  className="shift"
                  key={w.date + w.slot}
                  onSubmit={(e) => {
                    e.preventDefault();
                    const f = new FormData(e.target);
                    refresh(data.city, {
                      date: w.date,
                      slot: w.slot,
                      action: "shift",
                      drivers: Number(f.get("drivers")),
                      protected: Number(f.get("protected")),
                    });
                  }}
                >
                  <span>
                    <b>{w.date}</b>
                    <small>{windows[w.slot]}</small>
                  </span>
                  <input
                    name="drivers"
                    required
                    aria-label="Drivers"
                    min="0"
                    max="100"
                    type="number"
                    defaultValue={w.drivers}
                  />
                  <input
                    name="protected"
                    required
                    aria-label="Protected stops"
                    min="0"
                    max="800"
                    type="number"
                    defaultValue={w.protected}
                  />
                  <span>{w.used}</span>
                  <b>{w.free}</b>
                  <button className="outline" disabled={busy}>
                    Save
                  </button>
                </form>
              ))}
            </div>
          </article>
          <article>
            <h2>Parcel readiness</h2>
            <small>
              These are local dispatch inputs. Parcels default to ready. Place a
              hold if a parcel is unavailable for re-attempt.
            </small>
            <input
              className="parcelQuery"
              placeholder="Search by order ID or brand"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
            {data.orders
              .filter((o) =>
                (o.awb + " " + o.brand)
                  .toLowerCase()
                  .includes(query.toLowerCase()),
              )
              .map((o) => (
                <div key={o.id} className="tally">
                  <div>
                    <b>{o.awb}</b>
                    <small>{o.brand}</small>
                  </div>
                  <button
                    disabled={busy}
                    className={"outline " + (o.ready ? "" : "urgent")}
                    onClick={() =>
                      refresh(data.city, {
                        action: "stock",
                        id: o.id,
                        ready: !o.ready,
                      })
                    }
                  >
                    {o.ready ? "Ready · put on hold" : "On hold · mark ready"}
                  </button>
                </div>
              ))}
          </article>
        </>
      ) : (
        <small>{busy ? "Loading shifts…" : "No orders in this dataset."}</small>
      )}
    </>
  );
}
