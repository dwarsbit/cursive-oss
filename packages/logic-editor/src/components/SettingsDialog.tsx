import { t } from "@scholarkit/i18n";
import { Dialog } from "@scholarkit/editor/components/Dialog";
import { Select } from "@scholarkit/editor/components/Select";
import {
  RULE,
  RULES,
  type Doc,
  type Look,
  type ProofDoc,
  type RuleId,
} from "@scholarkit/logic";
import { RULE_SETS, ruleSetOf } from "../lib/new";
import { useStore } from "../lib/store";
import { RULE_WORDS } from "../lib/words";

const SIGNS = [
  ["not", t("Not"), ["¬", "~"]],
  ["and", t("And"), ["∧", "&"]],
  ["if", t("If … then"), ["→", "⊃"]],
  ["iff", t("If and only if"), ["↔", "≡"]],
] as const;

/** How a document writes its signs, and which rules a proof may use. */
export function SettingsDialog({ doc, onClose }: { doc: Doc; onClose: () => void }) {
  const { change } = useStore();
  const { look } = doc;
  const dress = (next: Look) => change({ ...doc, look: { ...look, ...next } });
  return (
    <Dialog title={t("Settings")} onClose={onClose} className="settings">
      <section>
        <h3>{t("Signs")}</h3>
        {SIGNS.map(([sign, name, all]) => (
          <div key={sign} className="setting">
            <span>{name}</span>
            <Choice
              label={name}
              all={all}
              chosen={look[sign] ?? all[0]}
              onChoose={(own) => dress({ [sign]: own })}
            />
          </div>
        ))}
        {doc.kind === "table" && (
          <>
            <div className="setting">
              <span>{t("True and false")}</span>
              <Choice
                label={t("True and false")}
                all={["TF", "10", "⊤⊥"] as const}
                chosen={look.values ?? "TF"}
                show={(own) => [...own].join(" ")}
                onChoose={(values) => dress({ values })}
              />
            </div>
            <label className="setting">
              <span>{t("Show the value of every part of a formula")}</span>
              <input
                type="checkbox"
                checked={!look.main}
                onChange={(event) => {
                  const { main: _, ...rest } = look;
                  change({
                    ...doc,
                    look: event.target.checked ? rest : { ...rest, main: true },
                  });
                }}
              />
            </label>
          </>
        )}
      </section>
      {doc.kind === "proof" && <Rules doc={doc} />}
      <p className="quiet">
        {t("A new document starts with the settings of the last one.")}
      </p>
    </Dialog>
  );
}

function Choice<T extends string>({
  label,
  all,
  chosen,
  show = (own) => own,
  onChoose,
}: {
  label: string;
  all: readonly T[];
  chosen: T;
  show?: (own: T) => string;
  onChoose: (own: T) => void;
}) {
  return (
    <span className="segments" role="group" aria-label={label}>
      {all.map((own) => (
        <button
          key={own}
          type="button"
          className="math is-upright"
          aria-pressed={own === chosen}
          onClick={() => onChoose(own)}
        >
          {show(own)}
        </button>
      ))}
    </span>
  );
}

/** Whose rules a proof follows: a choice of textbook. */
export function RuleSets({ doc }: { doc: ProofDoc }) {
  const { change } = useStore();
  const set = ruleSetOf(doc.rules);
  return (
    <Select
      aria-label={t("Rules as in")}
      className="min-w-56"
      value={set?.id ?? "own"}
      options={[
        ...RULE_SETS.map(({ id, name: label }) => ({ value: id, label })),
        ...(set ? [] : [{ value: "own", label: t("Your own set") }]),
      ]}
      onChange={(id) => {
        const found = RULE_SETS.find((own) => own.id === id);
        if (found) change({ ...doc, rules: found.book });
      }}
    />
  );
}

function Rules({ doc }: { doc: ProofDoc }) {
  const { change } = useStore();
  const { rules } = doc;
  const set = ruleSetOf(rules);
  const turn = (id: RuleId, on: boolean) =>
    change({
      ...doc,
      rules: {
        ...rules,
        off: on ? rules.off.filter((own) => own !== id) : [...rules.off, id],
      },
    });
  const name = (id: RuleId, text: string) => {
    const { [id]: _, ...rest } = rules.names;
    change(
      {
        ...doc,
        rules: {
          ...rules,
          names: text && text !== RULE[id].name ? { ...rest, [id]: text } : rest,
        },
      },
      `rule:${id}`,
    );
  };
  return (
    <section>
      <h3>{t("Rules")}</h3>
      <div className="setting">
        <span>{t("Rules as in")}</span>
        <RuleSets doc={doc} />
      </div>
      <p className="quiet">
        {set?.note ?? t("Turn rules off, or give them the names of your textbook.")}
      </p>
      <ul className="rule-list">
        {RULES.map((id) => {
          const on = !rules.off.includes(id);
          return (
            <li key={id} data-off={!on || undefined}>
              <label>
                <input
                  type="checkbox"
                  checked={on}
                  onChange={(event) => turn(id, event.target.checked)}
                />
                {RULE_WORDS[id].name}
              </label>
              <input
                className="field math is-upright"
                aria-label={t("Name of {rule}", { rule: RULE_WORDS[id].name })}
                value={rules.names[id] ?? RULE[id].name}
                maxLength={20}
                disabled={!on}
                onChange={(event) => name(id, event.target.value)}
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
