import { channelSettings } from "./core/voice.mjs";
import { createServer } from "node:http";
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import { database } from "./core/sqlite.mjs";
import { service } from "./core/service.mjs";
import { randomBytes } from "node:crypto";
const host = process.env.HOST || "127.0.0.1";
if (
  host !== "127.0.0.1" &&
  ((process.env.ADMIN_TOKEN || "").length < 20 || !process.env.DATA_SECRET)
)
  throw Error("Set DATA_SECRET and ADMIN_TOKEN before exposing this server");
if (!process.env.DATA_SECRET && !existsSync(".local-key"))
  writeFileSync(".local-key", randomBytes(32).toString("hex"), { mode: 0o600 });
if (!process.env.ADMIN_TOKEN && !existsSync(".admin-code")) {
  writeFileSync(".admin-code", randomBytes(24).toString("hex"), {
    mode: 0o600,
  });
}
if (!process.env.ADMIN_TOKEN)
  console.log(
    "Local admin credential available in .admin-code. Keep this file private.",
  );
const env = {
  ADMIN_TOKEN: process.env.ADMIN_TOKEN || readFileSync(".admin-code", "utf8"),
  ENABLE_EVAL: process.env.ENABLE_EVAL,
  AUTO_POLL: process.env.AUTO_POLL,
  TMS_KEY: process.env.TMS_KEY,
  ...channelSettings(process.env),
  LOCAL_RUNTIME: true,
  LLM_API_KEY: process.env.LLM_API_KEY,
  LLM_ENDPOINT: process.env.LLM_ENDPOINT,
  LLM_MODEL: process.env.LLM_MODEL,
  DB: database(process.env.DB_PATH || "desk.sqlite"),
  DATA_SECRET: process.env.DATA_SECRET || readFileSync(".local-key", "utf8"),
};
const assets = {
  "/": "text/html",
  "/app.js": "text/javascript",
  "/app.css": "text/css",
  "/favicon.svg": "image/svg+xml",
  "/app.js.LEGAL.txt": "text/plain",
};
const port = Number(process.env.PORT || 3000);
createServer(async (req, res) => {
  try {
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'self'; style-src 'self' 'unsafe-inline'",
    );
    res.setHeader("X-Content-Type-Options", "nosniff");
    const url = new URL(req.url, "http://localhost");
    if (!url.pathname.startsWith("/api/")) {
      if (!Object.hasOwn(assets, url.pathname)) {
        res.writeHead(404);
        return res.end();
      }
      const file = url.pathname === "/" ? "/index.html" : url.pathname;
      res.writeHead(200, {
        "Content-Type": assets[url.pathname] + "; charset=utf-8",
        "Referrer-Policy": "no-referrer",
      });
      return res.end(readFileSync("public" + file));
    }
    let post = req.method === "POST",
      body = "",
      size = 0;
    if (!post && req.method !== "GET") {
      res.writeHead(405);
      return res.end();
    }
    if (post) {
      req.setEncoding("utf8");
      for await (const chunk of req) {
        size += chunk.length;
        if (size > (url.pathname === "/api/admin/datasets" ? 3000000 : 16384)) {
          res.writeHead(413);
          return res.end();
        }
        body += chunk;
      }
    }
    let result = await service(
      new Request(url, {
        method: req.method,
        headers: req.headers,
        body: post ? body : undefined,
      }),
      { ...env, CLIENT_ADDRESS: req.socket.remoteAddress },
    );
    res.writeHead(result.status, Object.fromEntries(result.headers));
    res.end(await result.text());
  } catch {
    res.writeHead(500);
    res.end();
  }
}).listen(port, host, () =>
  console.log("Rescue Desk listening on " + host + ":" + port),
);
let active = false;
async function run(path) {
  const r = await service(
    new Request("http://localhost/api/" + path, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: "{}",
    }),
    { ...env, SYSTEM_JOB: true },
  );
  if (!r.ok) throw Error("Job failed");
  return r.json();
}
async function poll() {
  if (active || !env.TMS_KEY || env.AUTO_POLL !== "1") return;
  active = true;
  try {
    while ((await run("sync?mode=live")).next) {}
  } catch {
    console.warn("Sync paused. Will retry on next cycle.");
  } finally {
    active = false;
  }
}
setInterval(async () => {
  try {
    for (let i = 0; i < 100; i++) if ((await run("tick")).checked < 20) break;
  } catch {
    console.warn("Reminder sweep will retry.");
  }
}, 30000);
setInterval(poll, 300000);
poll();
