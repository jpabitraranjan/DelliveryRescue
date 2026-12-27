// Credential-free readiness probe. Never supplies a key, touches a real AWB or follows sign-in redirects.
import { pathToFileURL } from "node:url";

export async function checkPublic(origin, request = fetch) {
  const url = new URL(origin);
  if (url.username || url.password || url.search || url.hash || url.pathname !== "/" ||
      (url.protocol !== "https:" && !(url.protocol === "http:" &&
        ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)))) {
    throw Error("Use the HTTPS root URL of the app, or localhost for a local check.");
  }
  const cases = [
    ["/api/entry", "GET", 200, data => data.owner === false],
    ["/api/eval/conversations", "POST", 400, data => data.error === "Missing key or AWB"],
    ["/api/admin/overview", "GET", 401, data => data.error === "Sign in required"],
  ];
  const verified = [];
  for (const [path,method,expected,valid] of cases) {
    const result = await request(new URL(path,url), {
      method, redirect:"manual", credentials:"omit", signal:AbortSignal.timeout(12000),
      headers: method === "POST" ? {"Content-Type":"application/json"} : {},
      body: method === "POST" ? "{}" : undefined,
    });
    if (result.status !== expected || !result.headers.get("content-type")?.includes("application/json"))
      throw Error(path + " returned HTTP " + result.status + ". Expected JSON with HTTP " + expected + ".");
    if (!valid(await result.json())) throw Error(path + " returned an unexpected response.");
    verified.push(path + " · HTTP " + expected + " OK");
  }
  return verified;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (!process.argv[2]) throw Error("Run npm run check:public -- https://your-host");
    console.log((await checkPublic(process.argv[2])).join("\n"));
  } catch (err) {
    console.error("Readiness check failed. " + err.message);
    process.exitCode = 1;
  }
}
