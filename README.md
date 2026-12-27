# Rescue Desk · Dellivery NDR Rescue

**Recover failed cash-on-delivery shipments with a multilingual delivery assistant.**

Rescue Desk turns non-delivery reports (NDRs) into customer conversations, confirmed recovery actions and an auditable operations queue. Every ₹150–200 return-to-origin (RTO) avoided is a potential saving. Final delivery must be verified before claiming realized savings.

**Stack** · React · Node.js 24 · SQLite · Docker · optional lightweight LLM · browser speech

[Quick start](#quick-start) · [Screenshots](#screenshots) · [Architecture](#architecture) · [AWS deployment](docs/deployment.md) · [Discovery](docs/discovery.md) · [Testing](docs/testing.md)

## Features

| Area | Implementation |
| --- | --- |
| Customer experience | WhatsApp-style chat, English, Hindi, Hinglish and Tamil, available-slot queries, explicit confirmation and editable speech dictation |
| Recovery | Re-attempt scheduling, address and landmark correction, pincode serviceability, prepaid conversion and confirmed RTO |
| Operations | Role-based access, language-routed inbox, takeover, shipment timeline, cancellation and repeated-human-request flags |
| Dispatch | Modeled parcel readiness, protected regular stops and age-prioritized spare capacity |
| TMS reliability | Paginated sync, tenant-scoped rate limiting, backoff, durable idempotency and dropped-write reconciliation |
| Safety | Encrypted case data, prompt masking, STOP suppression, separate role credentials, no refund or discount promises |
| Analytics | Contacted, resolved, provisional rescue rate, median resolution and editable ₹ cost per rescue |
| Evaluation | 300-case pilot replay, exact evaluation API, regression tests and anonymous public-endpoint probe |

## Screenshots

Captured from the application's demo UI using synthetic cases and snapshots of the demo API. These are not live production results.

### Support inbox

Language-specific cases, conversations, takeover controls and a timestamped timeline.

![Support inbox with a repeat human request](docs/screenshots/rescue-support-inbox.jpg)

### Administration and analytics

Recovery outcomes, queue health, unit economics and language coverage.

![Admin analytics overview](docs/screenshots/rescue-admin-overview.jpg)

### Customer access and voice chat

Separate customer sign-in with an order ID and private access code, optional account access, and multilingual chat with browser speech controls.

| Customer portal | Voice-enabled chat |
| --- | --- |
| ![Customer order sign-in](docs/screenshots/rescue-portal.jpg) | ![Customer chat with voice controls](docs/screenshots/rescue-customer-voice.jpg) |

### Dispatch capacity

Protect existing deliveries while reserving spare stops for eligible rescue orders.

![Dispatch shift and protected capacity board](docs/screenshots/rescue-dispatch.jpg)

## Architecture

```mermaid
flowchart TD
    TMS["TMS sandbox"] -->|"Paginated NDR polling"| IN["Ingestion + deduplication"]
    IN --> AG["Conversation orchestrator"]
    C["Customer chat + browser speech"] <-->|"Authorized message turns"| AG
    AG <-->|"Guarded state updates"| DB[("Encrypted case data / SQLite")]
    AG -->|"Masked intent only"| LLM["Optional lightweight LLM"]
    LLM -->|"Validated JSON suggestion"| AG
    AG --> VAL["Confirmation + PIN + slot checks"]
    VAL --> WB["Durable idempotent write-back"]
    WB -->|"Retry / reconcile"| TMS
    WB --> DB
    DB --> OPS["Support inbox + admin analytics"]
    OPS -->|"Language-matched takeover"| AG
```

The optional LLM only classifies intent and suggests structured fields. The deterministic agent owns confirmation, dispatch validation, brand rules and TMS actions. Speech is handled by the browser, with local recognition and voices preferred and text fallback available. There is no paid telephony integration or real phone dialing.

### Conversation lifecycle

```mermaid
stateDiagram-v2
    [*] --> Open: NDR acquired
    Open --> Collect: Customer reply
    Open --> Reminder: 30 min without reply
    Reminder --> VoiceInvite: 60 min
    VoiceInvite --> Handoff: 90 min
    Reminder --> Collect: Customer reply
    VoiceInvite --> Collect: Customer reply
    Collect --> Confirm: Valid proposal
    Confirm --> Collect: Change or refusal
    Confirm --> Validate: Explicit yes
    Validate --> Collect: Invalid or unavailable
    Validate --> Write: Persist action
    Write --> Resolved: TMS acknowledged / reconciled
    Write --> Handoff: Uncertain result
    Collect --> Handoff: Human request
    Handoff --> Collect: Resume assistant
    Open --> OptedOut: STOP
    Collect --> OptedOut: STOP
    Confirm --> OptedOut: STOP
    Reminder --> OptedOut: STOP
    VoiceInvite --> OptedOut: STOP
    Handoff --> OptedOut: STOP
    Resolved --> [*]
    OptedOut --> [*]
```

The voice invitation is visible in the customer web chat, not a PSTN call. The separate evaluation namespace bypasses modeled operational capacity but retains confirmation, sandbox validation and idempotency.

### Standalone deployment

```mermaid
flowchart TD
    B["Browser / judge"] -->|"HTTPS 443"| C["Caddy TLS proxy"]
    subgraph AWS["One AWS EC2 instance"]
        C -->|"Loopback 3000"| N["Rescue Desk Docker container"]
        N --> V[("Persistent Docker volume / SQLite")]
        N --> P["Poller + reminder scheduler"]
    end
    N <-->|"HTTPS"| T["TMS sandbox"]
    N -.->|"Optional masked request"| L["Model provider"]
```

The standalone edition runs continuously on one instance and stores its database in a persistent volume. The private hosted edition uses React, Vinext and D1. The standalone edition is recommended for public judging.

## Quick start

From a fresh Git checkout with Node.js 24 installed:

```sh
npm ci
npm run build
npm test
npm run eval
npm start
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). The server generates a private administrator code on first run if you do not provide one. Use **Staff sign in → Admin** to enter it, then open Demo people. For public judging and a 15-day AWS pilot, follow the [deployment guide](docs/deployment.md).

## Check a downloaded release

Extract the ZIP into an empty directory. Keep the dotfiles. Run these checks from the RescueDesk folder on Node 24.

```sh
npm run verify
npm test
npm run eval
```

The integrity check covers all release files including the 13 settings in .env.example, the ignore files and the prebuilt frontend. On macOS, `shasum -a 256 -c SHA256SUMS` checks the same manifest. If a file is stale, extract a clean copy. To copy an extracted tree into a repository after reviewing local edits, use `cp -a /path/to/RescueDesk/. /path/to/repo/`. A wildcard can skip dotfiles. Keep your private .env separate and never commit it.

For a fresh Git clone, run `npm ci && npm run build` to regenerate the ignored browser bundles. The checksums are for the untouched release ZIP. Use `npm test && npm run eval` for edited source.

## Start and sign in

In the standalone folder use Node.js 24 or later and run `npm start`. Visit http://127.0.0.1:3000. The local server creates a private .admin-code file on first launch if ADMIN_TOKEN is unset. Run `cat .admin-code` in your private terminal. Keep it out of Git. Select Staff sign in, Admin and enter the code. On the private hosted edition the site owner uses their verified platform identity instead. No default support or customer credentials ship in either edition.

Select a dataset in administration. Issue separate private codes for support and customers. Open the app in separate tabs, keeping the admin tab open. Use the same dataset on both sides. Each code is shown once and expires after 30 days. Revoke it to invalidate all sessions on their next request. The token for each session stays in memory for up to eight hours. Reloading requires signing in again.

* A single-order customer enters their order ID and the matching private code. A customer account uses its own access code and can search up to 50 assigned orders. An administrator must independently verify ownership before linking orders. No SMS or email verification is simulated.
* Support can see chat transcripts and operational metrics within the assigned dataset. The first request for a person pauses the bot. Two requests flag a repeat and six customer messages flag a long chat. Only the assigned operator can reply or resume the assistant. Operators cannot act as a customer. A transcript may contain details volunteered in the conversation.
* Administration manages orders, imports and access. The support inbox and customer portal each require their own credentials. Keep administrative credentials and devices separate from those used by customers.

The private deployment still requires site-level access before a visitor can enter an app code. Use the standalone edition on your own protected host to test across independent accounts. These controls have regression tests, not an independent security audit. Use synthetic data for the pilot.

## Demo and dispatch

On the hosted site select Open demo profiles as the verified owner. Alternatively open Admin → Demo people in two tabs and choose Anaya in one and Maya in the other. The customer can open Wakefit and ask “when can you come?” Try “what about tomorrow?”, “second one” and “yes”. Rohan and Anil cover Hinglish. Kavya and Divya cover Tamil. Nitin has a Hindi cancellation request for Anil. Launching a profile signs that tab out of administration. Demo grants expire in 30 days or on revocation. Use Data & access to issue fresh credentials. Demo activity is persistent.

Support sees a shared queue for its languages within the assigned dataset. New cancellation requests move to the top of the inbox with an alert on the next foreground refresh (every five seconds). There are no external alerts. A claim is exclusive. A language change reroutes a conversation if the current operator cannot speak that language. For a clear request on an open chat, the bot asks for separate confirmation before a return. A refusal or change of mind clears the pending action. Takeover interrupts automation. Cancellations after resolution and unclear requests require staff review. This is the sandbox’s delivery cancellation action. The merchant order and refund systems are outside its scope. A refusal without a cancellation request can still follow the confirmed refusal flow. Manual scheduling requires takeover, a fresh window and operator attestation of customer consent. A new message invalidates the operator’s pending command.

Admin → Overview refreshes every 20 seconds. Choose a dataset to see its metrics. Staff coverage counts valid grants, independent of online presence. Median resolution and rescue rate use started conversations. Waiting without coverage means no active grant supports the language.

Admin → Dispatch controls parcel readiness and city shifts. These are modeled inputs because the sandbox lacks warehouse and driver roster APIs. One driver defaults to eight stops per window and five are protected for normal orders. The editable protected total is per shift, across all its drivers. An extra stop within the rescue pool is reserved for failures at least 24 hours old when there are two or more spare stops before reservations. It opens to everyone four hours before the shift. A booking must be more than 30 minutes before the shift starts. Each window is independent. No borrowing or rolling over regular capacity. Confirmations recheck readiness and reserve conditionally against the plan, existing reservations and conversation revision. A shift cannot be reduced below booked plus protected stops. Uncertain writes retain capacity for review. A crash between the reservation and durable job save can leave a conservative hold until the shift passes.

Live sandbox chats additionally recheck the open NDR and available PIN with the TMS. Evaluation uses the NDR fetched at conversation creation and the IST calendar. It never reads or reserves operational dispatch seats. The checker cannot predict traffic, third-party bookings or route delays. Provision protected stops from a real dispatch forecast before a rollout. Local demo and pilot orders default to ready until placed on hold.

## Pilot and ingestion

Pilot v1.1 includes a server-side projection of 2,000 historical NDR events with phone, customer name and street removed. Customer chat starts when an authorized customer opens an order. The 300 labelled sample conversations are separate offline evaluations. Run them in Administration. Demo cases contain simulated active chats. Only TMS sandbox cases can update the external TMS. Pilot and uploaded records simulate actions and PIN responses. Do not equate a provisional rescue with completed delivery.

Use the admin upload control with extracted JSONL files or JSON arrays. The API accepts `POST /api/admin/datasets` with `Content-Type: application/json` and `Authorization: Bearer <admin session token>`. The body has name, kind (orders or samples) and rows (array of matching v1.1 objects). The UI converts JSONL to rows. Maximum 2,500 rows, 3 MB request and 1.85 MB encrypted value. Malformed and duplicate identifiers fail validation. Identical projected rows reuse the same import. Each imported dataset has its own namespace. Keep private records out of sample fixtures and use synthetic transcripts only.

For standalone API use, POST /api/login with kind admin and code equal to ADMIN_TOKEN. Use the token from the response for authenticated routes. POST /api/admin/grants?mode=pilot with role (order, customer or support), label and awbs. Support requires a nonempty languages array containing any of en, hi, hinglish and ta. Re-enable existing support access under Data & access → Active access → Languages. POST /api/admin/revoke with the grant id. POST /api/logout ends a session. Local configuration comes from .env or server environment variables. Deployment secrets must never be included in the source.

## Integration

Set a persistent DATA_SECRET, independent ADMIN_TOKEN (use at least 32 random bytes each), TMS_KEY and ENABLE_EVAL=1 for judging. Use AUTO_POLL=1 on the standalone server for background synchronization every five minutes. With local defaults keep the generated .local-key together with desk.sqlite. Changing the data secret without migration makes existing encrypted records unreadable. When using Docker mount a persistent writable volume at /data, terminate TLS upstream and keep logs free of tokens and request bodies.

[Sandbox](https://d2fx6o52qv8n2b.cloudfront.net) and [pilot ZIP](https://d2ufls9ug2ki79.cloudfront.net/uploaded/1797841775583-dellivery_pack_v1.1.zip). Use a dedicated tenant and keep its key private. In admin select TMS sandbox and Sync TMS to poll the feed. The server reads up to three pages per request and atomically saves each page with its tenant cursor. The UI and standalone poller follow the returned next page until the feed ends. Keep the support inbox or the TMS sandbox AI & voice tab open for live reminders on the private site. The standalone process sweeps deadlines every 30 seconds even without a connected operator.

For automated judging, POST /api/eval/conversations with awb and tms_api_key, then POST /api/eval/conversations/{id}/messages with text. Send JSON without role credentials. The evaluation namespace cannot open console cases. Keep the flag off when outside judging. Evaluation is scoped to tenant and shipment because the sandbox reuses phones. Live opt-out suppression is keyed by tenant and customer phone. Each tenant has a shared SQL rate reservation, bounded retry with backoff and a persistent idempotency key per action. Uncertain writes are reconciled by reading shipment state. To retry a live unverified job after review, an administrator can POST /api/admin/retry?mode=live with id. Never create a second booking to resolve an unknown response.

## Judge access check

For judging only, set `ENABLE_EVAL=1` on the server. Run `npm run check:public -- https://your-host` from an independent machine after deployment. It uses no cookies, API keys or login credentials. The check requires JSON from GET /api/entry with HTTP 200 and owner false, HTTP 400 for an empty evaluation request, and HTTP 401 for the anonymous admin route. The empty request never contacts the TMS. A successful check covers routing and authentication. Use a fresh sandbox tenant to test real write-backs separately. Use HTTPS with no platform login in front of the judging routes. Keep customer, support and admin role checks enabled.

## Brand settings

As an administrator, choose a dataset and open Brands. Save the tone, permitted actions and supported languages for each brand. The service checks permissions again before applying a pending action. A conversation that needs an unsupported language or action goes to support. STOP always works. The separate evaluation tenant uses default policies.

## Optional classifier

Customers can use the microphone in chat and review each transcript before sending. Enable **Read new replies aloud** to hear responses on devices with a matching local voice. Admin → AI & voice previews the in-app reminder. The app cannot call a mobile number. No telephony account, API key or external model is required. See [the voice guide](docs/voice-and-model.md) for privacy settings, device support and optional models.

Local parsing runs first. For a custom provider, configure three server variables. Set `LLM_API_KEY`, `LLM_MODEL` and `LLM_ENDPOINT` (the full HTTPS Chat Completions URL). The provider must support JSON mode and return JSON text in `choices[0].message.content`. Provider charges may apply. Leave the variables unset for the offline demo.

The classifier sees a language code and only known words from the latest message. It masks unknown words, numbers, links and emails, and receives no shipment record or chat history. Masking can remove useful context. The model may suggest a supported intent, a relative day and a delivery window. It cannot send customer replies, authorize a write or replace confirmation. Invalid responses and network failures fall back to local handling. The timeout is three seconds for custom providers, 5.5 seconds for Groq and ten seconds for Ollama. Each conversation gets at most three attempts.

## Cost model

Overview and Analytics share the same estimator as the CLI. Default assumptions are ₹0.15 per opening or reminder template, ₹0.10 infrastructure per contacted shipment and four staff minutes at ₹3 per minute per queued or handled case. Follow-up replies are priced at zero within the assumed service window. Local inference has zero incremental provider fees. A per-turn model allowance can be entered in the dashboard. These inputs are illustrative, editable locally and do not represent a quoted vendor rate. Replace them with measured costs in a rollout.

Pilot replay estimates ₹330.15 for 183 confirmed recovery actions, or ₹1.80 per provisional rescue. Costs include unsuccessful cases. The denominator counts re-attempts, address corrections and prepaid switches. Verify final delivery separately before reporting realized savings.

## Tests and scope

Run `node --test tests/*.test.mjs` and `node tests/eval.mjs`. The standalone frontend can be rebuilt with `npm install && npm run build`. See docs/discovery.md, docs/testing.md and docs/walkthrough.md. The agent uses a local character n-gram classifier, multilingual parsing and explicit confirmation. By default all inference stays local. Ambiguous times are proposed as broad windows. The assumed local windows are 08–12, 12–17 and 17–21 IST. A bare 3 baje is interpreted as afternoon, subject to customer confirmation. Outside-window times need clarification. The browser voice feature has no per-minute carrier charge. Hosting and any external model usage have separate costs.

## Release archive and Git checkout

The release ZIP contains built browser files and starts offline on Node 24. Generated bundles are ignored by Git. For a fresh Git clone, run `npm ci && npm run build` before `npm start`. The Docker build runs the build and regression suite in its first stage. The server-only fixture in fixtures/pilot.json.gz retains the projected records and sample labels as JSON. No package install is required to run the evaluation or backend tests.
