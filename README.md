# Rescue Desk v2

The application separates order access, customer accounts, support work and administration. All roles are checked by the API on every request. The hosted edition uses React, Vinext and D1. The standalone edition includes the compiled browser bundle, Node.js server and SQLite adapter. Both share the same application service and agent.

## Start and sign in

In the standalone folder use Node.js 24 or later and run `npm start`. Visit http://127.0.0.1:3000. The local server creates a private .admin-code file on first launch if ADMIN_TOKEN is unset. Run `cat .admin-code` in your private terminal. Keep it out of Git. Select Staff sign in, Admin and enter the code. On the private hosted edition the site owner uses their verified platform identity instead. No default support or customer credentials ship in either edition.

Select a dataset in administration. Issue separate private codes for support and customers. Open the app in separate tabs, keeping the admin tab open. Use the same dataset on both sides. Each code is shown once and expires after 30 days. Revoke it to invalidate all sessions on their next request. The token for each session stays in memory for up to eight hours. Reloading requires signing in again.

* A single-order customer enters their order ID and the matching private code. A customer account uses its own access code and can search up to 50 assigned orders. An administrator must independently verify ownership before linking orders. No SMS or email verification is simulated.
* Support can see chat transcripts and operational metrics within the assigned dataset. The first request for a person pauses the bot. Two requests flag a repeat and six customer messages flag a long chat. Only the assigned operator can reply or resume the assistant. Operators cannot act as a customer. A transcript may contain details volunteered in the conversation.
* Administration manages orders, imports and access. The support inbox and customer portal each require their own credentials. Keep administrative credentials and devices separate from those used by customers.

The private deployment still requires site-level access before a visitor can enter an app code. Use the standalone edition on your own protected host to test across independent accounts. These controls have regression tests, not an independent security audit. Use synthetic data for the pilot.

## Pilot and ingestion

Pilot v1.1 includes a server-side projection of 2,000 historical NDR events with phone, customer name and street removed. Customer chat starts when an authorized customer opens an order. The 300 labelled sample conversations are separate offline evaluations. Run them in Administration. Demo cases contain simulated active chats. Only TMS sandbox cases can update the external TMS. Pilot and uploaded records simulate actions and PIN responses. Do not equate a provisional rescue with completed delivery.

Use the admin upload control with extracted JSONL files or JSON arrays. The API accepts `POST /api/admin/datasets` with `Content-Type: application/json` and `Authorization: Bearer <admin session token>`. The body has name, kind (orders or samples) and rows (array of matching v1.1 objects). The UI converts JSONL to rows. Maximum 2,500 rows, 3 MB request and 1.85 MB encrypted value. Malformed and duplicate identifiers fail validation. Identical projected rows reuse the same import. Each imported dataset has its own namespace. Keep private records out of sample fixtures and use synthetic transcripts only.

For standalone API use, POST /api/login with kind admin and code equal to ADMIN_TOKEN. Use the token from the response for authenticated routes. POST /api/admin/grants?mode=pilot with role (order, customer or support), label and awbs. Support needs no order IDs. POST /api/admin/revoke with the grant id. POST /api/logout ends a session. Local configuration comes from .env or server environment variables. Deployment secrets must never be included in the source.

## Integration

Set a persistent DATA_SECRET, independent ADMIN_TOKEN (use at least 32 random bytes each), TMS_KEY and ENABLE_EVAL=1 for judging. Use AUTO_POLL=1 on the standalone server for background synchronization every five minutes. With local defaults keep the generated .local-key together with desk.sqlite. Changing the data secret without migration makes existing encrypted records unreadable. When using Docker mount a persistent writable volume at /data, terminate TLS upstream and keep logs free of tokens and request bodies.

[Sandbox](https://d2fx6o52qv8n2b.cloudfront.net) and [pilot ZIP](https://d2ufls9ug2ki79.cloudfront.net/uploaded/1797841775583-dellivery_pack_v1.1.zip). Use a dedicated tenant and keep its key private. In admin select TMS sandbox and Sync TMS to poll the feed. Private Sites reminder processing needs the support inbox open. The standalone process sweeps deadlines every 30 seconds even without a connected operator.

For automated judging, POST /api/eval/conversations with awb and tms_api_key, then POST /api/eval/conversations/{id}/messages with text. Send JSON without role credentials. The evaluation namespace cannot open console cases. Keep the flag off when outside judging. Evaluation is scoped to tenant and shipment because the sandbox reuses phones. Live opt-out suppression is keyed by tenant and customer phone. Each tenant has a shared SQL rate reservation, bounded retry with backoff and a persistent idempotency key per action. Uncertain writes are reconciled by reading shipment state. To retry a live unverified job after review, an administrator can POST /api/admin/retry?mode=live with id. Never create a second booking to resolve an unknown response.

## Tests and scope

Run `node --test tests/*.test.mjs` and `node tests/eval.mjs /path/to/sample_conversations.jsonl`. The standalone frontend can be rebuilt with `npm install && npm run build`. See docs/discovery.md, docs/testing.md and docs/walkthrough.md. The agent uses a local character n-gram classifier, multilingual parsing and explicit confirmation. No third-party AI provider receives the chat. Ambiguous times are proposed as broad windows. The assumed local windows are 08–12, 12–17 and 17–21 IST. A bare 3 baje is interpreted as afternoon, subject to customer confirmation. Outside-window times need clarification. There is no outbound voice gateway.
# DelliveryRescue
