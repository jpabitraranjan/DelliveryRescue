import { test } from "node:test";
import assert from "node:assert/strict";
import { checkPublic } from "../scripts/check-public.mjs";
import { database } from "../core/sqlite.mjs";
import { service } from "../core/service.mjs";

test("public probe verifies the gated evaluation route and private admin without credentials or case creation",async()=>{
  const env={DB:database(),DATA_SECRET:crypto.randomUUID(),ENABLE_EVAL:"1"};
  const send=async(url,init)=>{
    assert.equal(init.credentials,"omit");
    assert.equal(init.redirect,"manual");
    assert(!init.headers.Authorization);
    return service(new Request(url,init),env);
  };
  const origin="https://test.invalid/";
  assert.equal((await checkPublic(origin,send)).length,3);
  assert.equal((await env.DB.prepare("SELECT count(*) AS n FROM cases").bind().first()).n,0);
  env.ENABLE_EVAL="0";
  await assert.rejects(checkPublic(origin,send),/404/);
  env.SITE_OWNER_VERIFIED=true;
  await assert.rejects(checkPublic(origin,send),/unexpected response/);
});
test("the public probe rejects cookie walls, sign-in redirects and non-JSON success pages",async()=>{
  for (const status of [200,302,401]) {
    await assert.rejects(checkPublic("https://test.invalid",async()=>new Response("sign in",{status})),/Expected JSON/);
  }
});
