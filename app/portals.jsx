"use client";
import { useEffect, useState } from "react";
import {
  Boxes,
  Package,
  KeyRound,
  LockKeyhole,
  Search,
  Truck,
  Headphones,
  LogOut,
  Upload,
  ChevronLeft,
  Copy,
  ShieldCheck,
  MapPin,
  MessagesSquare,
  Check,
  RefreshCw,
  UserRound,
} from "lucide-react";
import { Dashboard, Profiles, Dispatch, names, Brands } from "./operations";
import { Channels } from "./channels";
import Customer from "./customer";
const roles = {
  order: "Find order",
  customer: "My account",
  support: "Support",
  admin: "Admin",
};
const sources = [
  { id: "demo", name: "Demo cases" },
  { id: "live", name: "TMS sandbox" },
];
async function request(path, data, token) {
  const res = await fetch("/api/" + path, {
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: "Bearer " + token } : {}),
    },
    ...(data ? { method: "POST", body: JSON.stringify(data) } : {}),
  });
  const result = await res.json();
  if (!res.ok) {
    const err = Error(result.error || "Request failed");
    err.status = res.status;
    throw err;
  }
  return result;
}
function Bar({ logout, title, children }) {
  return (
    <header>
      <div className="nav portnav">
        <div className="brand">
          <span>
            <Boxes />
          </span>
          Rescue Desk
        </div>
        {title && <b>{title}</b>}
        <div className="spacer" />
        {children}
        {logout && (
          <button onClick={logout}>
            <LogOut />
            Sign out
          </button>
        )}
      </div>
    </header>
  );
}
export function Gate({ Desk }) {
  const [user, setUser] = useState(null),
    [kind, setKind] = useState("order"),
    [owner, setOwner] = useState(false),
    [error, err] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    request("entry")
      .then((x) => setOwner(x.owner))
      .catch(() => err("Unable to load sign-in."));
  }, []);
  function change(k) {
    err("");
    setKind(k);
  }
  async function api(p, d) {
    try {
      return await request(p, d, user.token);
    } catch (e) {
      if (e.status === 401) {
        setUser(null);
        err("Your session has ended. Sign in again.");
      }
      throw e;
    }
  }
  async function exit() {
    try {
      await api("logout", {});
    } finally {
      setUser(null);
      change("order");
    }
  }
  if (user) {
    const props = { user, api, exit };
    if (user.role === "support") return <Desk {...props} />;
    if (user.role === "admin")
      return (
        <Admin
          {...props}
          initialTab={user.demoStart ? "Demo people" : "Overview"}
          launch={async (g) => {
            let { code } = await api("admin/profile", { id: g.id });
            let next = await request("login", { kind: g.role, code });
            await api("logout", {});
            setUser(next);
          }}
        />
      );
    return <Orders {...props} />;
  }
  const team = ["support", "admin"].includes(kind);
  return (
    <div className="landing">
      <Bar>
        <button onClick={() => change(team ? "order" : "support")}>
          {team ? <Package /> : <Headphones />}
          {team ? "Customer portal" : "Staff sign in"}
        </button>
      </Bar>
      <div className="landingBody">
        <div className="door">
          <div className="mapArt" aria-hidden="true">
            <div className="river" />
            <div className="routeLine" />
            <span className="point">
              <Package />
            </span>
            <div className="pin">
              <MapPin />
            </div>
            <div className="van">
              <Truck />
            </div>
          </div>
          <div className="inside">
            <h1>{team ? "Team sign in" : "Your delivery"}</h1>
            <p>
              {team
                ? "Use your assigned workspace credentials."
                : "Manage a missed delivery or chat with our team."}
            </p>
            {owner && (
              <button
                className="outline demoJump"
                disabled={busy}
                onClick={async () => {
                  wait(true);
                  err("");
                  try {
                    setUser({
                      ...(await request("login", { kind: "admin" })),
                      demoStart: true,
                    });
                  } catch (e) {
                    err(e.message);
                  } finally {
                    wait(false);
                  }
                }}
              >
                <UserRound />
                Open demo profiles
              </button>
            )}
            <div className="segments">
              {(team ? ["support", "admin"] : ["order", "customer"]).map(
                (k) => (
                  <button
                    key={k}
                    className={kind === k ? "chosen" : ""}
                    onClick={() => change(k)}
                  >
                    {roles[k]}
                  </button>
                ),
              )}
            </div>
            <form
              key={kind}
              onSubmit={async (e) => {
                e.preventDefault();
                err("");
                wait(true);
                try {
                  let d = Object.fromEntries(new FormData(e.target));
                  setUser(await request("login", { kind, ...d }));
                } catch (e) {
                  err(e.message);
                } finally {
                  wait(false);
                }
              }}
            >
              {kind === "order" && (
                <label>
                  Order ID or AWB
                  <div>
                    <Package />
                    <input
                      name="awb"
                      placeholder="Enter your order ID"
                      required
                      autoComplete="off"
                      maxLength={80}
                    />
                  </div>
                </label>
              )}
              {kind === "admin" && owner ? (
                <p className="notice">
                  <ShieldCheck />
                  Continue with your verified site owner account.
                </p>
              ) : (
                <label>
                  {kind === "order"
                    ? "Order access code"
                    : kind === "customer"
                      ? "Account access code"
                      : roles[kind] + " access code"}
                  <div>
                    <KeyRound />
                    <input
                      type="password"
                      name="code"
                      placeholder="Enter your private code"
                      required
                      autoComplete="off"
                    />
                  </div>
                </label>
              )}
              {error && <p role="alert">{error}</p>}
              <button className="primary" disabled={busy}>
                {busy
                  ? "Checking…"
                  : kind === "order"
                    ? "View delivery"
                    : kind === "customer"
                      ? "View my orders"
                      : kind === "admin"
                        ? "Open administration"
                        : "Open support inbox"}
              </button>
            </form>
            <small>
              <LockKeyhole />
              {kind === "order"
                ? "Use the private code issued with your order."
                : "Only authorized accounts can sign in."}
            </small>
          </div>
        </div>
      </div>
    </div>
  );
}
function Orders({ api, user, exit }) {
  const [rows, set] = useState([]),
    [picked, choose] = useState(null),
    [q, query] = useState(""),
    [error, fail] = useState("");
  useEffect(() => {
    api("orders")
      .then((d) => {
        set(d.orders);
        if (user.role === "order") choose(d.orders[0]);
      })
      .catch((e) => fail(e.message));
  }, [picked?.id]);
  return (
    <>
      <Bar logout={exit} title="Customer" />
      {picked ? (
        <div className="chatwrap">
          <div className="line">
            {user.role === "customer" && (
              <button onClick={() => choose(null)}>
                <ChevronLeft />
                My orders
              </button>
            )}
            <small>
              {picked.awb} · {picked.item}
            </small>
          </div>
          <Customer key={picked.id} api={api} id={picked.id} />
        </div>
      ) : (
        <main className="narrow">
          <h1>My orders</h1>
          <div className="search">
            <Search />
            <input
              aria-label="Search orders"
              placeholder="Search by order ID, brand or item"
              value={q}
              onChange={(e) => query(e.target.value)}
            />
          </div>
          {error && <p role="alert">{error}</p>}
          {rows
            .filter((x) =>
              [x.brand, x.awb, x.item]
                .join(" ")
                .toLowerCase()
                .includes(q.toLowerCase()),
            )
            .map((x) => (
              <button key={x.id} className="orderRow" onClick={() => choose(x)}>
                <span className="stat blue">
                  <Package />
                </span>
                <div>
                  <b>
                    {x.brand} · {x.item}
                  </b>
                  <small>
                    {x.awb} · ₹{x.amount}
                  </small>
                </div>
                <div className="spacer" />
                <MessagesSquare />
                {x.state === "Unopened" ? "Start chat" : "Open chat"}
              </button>
            ))}
          {!rows.some((x) =>
            [x.brand, x.awb, x.item]
              .join(" ")
              .toLowerCase()
              .includes(q.toLowerCase()),
          ) && <p>No matching orders</p>}
        </main>
      )}
    </>
  );
}
function Admin({ api, exit, launch, initialTab }) {
  const [tab, switchTab] = useState(initialTab),
    [spoken, setSpoken] = useState([]);
  const [data, set] = useState({ files: [], grants: [] }),
    [mode, select] = useState("demo"),
    [orders, list] = useState([]),
    [q, search] = useState(""),
    [awbs, check] = useState([]),
    [role, pick] = useState("order"),
    [error, fail] = useState(""),
    [result, show] = useState(""),
    [issued, reveal] = useState(null),
    [busy, wait] = useState(false),
    [copied, copy] = useState(false);
  const call = (path, d) => {
    let [route, extra] = path.split("&");
    return api(route + "?mode=" + mode + (extra ? "&" + extra : ""), d);
  };
  async function refresh() {
    set(await api("admin/overview"));
  }
  async function run(fn) {
    wait(true);
    fail("");
    show("");
    try {
      await fn();
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    refresh().catch((e) => fail(e.message));
  }, []);
  useEffect(() => {
    let live = true;
    check([]);
    list([]);
    search("");
    call("admin/orders")
      .then((d) => {
        if (live) list(d.orders);
      })
      .catch((e) => fail(e.message));
    return () => {
      live = false;
    };
  }, [mode]);
  const files = [...data.files.filter((x) => x.kind === "orders"), ...sources];
  const matches = orders.filter((x) =>
    [x.awb, x.brand, x.reason]
      .join(" ")
      .toLowerCase()
      .includes(q.toLowerCase()),
  );
  async function upload(e) {
    e.preventDefault();
    let f = new FormData(e.target).get("file");
    await run(async () => {
      if (!f.size || f.size > 3000000)
        throw Error("Select a JSON or JSONL file up to 3 MB.");
      const text = (await f.text()).trim();
      let rows;
      try {
        rows = text.startsWith("[")
          ? JSON.parse(text)
          : text
              .split(/\r?\n/)
              .filter(Boolean)
              .map((v) => JSON.parse(v));
      } catch {
        throw Error("Could not parse this file. Use JSONL or a JSON array.");
      }
      let d = await api("admin/datasets", {
        rows,
        name: f.name,
        kind: rows[0]?.conversation_id ? "samples" : "orders",
      });
      await refresh();
      show(
        d.count +
          " records available. Identical imports reuse their existing dataset.",
      );
      if (d.kind === "orders") select(d.id);
    });
  }
  return (
    <>
      <Bar title="Administration" logout={exit} />
      <main className="admin">
        <div className="ophead">
          <h1>Operations</h1>
          {tab !== "Demo people" && (
            <select
              aria-label="Dataset"
              value={mode}
              onChange={(e) => select(e.target.value)}
            >
              {files.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          )}
        </div>
        <div className="optabs">
          {[
            "Overview",
            "Dispatch",
            "Brands",
            "AI & voice",
            "Demo people",
            "Data & access",
          ].map((t) => (
            <button
              key={t}
              className={t === tab ? "selected" : ""}
              onClick={() => {
                switchTab(t);
                fail("");
                show("");
              }}
            >
              {t}
            </button>
          ))}
        </div>
        {error && <p role="alert">{error}</p>}
        {result && <p className="notice">{result}</p>}
        {tab === "Overview" ? (
          <Dashboard call={call} key={mode} />
        ) : tab === "Dispatch" ? (
          <Dispatch call={call} key={mode} />
        ) : tab === "AI & voice" ? (
          <Channels key={mode} call={call} mode={mode} />
        ) : tab === "Brands" ? (
          <Brands key={mode} call={call} />
        ) : tab === "Demo people" ? (
          <Profiles grants={data.grants} open={(g) => run(() => launch(g))} />
        ) : (
          <div className="adminGrid">
            <div>
              <article>
                <h2>Datasets</h2>
                {data.files.map((d) => (
                  <div className="fileRow" key={d.id}>
                    <span className="stat blue">
                      {d.kind === "orders" ? <Package /> : <MessagesSquare />}
                    </span>
                    <div>
                      <b>{d.name}</b>
                      <small>
                        {d.count.toLocaleString("en-IN")}{" "}
                        {d.kind === "orders" ? "orders" : "conversations"}
                      </small>
                    </div>
                    <div className="spacer" />
                    {d.kind === "samples" ? (
                      <button
                        disabled={busy}
                        onClick={() =>
                          run(async () => {
                            let a = Object.values(
                              await api("admin/replay", { id: d.id }),
                            );
                            show(
                              a.reduce((t, x) => t + x.passed, 0) +
                                " / " +
                                d.count +
                                " sample outcomes matched in offline replay.",
                            );
                          })
                        }
                      >
                        Run eval
                      </button>
                    ) : (
                      <button disabled={busy} onClick={() => select(d.id)}>
                        {d.id === mode ? "Selected" : "Select"}
                      </button>
                    )}
                  </div>
                ))}
                <form className="fileForm" onSubmit={upload}>
                  <label>
                    Import orders or sample conversations
                    <input
                      name="file"
                      type="file"
                      required
                      accept=".json,.jsonl,.ndjson"
                    />
                  </label>
                  <button disabled={busy} className="outline">
                    <Upload />
                    Import dataset
                  </button>
                </form>
              </article>
              <article>
                <h2>Active access</h2>
                {!data.grants.length && <p>No access codes issued.</p>}
                {data.grants.map((g) => (
                  <div key={g.id} className="fileRow">
                    <div>
                      <b>{g.label}</b>
                      <small>
                        {g.role} · {files.find((f) => f.id === g.source)?.name}{" "}
                        {g.role === "support" &&
                          (g.languages?.map((l) => names[l]).join(" / ") ||
                            " · Reissue with languages")}
                      </small>
                      {g.role === "support" && (
                        <details>
                          <summary>Languages</summary>
                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              const languages = new FormData(e.target).getAll(
                                "lang",
                              );
                              run(async () => {
                                await api("admin/languages", {
                                  id: g.id,
                                  languages,
                                });
                                await refresh();
                              });
                            }}
                          >
                            {Object.entries(names).map(([l, n]) => (
                              <label key={l}>
                                <input
                                  type="checkbox"
                                  name="lang"
                                  value={l}
                                  defaultChecked={g.languages?.includes(l)}
                                />
                                {n}
                              </label>
                            ))}
                            <button type="submit">Save languages</button>
                          </form>
                        </details>
                      )}
                    </div>
                    <div className="spacer" />
                    <button
                      onClick={() =>
                        run(async () => {
                          await api("admin/revoke", { id: g.id });
                          await refresh();
                          if (issued?.id === g.id) reveal(null);
                        })
                      }
                    >
                      Revoke
                    </button>
                  </div>
                ))}
              </article>
            </div>
            <article>
              <h2>Issue access</h2>
              <form
                className="grant"
                onSubmit={(e) => {
                  e.preventDefault();
                  const label = new FormData(e.target).get("label");
                  run(async () => {
                    let g = await call("admin/grants", {
                      label,
                      role,
                      awbs,
                      languages: spoken,
                    });
                    reveal({ ...g, orders: awbs });
                    copy(false);
                    await refresh();
                  });
                }}
              >
                <label>
                  Dataset
                  <select value={mode} onChange={(e) => select(e.target.value)}>
                    {files.map((x) => (
                      <option key={x.id} value={x.id}>
                        {x.name}
                      </option>
                    ))}
                  </select>
                </label>
                {mode === "live" && (
                  <button
                    type="button"
                    disabled={busy}
                    className="outline"
                    onClick={() =>
                      run(async () => {
                        let page;
                        do {
                          page = await call("sync", {});
                          show("Syncing page " + page.page);
                        } while (page.next);
                        list((await call("admin/orders")).orders);
                        show("Sync complete");
                      })
                    }
                  >
                    <RefreshCw />
                    Sync TMS
                  </button>
                )}
                <label>
                  Access type
                  <select
                    value={role}
                    onChange={(e) => {
                      pick(e.target.value);
                      check([]);
                    }}
                  >
                    <option value="order">One order</option>
                    <option value="customer">Customer account</option>
                    <option value="support">Support staff</option>
                  </select>
                </label>
                <label>
                  Label
                  <input
                    name="label"
                    maxLength={60}
                    required
                    placeholder="Name for this access grant"
                  />
                </label>
                {role !== "support" ? (
                  <div>
                    <div className="search">
                      <Search />
                      <input
                        placeholder="Search by ID or brand"
                        value={q}
                        onChange={(e) => search(e.target.value)}
                      />
                    </div>
                    <small>
                      {matches.length} matches · {awbs.length} selected
                    </small>
                    <div className="orderPick">
                      {matches.slice(0, 100).map((o) => (
                        <label key={o.awb}>
                          <input
                            type={role === "order" ? "radio" : "checkbox"}
                            name="row"
                            checked={awbs.includes(o.awb)}
                            onChange={(e) =>
                              check(
                                role === "order"
                                  ? [o.awb]
                                  : e.target.checked
                                    ? [...awbs, o.awb]
                                    : awbs.filter((v) => v !== o.awb),
                              )
                            }
                          />
                          <span>
                            {o.awb}
                            <small>
                              {o.brand} {o.lang} ·{" "}
                              {o.reason?.replaceAll("_", " ").toLowerCase()}
                            </small>
                          </span>
                        </label>
                      ))}
                    </div>
                  </div>
                ) : (
                  <fieldset className="spoken">
                    <legend>Spoken languages</legend>
                    {Object.entries(names).map(([l, n]) => (
                      <label key={l}>
                        <input
                          type="checkbox"
                          checked={spoken.includes(l)}
                          onChange={(e) =>
                            setSpoken(
                              e.target.checked
                                ? [...spoken, l]
                                : spoken.filter((v) => v !== l),
                            )
                          }
                        />
                        {n}
                      </label>
                    ))}
                    <small>Only chats in these languages are visible.</small>
                  </fieldset>
                )}
                <button
                  className="primary"
                  disabled={
                    busy || (role === "support" ? !spoken.length : !awbs.length)
                  }
                >
                  <KeyRound />
                  Create private code
                </button>
              </form>
              {issued && (
                <div className="overlay">
                  <div className="dialog">
                    <h2>
                      {issued.label} · {issued.role}
                    </h2>
                    <small>
                      Copy this code now. It expires after 30 days and cannot be
                      displayed again.
                    </small>
                    {issued.role === "order" && <b>{issued.orders[0]}</b>}
                    <code>{issued.token}</code>
                    <button
                      className="primary"
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(issued.token);
                          copy(true);
                        } catch {
                          copy(false);
                        }
                      }}
                    >
                      {copied ? <Check /> : <Copy />}
                      {copied ? "Copied" : "Copy code"}
                    </button>
                    <button onClick={() => reveal(null)}>Done</button>
                  </div>
                </div>
              )}
            </article>
          </div>
        )}
      </main>
    </>
  );
}
