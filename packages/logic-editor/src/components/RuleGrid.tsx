import { t } from "@scholarkit/i18n";
import { CITES, RULE, ruleName, type RuleBook, type RuleId } from "@scholarkit/logic";
import { useDress } from "../lib/look";
import { citesWords, RULE_WORDS } from "../lib/words";
import { RuleName } from "./Math";

const SIGNS = ["∧", "∨", "→", "↔", "¬"] as const;
const QUANTIFIERS = ["∀", "∃", "="] as const;
const INTRODUCE: RuleId[] = ["andI", "orI", "ifI", "iffI", "notI"];
const ELIMINATE: RuleId[] = ["andE", "orE", "ifE", "iffE", "notE"];
const INTRODUCE_MORE: RuleId[] = ["allI", "someI", "equalI"];
const ELIMINATE_MORE: RuleId[] = ["allE", "someE", "equalE"];
const OTHER: RuleId[] = ["X", "IP", "R"];
const DERIVED: RuleId[] = ["DS", "MT", "DNE", "LEM", "DeM"];

/** The rules, a column for each sign. Picking one gives it to the line at hand. */
export function RuleGrid({
  book,
  firstOrder,
  rule,
  byKeys = true,
  onPick,
}: {
  book: RuleBook;
  firstOrder: boolean;
  /** The rule of the line at hand, explained below the grid. */
  rule: RuleId | null;
  /** Whether Tab goes through the rules. Under a field it goes on to the next one. */
  byKeys?: boolean;
  onPick: (rule: RuleId) => void;
}) {
  const dress = useDress();
  const button = (id: RuleId) =>
    book.off.includes(id) ? (
      <span key={id} />
    ) : (
      <button
        key={id}
        type="button"
        aria-pressed={id === rule}
        tabIndex={byKeys ? undefined : -1}
        title={RULE_WORDS[id].name}
        // The line keeps the focus.
        onPointerDown={(event) => event.preventDefault()}
        onClick={() => onPick(id)}
      >
        <RuleName name={ruleName(id, book)} />
      </button>
    );
  const others = [
    ...OTHER,
    ...DERIVED,
    ...(firstOrder ? (["CQ"] as const) : []),
  ].filter((id) => !book.off.includes(id));
  const wide = firstOrder ? "is-wide" : "";
  return (
    <div className="rule-grid-box">
      <div className={`rule-grid ${wide}`}>
        <span />
        {[...SIGNS, ...(firstOrder ? QUANTIFIERS : [])].map((sign) => (
          <span key={sign} className="math is-upright" aria-hidden>
            {dress(sign)}
          </span>
        ))}
        <small>{t("Introduce")}</small>
        {[...INTRODUCE, ...(firstOrder ? INTRODUCE_MORE : [])].map(button)}
        <small>{t("Eliminate")}</small>
        {[...ELIMINATE, ...(firstOrder ? ELIMINATE_MORE : [])].map(button)}
      </div>
      {others.length > 0 && (
        <div className="rule-others">
          <small>{t("Other")}</small>
          <div>{others.map(button)}</div>
        </div>
      )}
      <RuleHelp book={book} rule={rule} />
    </div>
  );
}

export function RuleHelp({ book, rule }: { book: RuleBook; rule: RuleId | null }) {
  if (!rule)
    return <p className="rule-help">{t("Pick a rule to see what it does.")}</p>;
  return (
    <p className="rule-help">
      <b>
        <RuleName name={ruleName(rule, book)} /> {RULE_WORDS[rule].name}
      </b>
      {RULE_WORDS[rule].how} {citesWords(ruleName(rule, book), CITES[rule])}
    </p>
  );
}

export const isFirstOrderRule = (id: RuleId) => RULE[id].firstOrder === true;
