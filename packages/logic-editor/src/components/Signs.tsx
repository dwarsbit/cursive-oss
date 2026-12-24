import { t } from "@scholarkit/i18n";
import { insertSign } from "../lib/fields";
import { useDress } from "../lib/look";

const PLAIN = [
  ["¬", "~", t("Not")],
  ["∧", "&", t("And")],
  ["∨", "|", t("Or")],
  ["→", "->", t("If … then")],
  ["↔", "<->", t("If and only if")],
  ["⊥", "#", t("Contradiction")],
] as const;
const FIRST_ORDER = [
  ["∀", "forall", t("For all")],
  ["∃", "exists", t("There is")],
  ["=", "=", t("Is the same as")],
] as const;

/** The signs, for a reader who doesn't know what to type for them yet. */
export function Signs({ firstOrder = false }: { firstOrder?: boolean }) {
  const dress = useDress();
  return (
    <div className="signs" role="group" aria-label={t("Signs")}>
      {[...PLAIN.slice(0, firstOrder ? 6 : 5), ...(firstOrder ? FIRST_ORDER : [])].map(
        ([sign, typed, name]) => (
          <button
            key={sign}
            type="button"
            aria-label={name}
            title={t("{name}: type {typed}", { name, typed })}
            // The field keeps the focus.
            onPointerDown={(event) => event.preventDefault()}
            onClick={() => insertSign(sign)}
          >
            {dress(sign)}
          </button>
        ),
      )}
    </div>
  );
}
