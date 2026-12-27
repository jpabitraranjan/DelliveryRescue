import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
const base = new URL("../", import.meta.url);
const lines = readFileSync(new URL("SHA256SUMS", base), "utf8").trimEnd().split(/\r?\n/);
const seen = new Set();
for (const line of lines) {
  const [hash,file] = line.split("  ");
  if (!/^[a-f0-9]{64}$/.test(hash) || !/^[\w./-]+$/.test(file) ||
      file.startsWith("/") || file.includes("..") || seen.has(file))
    throw Error("Invalid checksum manifest entry.");
  seen.add(file);
  try {
    const bytes = readFileSync(new URL(file, base));
    if (createHash("sha256").update(bytes).digest("hex") !== hash) throw Error();
    console.log(file + " OK");
  } catch {
    console.error(file + " changed or missing. Extract the full ZIP into a new directory, including hidden files.");
    process.exitCode = 1;
  }
}
for (const name of [".env.example",".gitignore",".dockerignore","server.mjs","fixtures/pilot.json.gz"])
  if (!seen.has(name)) throw Error("The release manifest is missing " + name);

