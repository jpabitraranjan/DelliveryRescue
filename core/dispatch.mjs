import { day, valid } from "./schedule.mjs";
import { say } from "./copy.mjs";

export const windows = {
  morning: "08:00–12:00",
  afternoon: "12:00–17:00",
  evening: "17:00–21:00",
};
export const startTime = ({ date, slot }) =>
  Date.parse(date + "T" + windows[slot]?.slice(0, 5) + ":00+05:30");
export function calendar(now) {
  return [0, 1, 2, 3]
    .flatMap((i) =>
      Object.keys(windows).map((slot) => ({ date: day(now, i), slot })),
    )
    .filter((w) => valid(w.date, now) && startTime(w) > now + 30 * 60000);
}
export const slotName = (c, w) =>
  w.date + " · " + say(c, w.slot) + " " + windows[w.slot] + " IST";
export const same = (a, b) => a.date === b.date && a.slot === b.slot;
export const aged = (c, now) =>
  now - (c.events?.[0]?.at ?? c.started) >= 86400000;
const standard = { drivers: 1, protected: 5 };
export function dispatch(sql, scope) {
  const base = encodeURIComponent(scope) + "|";
  const hold = (id) => "hold|" + base + id;
  const route = (city) =>
    base +
    encodeURIComponent(city.trim().toLowerCase()).replaceAll("*", "%2A") +
    "|";
  const key = (city, w) => route(city) + w.date + "|" + w.slot;
  async function board(city, now = Date.now()) {
    let prefix = route(city);
    const rows = (
      await sql(
        "SELECT k,v FROM flags WHERE k GLOB ? OR k GLOB ?",
        "plan|" + prefix + "*",
        "seat|" + prefix + "*",
      ).all()
    ).results;
    let plans = new Map(rows.map((r) => [r.k, r.v]));
    return calendar(now).map((w) => {
      let id = key(city, w),
        prior = plans.get("plan|" + id) ?? null;
      let config = prior ? JSON.parse(prior) : standard;
      let used = rows.filter((r) => r.k.startsWith("seat|" + id + "|")).length;
      const free = config.drivers * 8 - config.protected - used;
      return { ...w, ...config, used, free: Math.max(0, free), prior };
    });
  }
  async function change(city, w) {
    if (
      !calendar(Date.now()).some((a) => same(a, w)) ||
      !Number.isInteger(w.drivers) ||
      w.drivers < 0 ||
      w.drivers > 100 ||
      !Number.isInteger(w.protected) ||
      w.protected < 0 ||
      w.protected > w.drivers * 8
    )
      return false;
    let id = key(city, w);
    const r = await sql(
      "INSERT OR REPLACE INTO flags(k,v) SELECT ?,? WHERE (SELECT count(*) FROM flags WHERE k GLOB ?) <= ?",
      "plan|" + id,
      JSON.stringify({ drivers: w.drivers, protected: w.protected }),
      "seat|" + id + "|*",
      w.drivers * 8 - w.protected,
    ).run();
    return !!r.meta.changes;
  }
  async function ready(id) {
    return !(await sql("SELECT 1 FROM flags WHERE k=?", hold(id)).first());
  }
  async function stock(id, ok) {
    return sql(
      ok
        ? "DELETE FROM flags WHERE k=?"
        : "INSERT OR REPLACE INTO flags(k,v) VALUES(?,'held')",
      hold(id),
    ).run();
  }
  // A stop is protected for aged NDRs until four hours before dispatch.
  // This comes out of the rescue pool only. Never borrow regular stops.
  function quota(c, w, now) {
    return (
      w.drivers * 8 -
      w.protected -
      Number(
        !aged(c, now) &&
          startTime(w) > now + 14400000 &&
          w.drivers * 8 - w.protected >= 2,
      )
    );
  }
  async function slots(c, now = Date.now()) {
    if (!(await ready(c.id))) return [];
    return (await board(c.city, now))
      .filter((w) => w.used < quota(c, w, now))
      .map(({ date, slot }) => ({ date, slot }));
  }
  async function reserve(c, job, now = Date.now()) {
    const w = (await board(c.city, now)).find((w) => same(w, job.body));
    if (!w) return false;
    let id = key(c.city, w),
      prefix = "seat|" + id + "|";
    // One SQLite statement serializes competing bookings and plan/inventory changes.
    const result = await sql(
      `INSERT OR IGNORE INTO flags(k,v) SELECT ?,?
     WHERE NOT EXISTS(SELECT 1 FROM flags WHERE k=?)
     AND (SELECT v FROM flags WHERE k=?) IS ?
     AND (SELECT count(*) FROM flags WHERE k GLOB ?) < ?
     AND EXISTS(SELECT 1 FROM cases WHERE id=? AND rev=?)`,
      prefix + c.id,
      job.key,
      hold(c.id),
      "plan|" + id,
      w.prior,
      prefix + "*",
      quota(c, w, now),
      c.id,
      c.rev,
    ).run();
    return !!result.meta.changes;
  }
  async function release(c, booking) {
    if (booking)
      await sql(
        "DELETE FROM flags WHERE k=? AND v=?",
        "seat|" + key(c.city, booking.body) + "|" + c.id,
        booking.key,
      ).run();
  }
  return { board, change, ready, stock, slots, reserve, release };
}
