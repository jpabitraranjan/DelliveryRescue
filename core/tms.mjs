import { actions } from "./agent.mjs";
const root = "https://d2fx6o52qv8n2b.cloudfront.net/v1/";
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const canonical = (value) =>
  String(value).normalize("NFC").trim().replace(/\s+/gu, " ").toLowerCase();
export function tms(key, db, token, send = fetch, sleep = wait) {
  // Atomically reserve one request every 2.05 seconds across workers sharing a tenant.
  async function request(path, body, id) {
    for (let i = 0; i < 4; i++) {
      let slot = await db
        .prepare(
          "INSERT INTO limits(k,at) VALUES (?,?) ON CONFLICT(k) DO UPDATE SET at=max(excluded.at,limits.at+2050) RETURNING at",
        )
        .bind(token, Date.now())
        .first();
      await sleep(Math.max(0, slot.at - Date.now()));
      let res;
      try {
        res = await send(root + path, {
          method: body ? "POST" : "GET",
          headers: {
            Authorization: "Bearer " + key,
            "Content-Type": "application/json",
            ...(id ? { "Idempotency-Key": id } : {}),
          },
          body: body ? JSON.stringify(body) : undefined,
          signal: AbortSignal.timeout(9000),
          redirect: "error",
        });
        if (res.ok) return await res.json();
      } catch {}
      if (res && res.status < 500 && res.status !== 429 && !res.ok)
        throw new Error("TMS rejected " + res.status);
      let retry = res?.headers.get("Retry-After");
      let delay = retry
        ? Number.isFinite(+retry)
          ? +retry * 1000
          : Date.parse(retry) - Date.now()
        : 0;
      if (i < 3)
        await sleep(Math.max(delay || 0, 400 * 2 ** i + Math.random() * 250));
    }
    throw new Error("Unverified");
  }
  return {
    page: (n) => request("ndr?status=open&per_page=50&page=" + n),
    async lookup(awb) {
      return (
        await request("ndr?status=open&awb=" + encodeURIComponent(awb))
      ).data.find((x) => x.awb === awb && x.status !== "closed");
    },
    async pin(p) {
      return (await request("pincodes/" + p)).serviceable === true;
    },
    async write(awb, job) {
      let path = "shipments/" + encodeURIComponent(awb),
        { act, body, key: id } = job;
      try {
        return await request(path + "/" + actions[act], body, id);
      } catch (err) {
        if (err.message !== "Unverified") throw err;
        const s = await request(path);
        if (
          (act === "reattempt" &&
            s.next_attempt?.date === body.date &&
            typeof s.next_attempt?.slot === "string" &&
            canonical(s.next_attempt.slot) === canonical(body.slot)) ||
          (act === "opt_out" && s.opted_out) ||
          (act === "prepaid" && s.payment_mode?.toLowerCase() === "prepaid") ||
          (act === "rto" &&
            /^rto(?:$|[_ -](?:confirmed|initiated|in[_ -]transit|delivered|scheduled)$)/i.test(
              s.status?.trim(),
            )) ||
          (act === "address_update" &&
            Object.entries(body).every(
              ([k, v]) =>
                s.address?.[k] != null &&
                canonical(s.address[k]) === canonical(v),
            ))
        )
          return s;
        throw err;
      }
    },
  };
}
