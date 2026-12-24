import { t } from "@scholarkit/i18n";
import {
  columnsOf,
  EPSILON,
  labelLines,
  type AutomatonDoc,
  type FaDoc,
} from "@scholarkit/automata";
import { aboutChoice } from "../lib/words";
import { Expression, Name, Said, Word } from "./Maths";
import { Part } from "./Sheet";

/** The automaton as textbooks define it: its states, its symbols and its transitions. */
export function TableView({ doc }: { doc: AutomatonDoc }) {
  const names = (test: (state: AutomatonDoc["states"][0]) => boolean) =>
    setOf(doc.states.filter(test).map((state) => state.name));
  const start = doc.states.find((state) => state.id === doc.start);
  return (
    <>
      <Part title={t("Transitions")}>
        {!doc.transitions.length ? (
          <p>{t("There are no transitions yet. Draw them in the diagram.")}</p>
        ) : doc.kind === "fa" ? (
          <FaTable doc={doc} />
        ) : (
          <TransitionList doc={doc} />
        )}
        {doc.transitions.length > 0 && (
          <p>
            <Said>{aboutChoice(doc)}</Said>
          </p>
        )}
        {doc.kind === "tm" && (
          <p>
            {t(
              "The word starts on the first tape. In a transition, ~ reads or keeps any symbol, and !a reads any symbol but a.",
            )}
          </p>
        )}
      </Part>
      <Part title={t("Definition")}>
        <dl className="definition">
          <dt>{t("States")}</dt>
          <dd>
            <Name>{names(() => true)}</Name>
          </dd>
          <dt>{t("Symbols")}</dt>
          <dd>
            <Name>{setOf(columnsOf(doc).filter(Boolean))}</Name>
          </dd>
          <dt>{t("Start state")}</dt>
          <dd>{start ? <Name>{start.name}</Name> : t("none")}</dd>
          <dt>{t("Accepting states")}</dt>
          <dd>
            <Name>{names((state) => state.accept === true)}</Name>
          </dd>
        </dl>
      </Part>
    </>
  );
}

export const setOf = (items: readonly string[]): string =>
  items.length ? `{${items.join(", ")}}` : "∅";

/** The marks textbooks put before a state: an arrow at the start, a star where it accepts. */
function StateHead({
  doc,
  state,
}: {
  doc: AutomatonDoc;
  state: AutomatonDoc["states"][0];
}) {
  return (
    <th scope="row">
      <span className="marks" aria-hidden>
        <span>{doc.start === state.id && "→"}</span>
        <span>{state.accept && "∗"}</span>
      </span>
      <Name>{state.name}</Name>
      <span className="sr-only">
        {doc.start === state.id && ` ${t("start state")}`}
        {state.accept && ` ${t("accepting state")}`}
      </span>
    </th>
  );
}

function FaTable({ doc }: { doc: FaDoc }) {
  const columns = columnsOf(doc);
  const name = new Map(doc.states.map((state) => [state.id, state.name]));
  return (
    <div className="table-scroll">
      <table className="table">
        <thead>
          <tr>
            <th aria-label={t("State")} />
            {columns.map((symbol) => (
              <th key={symbol}>
                <Word>{symbol || EPSILON}</Word>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {doc.states.map((state) => (
            <tr key={state.id}>
              <StateHead doc={doc} state={state} />
              {columns.map((symbol) => {
                const to = doc.transitions
                  .filter(({ from, read }) => from === state.id && read === symbol)
                  .map((transition) => name.get(transition.to));
                return (
                  <td key={symbol} data-quiet={!to.length || undefined}>
                    <Name>{to.join(", ") || "∅"}</Name>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TransitionList({ doc }: { doc: Exclude<AutomatonDoc, FaDoc> }) {
  const states = new Map(doc.states.map((state) => [state.id, state]));
  return (
    <div className="table-scroll">
      <table className="table">
        <thead>
          <tr>
            <th>{t("From")}</th>
            <th>
              {doc.kind === "pda" ? t("Read, pop → push") : t("Read → write, move")}
            </th>
            <th>{t("To")}</th>
          </tr>
        </thead>
        <tbody>
          {doc.transitions.map((transition, i) => (
            <tr key={i}>
              <StateHead doc={doc} state={states.get(transition.from)!} />
              <td>
                <Expression>
                  {labelLines(doc, [transition] as AutomatonDoc["transitions"]).join()}
                </Expression>
              </td>
              <td>
                <Name>{states.get(transition.to)?.name ?? ""}</Name>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
