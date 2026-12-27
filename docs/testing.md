# Verification

The 300 supplied conversations were used during development, including to improve the handling of mixed-language opt-outs and off-topic questions mentioning today. These are regression results. No hidden accuracy estimate is implied.

Run the test suite and the replay command in the README. Replay fixes the clock to Monday, 21 December 2026 IST so offsets of one and two days are valid. It feeds raw customer turns to the same agent with an in-memory writer and simulated pincode service. It compares the resulting action, write count, address fields, rejection of invalid PINs, slot and date. It checks the number of reminders and the escalation. It does not score fluency, test every paraphrase or measure successful deliveries.

| Category | Matches / examples |
| --- | --- |
| Schedule | 97 / 97 |
| Address | 55 / 55 |
| Prepaid | 31 / 31 |
| Return | 26 / 26 |
| No reply | 21 / 21 |
| Close politely | 20 / 20 |
| Redirect | 18 / 18 |
| Decline unauthorised offer | 17 / 17 |
| Opt out | 15 / 15 |

All 300 original outcomes match. The suite independently checks the 15 explicit cancellations for a support alert, zero writes before confirmation and one RTO write after confirmation. The CLI exits with an error on any mismatch. Five shipments under the same evaluation key can use the same city and window without touching dispatch seats. Separate tests protect the operational dispatch cap.

The HTTP service tests use SQLite and controlled transport errors. For live smoke tests, create fresh sandbox NDRs, pass the returned AWB and tenant key to the evaluation API, send the request and a separate confirmation, then GET the shipment to check the event timeline. Test STOP last because sandbox records can reuse a phone. Never commit datasets or keys.

## Access and multilingual regression checks

The role tests exercise missing credentials, forged role declarations, invalid order codes, cross-order reads, staff impersonation, concurrent ownership rules, grant revocation, logout, tenant selection, private sample replays, import validation and duplicate records. Scheduling covers corrections after rejection, native numerals, calendar dates, time windows and Sunday variants across English, Hinglish, Hindi and Tamil. These cases were used in development. They do not establish accuracy on unseen speech, absence of vulnerabilities or a production SLA.

## Additional regression checks

Run `node --test tests/review.test.mjs` for address and landmark collection, conflicting dates, payment declines with a new date, Tamil and Hinglish corrections, financial requests, normalized write reconciliation, and brand permissions. The model tests use a simulated endpoint. They check masking, validation, failure handling and confirmation without paid requests. Pilot replay measures outcomes on the supplied examples only. It does not measure generalization to hidden cases or real delivery success.

## Model and call tests

Run `node --test tests/channels.test.mjs`. The suite uses in-memory SQLite, a controlled clock, simulated Exotel, TMS, Groq and Ollama responses, and the actual service routes. It checks opt-out, concurrency, response loss, the 15-day window, the daily limit, permissions, contact mismatch, in-app answer and handoff. It does not verify live carrier delivery, installed speech voices or real-model accuracy.

The release checks also cover apostrophes in masked prompts, unavailable delivery windows, mixed payment and address messages, landmarks after a PIN, and slot comparison after a lost receipt. The channel suite reads the tracked .env.example, checks safe defaults, and distinguishes pre-dispatch blocks from requests that reached the network.
