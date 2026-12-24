import { t } from "@scholarkit/i18n";
import { rich } from "@scholarkit/i18n/react";
import { Select } from "@scholarkit/editor/components/Select";
import {
  exercise,
  find,
  isPropositional,
  key,
  MOST_LETTERS,
  readTable,
  repair,
  sentences,
  show,
  steps,
  tableOf,
  tidy,
  value,
  written,
  type Finding,
  type Practice,
  type Reading,
  type Table,
  type TableDoc,
} from "@scholarkit/logic";
import { Check, Dices, Eraser, Plus, Settings } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { useStore } from "../lib/store";
import { findingWords, listed, rowWords, signWords } from "../lib/words";
import type { View } from "../lib/views";
import { Argument } from "./Argument";
import { Letters } from "./Letters";
import { Formula } from "./Math";
import { Badge, Note, Sheet } from "./Sheet";
import { Signs } from "./Signs";
import {
  focusSpot,
  PracticeTable,
  spotAfter,
  TruthTable,
  type Column,
  type Spot,
} from "./TruthTable";

const NO_PRACTICE: Practice = { answers: {}, marks: true, between: true };

/** The parts of a table that can be worked out; a reason when it can't. */
export function useTable(doc: Pick<TableDoc, "mode" | "premises" | "conclusion">) {
  const { mode, premises, conclusion } = doc;
  return useMemo(() => {
    const readings = readTable({ mode, premises, conclusion } as TableDoc);
    if (!readings) return { why: "unread" } as const;
    const formulas = readings.map(({ formula }) => formula);
    if (!formulas.every(isPropositional)) return { why: "first-order" } as const;
    if (sentences(formulas).length > MOST_LETTERS) return { why: "large" } as const;
    const table = tableOf(formulas);
    return { why: null, readings, table, found: find(mode, table) } as const;
  }, [mode, premises, conclusion]);
}

const titleOf = (mode: TableDoc["mode"], at: number, count: number) =>
  mode === "argument"
    ? at < count - 1
      ? t("Premise")
      : t("Conclusion")
    : mode === "compare"
      ? at
        ? t("Second")
        : t("First")
      : t("Formula");

export const columnsOf = (
  mode: TableDoc["mode"],
  readings: readonly Reading[],
): Column[] =>
  readings.map((reading, i) => ({ reading, title: titleOf(mode, i, readings.length) }));

/** The rows a finding is about. */
export const rowsIn = (found: Finding): number[] =>
  found.is === "invalid" || found.is === "different" ? found.rows : [];

/** What a table can't show, and why. */
export function NoTable({ why }: { why: "unread" | "first-order" | "large" }) {
  return (
    <p className="quiet sheet-gap">
      {why === "unread"
        ? t(
            "The table appears once the formulas are complete. Type -> for →, ~ for ¬, & for ∧ and | for ∨, or use the buttons below.",
          )
        : why === "large"
          ? t(
              "This has more than {count} letters, so the table would be too long to read. Use fewer letters.",
              { count: MOST_LETTERS },
            )
          : t(
              "A truth table only works for formulas without ∀, ∃, names and variables. Start a proof for these: it looks for a counterexample in another way.",
            )}
    </p>
  );
}

