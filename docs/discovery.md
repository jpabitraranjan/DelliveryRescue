# Dellivery NDR Rescue | Five-day pilot

## Who needs what

A customer wants a workable delivery time, a valid destination, an online payment option or a quick way to refuse. Fatima’s 40-person Gurugram desk needs to see the exact conversation and intervene before dispatch. Couriers need one unambiguous instruction. Ritu owns returns and cost across 2,000 brands. Karan owns the transport management system (TMS).

About 18% of COD first attempts fail. The team calls from a spreadsheet and reaches about 35% of customers, sometimes after return processing starts. Each return costs the brand ₹150–200. The supplied file contains 2,000 failures across ten brands, including 1,015 second attempts. It cannot establish a first-attempt failure rate on its own. Preferred language is absent in 613 events.

## Pilot scope

Poll all open pages, deduplicate using tenant and NDR ID and create a chat immediately. Start from the language preference, default to English and adapt to customer replies. Support Hindi, Hinglish, Tamil and English. Handle unreachable customers, future slots, address repair, refusal and prepaid conversion. Get explicit confirmation, validate, persist the action, and write to TMS. Only TMS sends payment links. Allow operators to take over, inspect history and release control.

Use IST and today through day three, excluding Sundays. Ask for a new slot when invalid. Accept a named building or house number with locality, landmark and serviceable six-digit PIN. Retain the existing city. Flag cancellations for support immediately and require separate confirmation before RTO. Escalate a new city, unclear scope, post-booking cancellations and conflicting instructions. STOP immediately suppresses outreach and records opt-out with one acknowledgement. A rude message alone never triggers a return. No refund, discount or free-shipping promises.

After silence, send a chat reminder at 30 minutes, offer a voice reminder at 60 and escalate at 90. Validate timing with ops. Voice reminders appear only in an open chat. Customers can dictate and review messages. Dialing phone numbers is out of scope. Exclude bulk calling, payment collection, cross-city rerouting and automated booking reversals.

## Measurement and risks

* Contact within 30 minutes of the failed attempt for every eligible new NDR. Measure message creation separately from read receipts and replies. Exclude historical imports from live SLA analysis.
* Over four weeks, lower RTO from 31% to below 24%. Confirm the baseline denominator before launch. Compare actual returns over matured COD shipments for the same brand cohort and a matched holdout.
* Target successful deliveries above 70% of completed re-attempts. Median time from opening to confirmed outcome should be under two hours. Track pending age and agent escalation separately.
* Dashboard rescue rate is distinct acquired cases with confirmed address, prepaid or re-attempt actions divided by all acquired cases. Verify eventual delivery separately. Estimate fully loaded cost as channel, model, infrastructure and allocated desk cost divided by delivered rescues. Investigate above ₹10. Free demo transport does not establish production economics.

Week one starts with desk-supervised cases. Review every disputed write, duplicate, missed STOP, stale booking, language mismatch and privacy incident. Sample refusals daily by language. Pause affected actions on errors. Reconcile with courier timelines and alert operations before trying a correction. Keep secrets and raw pilot data out of Git and logs. Restrict the ops console and treat chat links as private.
