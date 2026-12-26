import {
  openCase,
  valid,
  turn,
  complete,
  tick,
  stop,
  add,
  reasons,
} from "./agent.mjs";
import { tms } from "./tms.mjs";
import { draft, fake, seed } from "./demo.mjs";

const enc = new TextEncoder();
import { access, cleanGrant, digest, response, fail, deny } from "./access.mjs";
import {
  begin,
  pilot,
  sampleSet,
  project,
  replay,
  validate,
  languages,
} from "./catalog.mjs";
const messages = (c, start = 0) =>
  c.events
    .slice(start)
    .filter((e) => e.role === "agent")
    .map(({ text }) => ({ text }));
const closed = (c) => ["Resolved", "Opted out", "Closed"].includes(c.state);
async function cipher(secret) {
  const key = await crypto.subtle.importKey(
    "raw",
    await crypto.subtle.digest("SHA-256", enc.encode(secret)),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );
  return {
    async pack(data) {
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const out = new Uint8Array(
        await crypto.subtle.encrypt(
          { name: "AES-GCM", iv },
          key,
          enc.encode(JSON.stringify(data)),
        ),
      );
      let s = String.fromCharCode(...iv);
      for (let i = 0; i < out.length; i += 4096)
        s += String.fromCharCode(...out.slice(i, i + 4096));
      return btoa(s);
    },
    async read(str) {
      const bytes = Uint8Array.from(atob(str), (c) => c.charCodeAt(0));
      return JSON.parse(
        new TextDecoder().decode(
          await crypto.subtle.decrypt(
            { name: "AES-GCM", iv: bytes.slice(0, 12) },
            key,
            bytes.slice(12),
          ),
        ),
      );
    },
  };
}
function summary(c) {
  const {
    id,
    brand,
    reason,
    lang,
    state,
    updated,
    outcome,
    started,
    resolved,
  } = c;
  let turns = c.events.filter((e) => e.role === "customer").length;
  return {
    id,
    brand,
    reason,
    lang,
    state,
    updated,
    outcome,
    started,
    resolved,
    name: brand + " · " + c.awb.slice(-5),
    turns,
    requests: c.humanRequests || 0,
    long: turns >= 6,
    preview: c.events.filter((e) => e.role !== "event").at(-1)?.text,
    contacted: c.events.some((e) => e.role === "agent"),
  };
}
export async function service(req, env) {
  try {
    return await handle(req, env);
  } catch (err) {
    return fail(
      err.message === "conflict" ? 409 : 503,
      err.message === "conflict"
        ? "Case changed. Refresh and retry."
        : "Service unavailable. Please retry.",
    );
  }
}
async function handle(req, env) {
  const url = new URL(req.url),
    path = url.pathname.slice(5),
    db = env.DB,
    post = req.method === "POST";
  const evaluation = /^eval\/conversations(?:\/[a-f0-9]{64}\/messages)?$/.test(
    path,
  );
  if (evaluation && (env.ENABLE_EVAL !== "1" || !post))
    return fail(404, "Disabled");
  if (!db || !env.DATA_SECRET) return fail(503, "Storage unavailable");
  if (post && !req.headers.get("content-type")?.includes("application/json"))
    return fail(415, "Expected JSON");
  const sql = (q, ...values) => db.prepare(q).bind(...values);
  const flag = async (k) =>
    (await sql("SELECT v FROM flags WHERE k=?", k).first())?.v;
  const set = (k, v) =>
    sql("INSERT OR REPLACE INTO flags(k,v) VALUES (?,?)", k, String(v)).run();
  const auth = access(req, env, sql, flag, set);
  if (path === "entry" && !post) return response({ owner: auth.owner });
  const user =
    env.SYSTEM_JOB === true ? { role: "system" } : await auth.current();
  if (!user && !evaluation && path !== "login")
    return fail(401, "Sign in required");
  const admin = user?.role === "admin",
    system = user?.role === "system",
    staff = user?.role === "support",
    customer = ["customer", "order"].includes(user?.role);
  if (path.startsWith("admin/") && !admin) return deny();
  const max = path === "admin/datasets" ? 3000000 : 16000;
  if (+req.headers.get("content-length") > max)
    return fail(413, "Payload too large");
  const raw = post ? await req.text() : "";
  if (raw.length > max) return fail(413, "Payload too large");
  let body = {};
  if (post) {
    try {
      body = JSON.parse(raw);
      if (!body || typeof body !== "object" || Array.isArray(body))
        throw Error();
    } catch {
      return fail(400, "Invalid JSON");
    }
  }
  if (path === "login" && post) return user ? deny() : auth.login(body);
  if (path === "logout" && post && user?.sk) {
    await sql("DELETE FROM flags WHERE k=?", user.sk).run();
    return response({ ok: true });
  }
  const vault = await cipher(env.DATA_SECRET);
  const source = user?.source;
  const mode = evaluation
    ? "eval"
    : staff || customer
      ? source
      : url.searchParams.get("mode") || "pilot";
  const tenant = mode;
  if (!evaluation && !/^(?:live|demo|pilot|upload-[a-f0-9-]+)$/.test(mode))
    return deny();
  if (evaluation && user) return deny();
  async function catalog(t) {
    if (t === "pilot") return pilot;
    if (!t.startsWith("upload-")) return [];
    let meta = JSON.parse((await flag("file:" + t)) || "null");
    if (meta?.kind !== "orders") return [];
    return (await vault.read(await flag("rows:" + t))).map((a) => ({
      ...project(a),
      id: t + "-" + a[0],
    }));
  }
  async function insert(c, t) {
    return sql(
      "INSERT OR IGNORE INTO cases(id,tenant,awb,data,due,updated) VALUES (?,?,?,?,?,?)",
      c.id,
      t,
      c.awb,
      await vault.pack(c),
      c.due ?? null,
      c.updated,
    );
  }
  async function save(c) {
    const rev = c.rev++;
    let q = await sql(
      "UPDATE cases SET data=?,due=?,updated=?,rev=rev+1 WHERE id=? AND rev=?",
      await vault.pack(c),
      c.due ?? null,
      c.updated,
      c.id,
      rev,
    ).run();
    if (!q.meta.changes) throw new Error("conflict");
  }
  const load = async (row) =>
    row ? { ...(await vault.read(row.data)), rev: row.rev } : null;
  const get = async (id, t = tenant) =>
    load(
      await sql("SELECT * FROM cases WHERE id=? AND tenant=?", id, t).first(),
    );
  const maskChat = (c) => ({
    state: c.state,
    brand: c.brand,
    lang: c.lang,
    events: c.events.filter((e) => e.role !== "event"),
  });
  const masked = (c) => ({
    ...summary(c),
    events: c.events,
    assigned: c.assignee === user.id,
    unverified: !!c.job,
  });
  async function seedDemo() {
    if (await flag("demo-enabled")) return;
    const initial = await seed();
    await db.batch(
      await Promise.all(
        initial.map((c, i) => {
          c.id = "demo-" + i;
          return insert(c, "demo");
        }),
      ),
    );
    await set("demo-enabled", "1");
  }
  async function resolveOrders(t, awbs) {
    if (t === "demo") await seedDemo();
    let available = await catalog(t),
      orders = [];
    for (const awb of awbs) {
      let row = available.find((x) => x.awb === awb);
      if (!row && ["live", "demo"].includes(t))
        row = await sql(
          "SELECT id,awb FROM cases WHERE tenant=? AND awb=? ORDER BY updated DESC LIMIT 1",
          t,
          awb,
        ).first();
      if (!row) return null;
      orders.push({ id: row.id, awb });
    }
    return orders;
  }
  if (admin) {
    if (path === "admin/retry" && post && mode === "live") {
      const item = await get(body.id);
      if (!item?.job || !env.TMS_KEY) return fail(409, "No pending operation");
      if (item.job.act !== "opt_out" && (await flag(item.phoneHash)))
        return deny();
      if (
        item.job.act === "reattempt" &&
        !valid(item.job.body.date, Date.now())
      )
        return fail(409, "Stale slot requires dispatch review");
      await tms(env.TMS_KEY, db, await digest(env.TMS_KEY)).write(
        item.awb,
        item.job,
      );
      complete(item);
      await save(item);
      return response({ ok: true });
    }
    if (path === "admin/datasets" && post) {
      if (
        typeof body.name !== "string" ||
        !body.name.trim() ||
        body.name.length > 90
      )
        return fail(400, "Enter a dataset name");
      let rows;
      try {
        rows = validate(body.rows, body.kind);
      } catch (e) {
        return fail(400, e.message);
      }
      let id = "upload-" + (await digest(JSON.stringify(rows))).slice(0, 32);
      let meta = {
        id,
        name: body.name.trim(),
        kind: body.kind,
        count: rows.length,
      };
      const data = await vault.pack(rows);
      if (data.length > 1850000)
        return fail(413, "Split this dataset into smaller files.");
      await db.batch([
        sql(
          "INSERT OR IGNORE INTO flags(k,v) VALUES (?,?)",
          "rows:" + id,
          data,
        ),
        sql(
          "INSERT OR IGNORE INTO flags(k,v) VALUES (?,?)",
          "file:" + id,
          JSON.stringify(meta),
        ),
      ]);
      return response(meta, 201);
    }
    if (path === "admin/replay" && post) {
      let id = body.id;
      if (id === "samples") return response(await replay(sampleSet));
      if (
        !/^upload-[a-f0-9]{32}$/.test(id) ||
        JSON.parse((await flag("file:" + id)) || "null")?.kind !== "samples"
      )
        return deny();
      return response(await replay(await vault.read(await flag("rows:" + id))));
    }
    if (path === "admin/overview" && !post) {
      let files = (
        await sql("SELECT v FROM flags WHERE k LIKE 'file:%'").all()
      ).results.map((r) => JSON.parse(r.v));
      let grants = (
        await sql("SELECT v FROM flags WHERE k LIKE 'grant:%'").all()
      ).results
        .map((r) => JSON.parse(r.v))
        .filter((g) => g.role !== "admin" && g.expires > Date.now())
        .map(cleanGrant);
      return response({
        files: [
          {
            id: "pilot",
            name: "Pilot v1.1",
            kind: "orders",
            count: pilot.length,
          },
          {
            id: "samples",
            name: "Pilot conversations",
            kind: "samples",
            count: sampleSet.length,
          },
          ...files,
        ],
        grants,
      });
    }
    if (path === "admin/orders" && !post) {
      if (mode === "demo") await seedDemo();
      const compact = (await catalog(mode)).map(
        ({ awb, brand, reason, lang }) => ({ awb, brand, reason, lang }),
      );
      if (["demo", "live"].includes(mode))
        for (const row of (
          await sql(
            "SELECT awb FROM cases WHERE tenant=? ORDER BY updated DESC",
            mode,
          ).all()
        ).results)
          compact.push(row);
      return response({ orders: compact });
    }
    if (path === "admin/grants" && post) {
      if (
        !["support", "customer", "order"].includes(body.role) ||
        typeof body.label !== "string" ||
        !body.label.trim() ||
        body.label.length > 60
      )
        return fail(400, "Enter a valid role and label");
      if (mode.startsWith("upload-") && !(await catalog(mode)).length)
        return deny();
      let orders = [];
      if (body.role !== "support") {
        if (
          !Array.isArray(body.awbs) ||
          body.awbs.length < 1 ||
          body.awbs.length > (body.role === "order" ? 1 : 50) ||
          body.awbs.some((x) => typeof x !== "string")
        )
          return fail(400, "Choose authorized orders");
        orders = await resolveOrders(mode, [
          ...new Set(body.awbs.map((x) => x.trim().toUpperCase())),
        ]);
        if (!orders)
          return fail(400, "An order was not found in the chosen dataset");
      }
      return response(
        await auth.issue(body.role, body.label.trim(), mode, orders),
        201,
      );
    }
    if (path === "admin/revoke" && post) {
      let r = (
        await sql("SELECT k,v FROM flags WHERE k LIKE 'grant:%'").all()
      ).results.find((r) => JSON.parse(r.v).id === body.id);
      if (!r || JSON.parse(r.v).role === "admin") return deny();
      await sql("DELETE FROM flags WHERE k=?", r.k).run();
      return response({ ok: true });
    }
  }
  if (path === "orders" && !post && customer) {
    let rows = await catalog(mode),
      orders = [];
    for (let grant of user.orders) {
      let c = (await get(grant.id)) || rows.find((r) => r.id === grant.id);
      if (c)
        orders.push({
          id: c.id,
          awb: c.awb,
          state: c.state,
          lang: c.lang,
          brand: c.brand,
          item: c.item,
          amount: c.amount,
        });
    }
    return response({ orders });
  }
  async function convert(e, key, t) {
    let c = openCase(e),
      account = await digest(key);
    c.id = await digest([env.DATA_SECRET, t, account, c.ndr].join("|"));
    c.phoneHash = await digest(
      [
        env.DATA_SECRET,
        account,
        t === "eval" ? e.awb : e.customer.phone || e.awb,
      ].join("|"),
    );
    if (t === "eval") c.key = key;
    if (await flag(c.phoneHash)) {
      c.events = c.events.slice(0, 1);
      c.state = "Opted out";
      c.due = null;
    }
    return c;
  }
  if (path === "eval/conversations") {
    let { awb, tms_api_key: key } = body;
    if (!key || typeof key !== "string" || !/^[\w-]{2,80}$/.test(awb))
      return fail(400, "Missing key or AWB");
    const e = await tms(key, db, await digest(key)).lookup(awb);
    if (!e) return fail(404, "No open NDR");
    let c = await convert(e, key, tenant);
    await (await insert(c, tenant)).run();
    c = await get(c.id);
    return response({
      conversation_id: c.id,
      messages: c.state === "Opted out" ? [] : messages(c).slice(0, 1),
    });
  }
  if ((system || admin) && path === "sync" && post && mode === "live") {
    let key = env.TMS_KEY;
    if (!key) return fail(400, "Configure TMS_KEY");
    let page = Number((await flag("cursor")) || 1);
    let result = await tms(key, db, await digest(key)).page(page);
    if (result.data.length) {
      const entries = await Promise.all(
        result.data.map(async (e) => insert(await convert(e, key, mode), mode)),
      );
      await db.batch(entries);
    }
    await set("cursor", result.next_page || 1);
    return response({ page, next: result.next_page, total: result.total });
  }
  if (path === "cases" && !post && staff) {
    if (mode === "demo") await seedDemo();
    let rows = (
      await sql(
        "SELECT data,rev FROM cases WHERE tenant=? ORDER BY updated DESC",
        tenant,
      ).all()
    ).results;
    const cases = [];
    for (let i = 0; i < rows.length; i += 50)
      cases.push(
        ...(await Promise.all(
          rows.slice(i, i + 50).map(async (r) => summary(await load(r))),
        )),
      );
    return response({ cases });
  }
  if (admin && path === "new" && post && mode === "demo") {
    if (
      !languages.includes(body.lang) ||
      !reasons.includes(body.reason) ||
      !body.name?.trim()
    )
      return fail(400, "Name and reason are required");
    let c = draft(
      body.name.slice(0, 50),
      body.reason,
      body.lang,
      "boAt",
      "Bengaluru",
      1499,
      "Airdopes 141",
      Date.now(),
    );
    await (await insert(c, mode)).run();
    return response({ awb: c.awb });
  }
  if ((staff || admin || system) && path === "tick" && post) {
    const due = (
      await sql(
        "SELECT * FROM cases WHERE due<=? AND (? OR tenant=?) ORDER BY due LIMIT 20",
        Date.now(),
        system || admin ? 1 : 0,
        tenant,
      ).all()
    ).results;
    for (let row of due) {
      let c = await load(row);
      if (c.phoneHash && (await flag(c.phoneHash))) {
        c.state = "Opted out";
        c.due = null;
      } else tick(c);
      await save(c);
    }
    return response({ checked: due.length });
  }
  let id;
  if (evaluation)
    id = path.match(/^eval\/conversations\/([a-f0-9]{64})\/messages$/)?.[1];
  else if (staff) id = path.match(/^cases\/([\w-]+)$/)?.[1];
  else if (customer) id = path.match(/^orders\/([\w-]+)\/chat$/)?.[1];
  if (!id || (customer && !user.orders.some((o) => o.id === id))) return deny();
  if (customer && post && Object.keys(body).some((k) => k !== "text"))
    return deny();
  if (staff && post && !["take", "release", "operator"].includes(body.action))
    return deny();
  let c = await get(id);
  if (!c && customer) {
    let row = (await catalog(mode)).find((x) => x.id === id);
    if (row) {
      await (await insert(begin(row), tenant)).run();
      c = await get(id);
    }
  }
  if (!c) return fail(404, "Conversation unavailable");
  if (!post) return response(customer ? maskChat(c) : masked(c));

  if (staff && body.action !== "take" && c.assignee !== user.id) return deny();

  if (staff && body.action === "take" && c.state === "Human" && c.assignee) {
    let active = (
      await sql("SELECT v FROM flags WHERE k LIKE 'grant:%'").all()
    ).results.some((r) => {
      let g = JSON.parse(r.v);
      return g.id === c.assignee && g.expires > Date.now();
    });
    if (active) return fail(409, "Already assigned");
  }
  let start = c.events.length,
    text = typeof body.text === "string" ? body.text.trim() : "";
  if (text.length > 2000) return fail(400, "Message too long");
  let key = c.key || env.TMS_KEY;
  let client = c.demo ? fake : tms(key, db, await digest(key));
  const opted = async () => c.phoneHash && (await flag(c.phoneHash));
  if (c.state === "Opted out" || (await opted())) {
    if (!staff && c.job?.act === "opt_out") {
      await client.write(c.awb, c.job);
      complete(c);
      await save(c);
    }
    return evaluation
      ? response({ messages: messages(c, start) })
      : response(
          customer
            ? maskChat({ ...c, state: "Opted out" })
            : masked({ ...c, state: "Opted out" }),
        );
  }
  if (staff && body.action === "take" && !closed(c)) {
    c.assignee = user.id;
    c.state = "Human";
    c.due = null;
    c.pending = null;
    add(c, "event", "Operator took over");
  } else if (
    staff &&
    body.action === "release" &&
    c.state === "Human" &&
    !c.job
  ) {
    c.state = "Active";
    delete c.assignee;
    add(c, "event", "Automation resumed");
  } else if (
    staff &&
    body.action === "operator" &&
    c.state === "Human" &&
    text
  ) {
    if (
      /refund|discount|free (delivery|shipping)|छूट|रिफंड|தள்ளுபடி|%/i.test(
        text,
      )
    )
      return fail(400, "Pricing promises are restricted");
    add(c, "operator", text);
  } else if ((customer || evaluation) && text) {
    if (c.job && !stop(text)) {
      if (evaluation) {
        await client.write(c.awb, c.job);
        complete(c);
        await save(c);
        return response({ messages: messages(c, start) });
      }
      return fail(409, "Previous write needs review");
    }
    if (stop(text) && c.phoneHash) await set(c.phoneHash, "1");
    await turn(c, text, {
      pin: client.pin,
      write: async (job) => {
        if (job.act !== "opt_out" && (await opted()))
          throw new Error("suppressed");
        await save(c); // persist the exact operation and CAS revision before any network effect
        if (!c.demo) await client.write(c.awb, job);
      },
    });
  } else return fail(400, "Invalid message or transition");
  await save(c);
  return evaluation
    ? response({ messages: messages(c, start) })
    : response(customer ? maskChat(c) : masked(c));
}
