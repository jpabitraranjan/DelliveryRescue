"use client";
import { useState } from "react";
import { assumptions, estimateFromCounts, rupees } from "../core/cost.mjs";
export function Cost({ counts }) {
  const [rates, set] = useState(assumptions);
  const cost = estimateFromCounts(counts, rates);
  return (
    <div className="costPanel">
      <div className="tally">
        Estimated cost per rescue <b>{rupees(cost.perRescue)}</b>
      </div>
      <small>
        {rupees(cost.total)} across {counts.chats} contacted · {counts.rescued}{" "}
        provisional rescues
      </small>
      <details>
        <summary>Adjust cost assumptions</summary>
        <small>
          Illustrative WhatsApp rollout. This demo uses web chat and a local
          classifier. Edits apply to this view only.
        </small>
        {Object.entries({
          template: "₹ per outbound template",
          infrastructure: "₹ hosting per chat",
          humanMinute: "₹ per staff minute",
          minutes: "Minutes per assisted case",
          modelPerTurn: "₹ model cost per customer turn",
        }).map(([k, label]) => (
          <label className="costLine" key={k}>
            {label}
            <input
              type="number"
              min="0"
              step="0.01"
              value={rates[k]}
              onChange={(e) =>
                set({ ...rates, [k]: Math.max(0, Number(e.target.value)) })
              }
            />
          </label>
        ))}
        {[
          [counts.templates + " templates", cost.channel],
          [counts.assisted + " support cases", cost.operations],
          [counts.turns + " customer turns", cost.model],
          ["Hosting", cost.infrastructure],
        ].map(([k, v]) => (
          <div className="tally" key={k}>
            {k}
            <b>{rupees(v)}</b>
          </div>
        ))}
        <button onClick={() => set(assumptions)}>Reset assumptions</button>
      </details>
    </div>
  );
}
