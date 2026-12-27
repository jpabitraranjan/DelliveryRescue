# A 15-day pilot

## Run the free demo

Use Admin → AI & voice. Select English, Hindi, Hinglish or Tamil and choose **Try incoming call**. Answer to play the script or decline. The preview stays on the page. Speech depends on the voices installed in the browser and operating system. Devices without a matching voice display the script. No shipment details go into speech synthesis. The browser may use an online speech service for this generic script.

For customer chats, the first unanswered message triggers one chat reminder after 30 minutes. After another 30 minutes, the server offers an in-app call for two minutes or attempts one approved phone call. The in-app prompt requires an open chat and a tap to hear audio. After another 30 minutes of silence, support takes over the queue. Answering the reminder alone never counts as a rescue. The reminder directs customers back to chat for verified scheduling and STOP. A reminder uses a fixed script and does not capture a spoken response.

The standalone Node process sweeps every 30 seconds, including when the browser is closed. On the private hosted version leave the relevant support inbox or Admin → TMS sandbox → AI & voice open and active for live reminders. Background browser timers can be throttled. Use an always-running standalone process for unattended testing. A delayed sweep can shift these intervals. No scheduled phone calls run for historical data, demo orders, uploads or evaluation traffic.

## Free local model on a Mac

1. Install [Ollama](https://ollama.com/download) and run it on the same computer as the standalone Node process. Download [Qwen3 1.7B](https://ollama.com/library/qwen3:1.7b) once with `ollama pull qwen3:1.7b`. The model download is about 1.4 GB.
2. In the extracted RescueDesk directory, copy .env.example to .env if you do not have one. Set `LLM_PROVIDER=ollama`. Run `npm start` with Node 24. Keep both programs running. Use Node directly on the Mac, since loopback inside Docker points inside the container.
3. Open Admin → AI & voice and check the selected model. Try “Send it after breakfast” in a new unreachable-customer conversation. Check the timeline for a masked intent classification. A model choice on the dashboard indicates configuration only. A timeline event indicates that the classifier returned a usable suggestion.

The Ollama adapter uses the [local chat API](https://docs.ollama.com/api/chat) with thinking off, a JSON schema and a ten-second deadline. The hosted server cannot reach a laptop's loopback port. Never expose Ollama publicly.

## Hosted model

On the server, set `LLM_PROVIDER=groq` and `GROQ_API_KEY` from [Groq Console](https://console.groq.com/keys). Use a free-plan project without paid upgrades for a zero-spend pilot. The preset uses GPT-OSS 20B with [strict structured output](https://console.groq.com/docs/structured-outputs). The shared database reserves up to eight requests per UTC minute and 90 per UTC day, below the [published free request limits](https://console.groq.com/docs/rate-limits) checked on 27 December 2026. Token limits and account quotas still apply. Timeouts, invalid outputs and quota errors return to the deterministic flow. No paid fallback runs. Configure one provider at a time. Set `LLM_PROVIDER=off` to disable all model calls.

Only unrecognized turns are eligible. Each conversation gets up to three attempts. The provider receives a vocabulary-filtered version of the current message and a language code. This can discard useful words. Model suggestions cannot confirm a booking, change an address, speak to the customer or write directly to the TMS.

## Calling one verified Indian phone

Exotel [advertises a seven-day trial with 500 credits](https://exotel.com/pricing/business-phone-system/). Check [account verification](https://support.exotel.com/support/solutions/articles/3000019921) and trial restrictions before testing. A full 15 days of carrier calls may require a paid plan. The app does not purchase numbers or upgrade accounts. For a free demo leave telephone calling disabled or activate only during a valid trial. Keep the configured pilot device under your control. The software trusts your attestation of consent and cannot verify it with a carrier.

1. Create a [call flow](https://developer.exotel.com/docs/voice-v1/api-reference/connect-to-flow) per language in Exotel App Bazaar. Use the same generic script shown in the admin preview in a greeting applet, followed by hangup. Disable recording. No public webhook is needed. Copy each app ID and the assigned ExoPhone from the dashboard.
2. Enter the server settings from .env.example. Use `EXOTEL_REGION=in` for Mumbai or `sg` for Singapore as indicated by [your account](https://developer.exotel.com/docs/getting-started/quickstart-first-call). Set `VOICE_CONSENTED_TO` to the single verified, explicitly opted-in test device in +91 format. Set at least one numeric flow ID. Leave unconfigured languages blank. Set `VOICE_START_UTC` once using the output of `date -u +%Y-%m-%dT%H:%M:%SZ`. Keep that exact date across restarts.
3. Set `VOICE_ENABLED=1` and restart. In Admin → TMS sandbox → AI & voice select a configured language. **Place test call** requires a separate confirmation and consumes the same daily allowance as an automatic call. Never put keys or phone numbers into chat, source code or client variables.
4. For automatic calls, set TMS_KEY and sync a new open NDR whose phone matches the approved mobile. The server stores a keyed-by-secret contact digest for new live records. Synthetic numbers will not match. It rechecks the open NDR, account, contact, reply state and suppression before placing a call. Use the explicit test for a sandbox without a matching record. Inspect the shipment timeline for submission and, if still unanswered at handoff, [terminal status](https://developer.exotel.com/docs/voice-v1/api-reference/call-details).
5. Set `VOICE_ENABLED=0` to disable phone calls immediately on restart. New calls stop automatically 15 × 24 hours after the configured UTC start. This timer governs phone dispatch only. It does not cancel subscriptions, stop hosting or disable other services.

Safety limits are one attempted call across the installation per IST calendar day, 09:00 to before 19:00 IST, 20 seconds ringing and a 45-second maximum call. Use one persistent database. Dropped responses consume the reservation. Verify uncertain calls in Exotel and never automatically retry. An existing call cannot be recalled by a subsequent STOP. STOP in chat suppresses future outreach. The pilot has no voice recognition or automated phone-based booking. The cost estimator excludes carrier usage and rental charges.