export function TableView({
  doc,
  view,
  onSettings,
}: {
  doc: TableDoc;
  view: View;
  onSettings: () => void;
}) {
  const { change } = useStore();
  const fields = useRef<HTMLDivElement>(null);
  const made = useTable(doc);
  const letters = made.why ? [] : made.table.letters;
  const practice = view === "practice" ? (doc.practice ?? NO_PRACTICE) : null;
  const set = (next: Partial<Practice>, one?: string) =>
    change({ ...doc, practice: { ...NO_PRACTICE, ...doc.practice, ...next } }, one);
  const [checked, setChecked] = useState<Practice["answers"] | null>(null);
  const [spot, setSpot] = useState<Spot | null>(null);
  const cells = useRef<HTMLDivElement>(null);

  const work = useMemo(() => {
    if (!practice || made.why) return null;
    const columns = steps(made.table.formulas, practice.between);
    const cells = columns.flatMap((formula, column) =>
      made.table.rows.map((values, row) => ({
        cell: `${key(formula)}:${row}`,
        right: value(formula, values),
        formula,
        spot: { column, row },
      })),
    );
    const filled = cells.filter(({ cell }) => practice.answers[cell] !== undefined);
    const wrong = filled.filter(({ cell, right }) => practice.answers[cell] !== right);
    return {
      columns,
      cells,
      count: cells.length,
      filled: filled.length,
      wrong: new Set(wrong.map(({ cell }) => cell)),
      done: filled.length === cells.length && !wrong.length,
    };
  }, [practice, made]);

  const verdict = !made.why && (!work || work.done) ? findingWords(made.found) : null;
  const marksOn = practice?.marks || checked === practice?.answers;
  const mistake = marksOn && work?.cells.find(({ cell }) => work.wrong.has(cell));
  const answer = (cell: string, given: boolean | undefined) => {
    if (!practice) return;
    const { [cell]: _, ...rest } = practice.answers;
    set({ answers: given === undefined ? rest : { ...rest, [cell]: given } });
  };
  /** T or F from the bar goes to the cell at hand, or else to the first empty one. */
  const give = (given: boolean) => {
    const to =
      work?.cells.find(
        (own) => own.spot.column === spot?.column && own.spot.row === spot.row,
      ) ?? work?.cells.find(({ cell }) => practice?.answers[cell] === undefined);
    if (!to || made.why) return;
    answer(to.cell, given);
    const next = spotAfter(to.spot, made.table.rows.length);
    focusSpot(cells.current, next.column < work!.columns.length ? next : to.spot);
  };
  return (
    <Sheet
      doc={doc}
      kind={
        <>
          <span>{t("Truth table of")}</span>
          <Select
            aria-label={t("What the table is about")}
            className="kind-select"
            value={doc.mode}
            options={[
              { value: "argument", label: t("an argument") },
              { value: "formula", label: t("one formula") },
              { value: "compare", label: t("two formulas to compare") },
            ]}
            onChange={(mode) => change({ ...doc, mode })}
          />
        </>
      }
      badge={
        work && !work.done ? (
          <Badge is="open">
            {t("{filled} of {all} filled in", { filled: work.filled, all: work.count })}
          </Badge>
        ) : (
          verdict && <Badge is={verdict.good ? "good" : "bad"}>{verdict.short}</Badge>
        )
      }
      dock={
        <>
          {practice ? (
            <>
              {!practice.marks && (
                <button
                  type="button"
                  className="button dock-main"
                  disabled={!work?.filled}
                  onClick={() => setChecked(practice.answers)}
                >
                  <Check aria-hidden />
                  <span>{t("Check my table")}</span>
                </button>
              )}
              <button
                type="button"
                className="button is-quiet"
                disabled={!Object.keys(practice.answers).length}
                onClick={() => set({ answers: {} })}
              >
                <Eraser aria-hidden />
                <span>{t("Clear")}</span>
              </button>
              <hr />
              <div className="signs" role="group" aria-label={t("Value")}>
                {[true, false].map((own) => (
                  <button
                    key={`${own}`}
                    type="button"
                    aria-label={own ? t("True") : t("False")}
                    title={own ? t("True") : t("False")}
                    disabled={!work}
                    // The cell keeps the focus.
                    onPointerDown={(event) => event.preventDefault()}
                    onClick={() => give(own)}
                  >
                    {written(own, doc.look)}
                  </button>
                ))}
              </div>
              <hr />
              <button
                type="button"
                className="button is-quiet"
                onClick={() => {
                  setSpot(null);
                  change({
                    ...doc,
                    ...exercise(doc, (below) => Math.floor(Math.random() * below)),
                    letters: {},
                    practice: { ...practice, answers: {} },
                  });
                }}
              >
                <Dices aria-hidden />
                <span>{t("New exercise")}</span>
              </button>
            </>
          ) : (
            doc.mode === "argument" && (
              <button
                type="button"
                className="button is-quiet"
                onClick={() =>
                  fields.current?.querySelector<HTMLElement>(".argument-add")?.click()
                }
              >
                <Plus aria-hidden />
                <span>{t("Premise")}</span>
              </button>
            )
          )}
          {!practice && (
            <>
              {doc.mode === "argument" && <hr />}
              <Signs />
            </>
          )}
          <hr />
          <button type="button" className="button is-quiet" onClick={onSettings}>
            <Settings aria-hidden />
            <span>{t("Settings")}</span>
          </button>
        </>
      }
    >
      <Argument doc={doc} root={fields} />
      <Letters doc={doc} letters={letters} />
      {made.why ? (
        <NoTable why={made.why} />
      ) : work && practice ? (
        <>
          <div className="practice-bar">
            <label>
              <input
                type="checkbox"
                checked={practice.between}
                onChange={(event) => set({ between: event.target.checked })}
              />
              {t("Steps in between")}
            </label>
            <label>
              <input
                type="checkbox"
                checked={practice.marks}
                onChange={(event) => set({ marks: event.target.checked })}
              />
              {t("Show mistakes right away")}
            </label>
          </div>
          <div ref={cells}>
            <PracticeTable
              table={made.table}
              look={doc.look}
              answers={practice.answers}
              wrong={marksOn ? work.wrong : new Set()}
              spot={spot}
              onSpot={setSpot}
              columns={work.columns.map((formula) => {
                const own = made.readings.findIndex((one) => one.formula === formula);
                const text = show(formula);
                return {
                  id: key(formula),
                  label: text,
                  asked: own >= 0,
                  title: (
                    <>
                      <small>
                        {own >= 0
                          ? titleOf(doc.mode, own, made.readings.length)
                          : t("Step")}
                      </small>
                      <Formula text={own >= 0 ? textOf(made.readings[own]) : text} />
                    </>
                  ),
                };
              })}
              onAnswer={answer}
            />
          </div>
          {work.done ? (
            <Finished found={made.found} />
          ) : (
            <>
              <p className="quiet practice-keys">
                {t("Click a cell and type {yes} or {no}. The arrow keys move.", {
                  yes: written(true, doc.look),
                  no: written(false, doc.look),
                })}
              </p>
              {mistake ? (
                <Note
                  is="bad"
                  title={t("Look at row {row} again.", { row: mistake.spot.row + 1 })}
                >
                  {rich(
                    "You wrote {value} under <0>{formula}</0>.",
                    [(c) => <Formula text={String(c)} />],
                    {
                      value: written(practice.answers[mistake.cell], doc.look),
                      formula: show(mistake.formula),
                    },
                  )}{" "}
                  {signWords(mistake.formula)}
                </Note>
              ) : (
                checked === practice.answers &&
                !practice.marks && (
                  <Note is="good" title={t("No mistakes so far.")}>
                    {t("Fill in the rest of the table.")}
                  </Note>
                )
              )}
            </>
          )}
        </>
      ) : (
        <Shown
          doc={doc}
          table={made.table}
          readings={made.readings}
          found={made.found}
        />
      )}
    </Sheet>
  );
}

