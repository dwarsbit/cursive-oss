import { useDress } from "../lib/look";

const SIGNS = "∧&∨→⊃↔≡=≠";

/**
 * A formula in math type: letters italic, room around the signs with two sides. The font does
 * the slanting (see `Logic Math` in index.css), so a text field shows a formula the same way.
 */
export function Formula({ text }: { text: string }) {
  const dress = useDress();
  const all = [...dress(text)];
  const sided = (i: number) => SIGNS.includes(all[i] || " ");
  return (
    <span className="math">
      {all.map((c, i) =>
        // Signs with two sides bring their own room.
        sided(i) ? (
          <b key={i}>{c}</b>
        ) : c === " " && (sided(i - 1) || sided(i + 1)) ? null : (
          c
        ),
      )}
    </span>
  );
}

/** The name of a rule, such as ∧I: upright, so that it doesn't look like a formula. */
export function RuleName({ name }: { name: string }) {
  const dress = useDress();
  return <span className="math is-upright">{dress(name)}</span>;
}
