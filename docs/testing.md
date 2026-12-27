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

## Voice, model and release checks

The channel suite uses the actual service, SQLite and a controlled clock to verify reminder timing, access controls, dismissal, STOP and handoff. Browser speech tests simulate local and browser-managed recognition, microphone denial, cancellation, timeouts, supported languages and private narration. They exercise a spoken confirmation with a simulated TMS. They do not measure real microphone accuracy or verify installed voices. Model responses in tests are simulated.

The environment test checks all 13 settings, blank credentials and the bundle ignore rules. The public readiness tests reject sign-in redirects, HTML responses, disabled hooks and anonymous admin access. The release manifest includes dotfiles and regenerated frontend assets. Run npm run verify before modifying an extracted ZIP.

Manual voice check on HTTPS or localhost

1. Enable the microphone controls in a demo customer chat. Check that a recognized sentence appears as editable text with no booking or message sent.
2. Check that denying microphone access leaves typing available. Browser-managed recognition must require an explicit choice when on-device recognition is unavailable.
3. Enable narration and send a scheduling request. Review the proposed time. Confirm separately and verify exactly one timeline update. Check that closing the panel stops listening.
4. Type STOP. Confirm that voice and chat reminders are disabled.
