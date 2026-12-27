// Scenario assumptions in INR, not a provider rate card. One opening template
// plus at most one reminder. Replies inside the service window cost zero here.
export const assumptions = Object.freeze({
  template: 0.15,
  infrastructure: 0.1,
  humanMinute: 3,
  minutes: 4,
  modelPerTurn: 0,
});
export function workload(c) {
  return {
    reminded: !!c.reminded,
    handled:
      ["Needs help", "Human"].includes(c.state) ||
      c.events.some(
        (e) =>
          e.role === "operator" ||
          (e.role === "event" &&
            /Assigned to operations|Availability requires support|Operator took over/.test(
              e.text,
            )),
      ),
  };
}
export function estimate(cases, rates = assumptions) {
  let templates = 0,
    chats = 0,
    assisted = 0,
    turns = 0,
    rescued = 0;
  for (const c of cases) {
    if (c.contacted) {
      chats++;
      templates += 1 + Number(!!c.reminded);
    }
    if (c.handled) assisted++;
    turns += c.turns || 0;
    if (
      c.state === "Resolved" &&
      ["reattempt", "address_update", "prepaid"].includes(c.outcome)
    )
      rescued++;
  }
  return estimateFromCounts(
    { templates, chats, assisted, turns, rescued },
    rates,
  );
}
export function estimateFromCounts(
  { templates, chats, assisted, turns, rescued },
  rates,
) {
  const channel = templates * rates.template,
    operations = assisted * rates.minutes * rates.humanMinute,
    model = turns * rates.modelPerTurn,
    infrastructure = chats * rates.infrastructure;
  const total = channel + operations + model + infrastructure;
  return {
    chats,
    templates,
    assisted,
    turns,
    rescued,
    channel,
    operations,
    model,
    infrastructure,
    total,
    perRescue: rescued ? total / rescued : null,
  };
}
export const rupees = (value) =>
  value === null ? "—" : "₹" + value.toFixed(2);
