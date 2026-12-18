/** The cheapest price the user saw on trade, in exalted orbs; the engine keeps it under k. Empty: forget it. */
export function PriceInput({ label, k, seen, after }: { label: string; k: string; seen?: number; after?: boolean }) {
  const input = (
    <span className="inp">
      <input
        key={`${k}|${seen ?? ""}`}
        inputMode="decimal"
        placeholder="?"
        aria-label={`${label}, in exalted orbs`}
        defaultValue={seen ?? ""}
        onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
        onBlur={(e) => {
          const ex = Number(e.target.value.trim().replace(",", ".")) || 0;
          if (ex !== (seen ?? 0)) void window.sherpa.send({ type: "price:seen", key: k, ex: ex > 0 ? ex : undefined });
        }}
      />
      ex
    </span>
  );
  return (
    <label>
      {after ? input : label}
      {after ? label : input}
    </label>
  );
}
