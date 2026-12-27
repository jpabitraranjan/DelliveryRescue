# Demo walkthrough

For a quick demo, use Admin → Demo people in two tabs. Pick Nitin and Anil to demonstrate the cancellation queue. For slot selection, use Anaya and Maya with Wakefit. Review reserved stops in Dispatch and the results in Overview.

1. Sign in as administrator. Open Data & access. Select Pilot v1.1. Run the 300-conversation replay. Issue a support code and a customer account code for two or more orders, including a future delivery request.
2. In a second tab sign in as the customer. Search for an order. Enter “parso 3 baje”. Reject the slot, enter a new allowed date alone, then try “ravivar” and “reviver sham”. The agent must reject Sunday without reusing an old date. Confirm a valid revised slot on a different active attempt.
3. Open a second order and ask for a human twice. Open the support inbox with its separate code in a third tab. Check the repeated request filter, take over, reply, then resume. Send STOP as the customer and verify that the chat closes.
4. Revoke the customer grant in the admin tab. Confirm its session can no longer fetch orders. Demonstrate importing an extracted JSONL file, check its count and issue a separate grant scoped to that dataset.
5. Use TMS sandbox for real sandbox writes. Historical pilot and upload actions stay local. Check the shipment timeline independently.

## Voice demo

Use Admin → AI & voice → Try incoming reminder to preview the 60-minute step. Answer to hear the reminder when speech synthesis is available. Then open Anaya’s Wakefit chat, select the microphone and say “Tomorrow evening”. Review the transcript, send it and check the proposed time. A separate confirmation is required for a booking. Use synthetic data. This demo runs in the browser and never dials a telephone.

## Wrong booking role-play

“I’m sorry we scheduled the wrong slot. I’ll take the case out of automation, confirm the last accepted instruction with dispatch and tell the customer once we know what can still change. I’ll check the original wording, timezone, confirmation, action ID and TMS timeline. If the run is already locked, I’ll involve the courier lead. We’ll audit similar cases, add a regression test and keep the affected flow paused until it passes.”

The sandbox offers no reversal endpoint. Escalate a correction before attempting another booking. For a lost acknowledgement, replay the exact key and payload and check the shipment state. Avoid a new action ID.

## Trade-offs

Polling tolerates missing webhooks. The default classifier runs offline. An optional model can suggest an intent from masked words when local parsing fails. Confirmations and write permissions stay in the application. Scripted responses constrain policy drift but may miss unexpected phrasing. Prioritize a small, reviewed rollout and use new anonymized examples to measure generalization. See discovery.md for week-one measures.
