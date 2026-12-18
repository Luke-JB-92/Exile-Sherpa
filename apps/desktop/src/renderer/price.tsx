import { useRef } from "react";
import { CURRENCIES, type SeenView } from "../shared/types";

/** The cheapest price the user saw on trade, in the currency it was listed in; the engine keeps it under k. Empty: forget it. */
export function PriceInput({ label, k, seen, after }: { label: string; k: string; seen?: SeenView; after?: boolean }) {
  const amount = useRef<HTMLInputElement>(null);
  const currency = useRef<HTMLSelectElement>(null);
  const save = () => {
    const n = Number(amount.current!.value.trim().replace(",", ".")) || 0;
    const cur = currency.current!.value;
    if (n > 0 ? n !== seen?.n || cur !== seen.cur : seen) void window.sherpa.send({ type: "price:seen", key: k, price: n > 0 ? { n, cur } : undefined });
  };
  const input = (
    <span className="inp" key={k}>
      <input ref={amount} inputMode="decimal" placeholder="?" aria-label={`${label}, amount`} defaultValue={seen?.n ?? ""} onKeyDown={(e) => e.key === "Enter" && save()} onBlur={save} />
      <select ref={currency} aria-label={`${label}, currency`} defaultValue={seen?.cur ?? "Exalted Orb"} onChange={save}>
        {Object.entries(CURRENCIES).map(([name, short]) => (
          <option key={name} value={name} title={name}>
            {short}
          </option>
        ))}
      </select>
    </span>
  );
  // What it is worth now, unless that is what was typed.
  const worth = seen && seen.text !== `${seen.n} ${CURRENCIES[seen.cur]}` && <span className="worth">= {seen.text}</span>;
  return (
    <label>
      {after ? input : label}
      {after ? worth || label : input}
      {!after && worth}
    </label>
  );
}
