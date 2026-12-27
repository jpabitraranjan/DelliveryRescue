const encoder = new TextEncoder();
export const hex = (b) =>
  Array.from(new Uint8Array(b), (n) => n.toString(16).padStart(2, "0")).join(
    "",
  );
export const digest = async (s) =>
  hex(await crypto.subtle.digest("SHA-256", encoder.encode(s)));
const random = () => hex(crypto.getRandomValues(new Uint8Array(24)));
export const response = (data, status = 200) =>
  Response.json(data, {
    status,
    headers: {
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
export const fail = (status, error) => response({ error }, status);
export const deny = () => fail(403, "Access denied");
export const cleanGrant = ({
  role,
  label,
  id,
  expires,
  source,
  languages,
  profile,
}) => ({
  role,
  label,
  id,
  expires,
  source,
  languages,
  profile,
});
export function access(req, env, sql, flag, set) {
  const bearer = req.headers
    .get("Authorization")
    ?.match(/^Bearer ([a-f0-9]{48})$/)?.[1];
  const owner = !!env.SITE_OWNER_VERIFIED;
  async function grant(token) {
    if (!/^[a-f0-9]{48}$/.test(token)) return;
    let g = JSON.parse(
      (await flag("grant:" + (await digest(token)))) || "null",
    );
    if (g?.expires > Date.now()) return g;
  }
  async function current() {
    if (!bearer) return;
    const sk = "session:" + (await digest(bearer));
    let session = JSON.parse((await flag(sk)) || "null");
    if (session?.expires > Date.now()) {
      let g = JSON.parse((await flag("grant:" + session.hash)) || "null");
      if (g?.expires > Date.now() && (!g.owner || owner)) return { ...g, sk };
    }
  }
  async function issue(
    role,
    label,
    source,
    orders = [],
    owner = false,
    languages,
    profile,
  ) {
    const token = random(),
      id = crypto.randomUUID(),
      expires = Date.now() + (role === "admin" ? 8 * 3600 : 30 * 86400) * 1000;
    let g = {
      id,
      role,
      source,
      orders,
      label,
      expires,
      owner,
      languages,
      profile,
    };
    const hash = await digest(token);
    await set("grant:" + hash, JSON.stringify(g));
    return { token, ...cleanGrant(g) };
  }
  async function login(body) {
    const limiter =
      "auth:" +
      (await digest(
        env.DATA_SECRET +
          "|" +
          (env.CLIENT_ADDRESS || "private") +
          "|" +
          Math.floor(Date.now() / 60000),
      ));
    let row = await sql(
      "INSERT INTO limits(k,at) VALUES(?,1) ON CONFLICT(k) DO UPDATE SET at=at+1 RETURNING at",
      limiter,
    ).first();
    if (row.at > 25)
      return fail(429, "Too many attempts. Try again in one minute.");
    let code = typeof body.code === "string" ? body.code.trim() : "";
    if (
      body.kind === "admin" &&
      ((owner && !code) ||
        (env.ADMIN_TOKEN &&
          code.length >= 20 &&
          (await digest(code)) === (await digest(env.ADMIN_TOKEN))))
    ) {
      code = (await issue("admin", "Administrator", "all", [], !code)).token;
    }
    let g = await grant(code);
    if (
      !g ||
      (g.owner && !owner) ||
      g.role !== body.kind ||
      (g.role === "order" &&
        g.orders[0]?.awb !==
          String(body.awb || "")
            .trim()
            .toUpperCase())
    )
      return fail(401, "Invalid credentials or order ID");
    let token = random();
    await set(
      "session:" + (await digest(token)),
      JSON.stringify({
        hash: await digest(code),
        expires: Date.now() + 8 * 3600000,
      }),
    );
    return response({ ...cleanGrant(g), token });
  }
  return { current, issue, login, owner };
}