/** The formula as it was typed, its extra brackets too. */
const textOf = ({ pieces }: Reading) => tidy(pieces.map(({ text }) => text).join(" "));

function Finished({ found }: { found: Finding }) {
  const words = findingWords(found);
  return (
    <Note is={words.good ? "good" : "bad"} title={`${words.title}.`}>
      {words.why}
    </Note>
  );
}

function Shown({
  doc,
  table,
  readings,
  found,
}: {
  doc: TableDoc;
  table: Table;
  readings: readonly Reading[];
  found: Finding;
}) {
  const { change } = useStore();
  const marked = rowsIn(found);
  const [picked, setPicked] = useState<number | null>(null);
  const row = picked !== null && picked < table.rows.length ? picked : marked[0];
  const words = row === undefined ? null : rowWords(doc.letters, table.rows[row]);
  const fix = useMemo(
    () => (found.is === "invalid" ? repair(table) : null),
    [found, table],
  );
  const says = findingWords(found);
  return (
    <>
      <TruthTable
        table={table}
        columns={columnsOf(doc.mode, readings)}
        look={doc.look}
        marked={new Set(marked)}
        row={picked === null ? undefined : row}
        onRow={(own) => setPicked(own === picked ? null : own)}
        tag={
          found.is === "invalid"
            ? t("Counterexample")
            : found.is === "different"
              ? t("Different")
              : undefined
        }
      />
      <Note
        is={says.good ? "good" : "bad"}
        title={`${says.title}.`}
        actions={
          fix && (
            <>
              <button
                type="button"
                className="button"
                onClick={() =>
                  change({
                    ...doc,
                    premises: [...doc.premises.filter((own) => own.trim()), show(fix)],
                  })
                }
              >
                <Plus aria-hidden />
                <span>
                  {rich(
                    "Try the premise <0>{formula}</0>",
                    [(c) => <Formula text={String(c)} />],
                    {
                      formula: show(fix),
                    },
                  )}
                </span>
              </button>
              <span className="quiet">
                {t("With this premise, the argument is valid.")}
              </span>
            </>
          )
        }
      >
        {says.why}
      </Note>
      {words && row !== undefined && (
        <Note title={t("Row {row} in words.", { row: row + 1 })}>
          {words.holds.length > 0 && t("True: {list}.", { list: listed(words.holds) })}{" "}
          {words.fails.length > 0 && t("False: {list}.", { list: listed(words.fails) })}
        </Note>
      )}
    </>
  );
}
