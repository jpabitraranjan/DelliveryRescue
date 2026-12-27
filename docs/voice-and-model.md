# Browser voice and optional models

## No paid services required

The default app uses its delivery rules and local intent classifier. Browser speech works independently of model settings. Keep `LLM_PROVIDER=off` for a pilot with no external model charges. No telephone gateway, phone number or voice API key is needed. Any hosting costs remain separate.

## Customer flow

1. Open the authorized delivery chat over HTTPS or localhost. Choose English, Hinglish, Hindi or Tamil. English uses en-IN, Hindi and Hinglish use hi-IN and Tamil uses ta-IN. Mixed-language accuracy varies by device.
2. Tap the microphone and choose **Speak**. Recognition stops after one final result or 20 seconds. Review and edit the draft, then tap Send. A spoken “yes” also needs Send. The normal server confirmation, TMS checks and STOP rules apply to the submitted text.
3. **Read reply** narrates the latest response. **Read new replies aloud** is optional. Private chat text is read only through a matching voice that the browser marks as local. When no matching voice is available the app keeps the text visible.
4. Close the panel to stop playback and listening. Typing remains available if the device lacks speech features.

The app requests on-device speech recognition first. This depends on browser support and installed language packs. If that fails, the customer can type or explicitly allow browser-managed recognition and try again. With that permission the browser may send audio to its speech provider. The app never posts raw audio to Rescue Desk, stores recordings or opens the microphone when a reminder arrives. Use synthetic demo data and avoid speaking personal or payment details into an online recognizer. See [Web Speech API behavior](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API/Using_the_Web_Speech_API).

## Reminder schedule

After 30 minutes of silence, send one reminder in chat. After a further 30 minutes, offer a two-minute in-app voice reminder. After another 30 minutes of silence, queue the case for support. The fixed greeting contains no order data. It can be read by the browser’s default speech service. The admin preview is under AI & voice. Answering or declining the greeting never reschedules or returns an order.

The standalone Node server checks deadlines every 30 seconds. On the private hosted edition a customer opening the chat or the active support inbox can advance deadlines. Background browser timers may be throttled. Use the standalone process for unattended testing. The prompt requires an open chat and cannot reach a closed browser or ring a mobile number. Evaluation requests do not trigger voice prompts.

## Free local model on a Mac

1. Install [Ollama](https://ollama.com/download) and run it on the same computer as the standalone Node process. Download [Qwen3 1.7B](https://ollama.com/library/qwen3:1.7b) once with `ollama pull qwen3:1.7b`. The model download is about 1.4 GB.
2. In the extracted RescueDesk directory, copy .env.example to .env if you do not have one. Set `LLM_PROVIDER=ollama`. Run `npm start` with Node 24. Keep both programs running. Use Node directly on the Mac, since loopback inside Docker points inside the container.
3. Open Admin → AI & voice and check the selected model. Try “Send it after breakfast” in a new unreachable-customer conversation. Check the timeline for a masked intent classification. A model choice on the dashboard indicates configuration only. A timeline event indicates that the classifier returned a usable suggestion.

The Ollama adapter uses the [local chat API](https://docs.ollama.com/api/chat) with thinking off, a JSON schema and a ten-second deadline. The hosted server cannot reach a laptop's loopback port. Never expose Ollama publicly.

## Hosted model

On the server, set `LLM_PROVIDER=groq` and `GROQ_API_KEY` from [Groq Console](https://console.groq.com/keys). Use a free-plan project without paid upgrades for a zero-spend pilot. The preset uses GPT-OSS 20B with [strict structured output](https://console.groq.com/docs/structured-outputs). The shared database reserves up to eight requests per UTC minute and 90 per UTC day, below the [published free request limits](https://console.groq.com/docs/rate-limits) checked on 27 December 2026. Token limits and account quotas still apply. Timeouts, invalid outputs and quota errors return to the deterministic flow. No paid fallback runs. Configure one provider at a time. Set `LLM_PROVIDER=off` to disable all model calls.

Only unrecognized turns are eligible. Each conversation gets up to three attempts. The provider receives a vocabulary-filtered version of the current message and a language code. This can discard useful words. Model suggestions cannot confirm a booking, change an address, speak to the customer or write directly to the TMS.
