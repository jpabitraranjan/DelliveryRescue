// Server-only projection. Keep pilot fixtures out of the browser bundle.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
const data = readFileSync(new URL("../fixtures/pilot.json.gz", import.meta.url));
export const { events, samples } = JSON.parse(gunzipSync(data).toString("utf8"));
