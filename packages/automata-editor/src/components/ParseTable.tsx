import { t } from "@scholarkit/i18n";
import {
  readWord,
  writeRule,
  writeSide,
  type Form,
  type Grammar,
  type LlTable,
  type LrAction,
  type LrTable,
  type ParseMoment,
} from "@scholarkit/automata";
import { useEffect, useRef } from "react";
import { asSide } from "../lib/math";
import type { Prepared } from "../lib/parsing";
import { Said, Side, Sym } from "./Maths";

export type Tabled = Exclude<Prepared, { parser: "none" | "search" }>;

export interface ParseTableProps {
  grammar: Grammar;
  prepared: Tabled;
  moments: ParseMoment[] | null;
  step: number;
  word: string | undefined;
}

/** The table a parser looks things up in, or fills in, with the place it is at. */
export function ParseTable({
  grammar,
  prepared,
  moments,
  step,
  word,
  state,
  onState,
}: ParseTableProps & {
  /** The state of an SLR(1) table to show, when no word is being parsed. */
  state: number;
  onState: (state: number) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  // The cell at work stays in sight in a wide table; the page itself stays where it is.
  useEffect(() => {
    const box = ref.current;
    const now = box?.querySelector("mark");
    if (!box || !now) return;
    const [own, around] = [now.getBoundingClientRect(), box.getBoundingClientRect()];
    if (own.left < around.left) box.scrollLeft -= around.left - own.left + 12;
    else if (own.right > around.right) box.scrollLeft += own.right - around.right + 12;
  }, [step, moments]);
  const moment = moments?.[step];
  return (
    <div className="table-scroll" ref={ref}>
      {prepared.parser === "ll" ? (
        <Ll grammar={grammar} table={prepared.table} moment={moment} />
      ) : prepared.parser === "slr" ? (
        <Slr
          grammar={grammar}
          table={prepared.table}
          moment={moment}
          picked={state}
          onPick={onState}
        />
      ) : (
        <Cyk
          word={word === undefined ? null : readWord(word, grammar)}
          moments={moments}
          step={step}
        />
      )}
    </div>
  );
}

/** What a table needs beside it to read it: the items of a state, or the rules CYK uses. */
export function TableNotes({
  grammar,
  prepared,
  moments,
  step,
  state,
}: ParseTableProps & { state: number }) {
  if (prepared.parser === "ll") return null;
  if (prepared.parser === "cyk") {
    const { normal, changed } = prepared;
    return (
      <div className="table-notes">
        <h3>{changed ? t("The rules in Chomsky normal form") : t("The rules")}</h3>
        <ul>
          {normal.rules.map((rule, i) => (
            <li key={i}>
              <Side spaced={grammar.spaced}>
                {writeRule(rule, normal, grammar.spaced)}
              </Side>
            </li>
          ))}
        </ul>
        {changed && (
          <p>{t("CYK needs this form. Convert shows how your rules get there.")}</p>
        )}
      </div>
    );
  }
  const shown = stateAt(prepared.table, moments?.[step], state);
  return (
    <div className="table-notes">
      <h3>{t("Items in state {state}", { state: shown })}</h3>
      <ul>
        {prepared.table.states[shown].items.map(({ rule, dot }) => (
          <li key={`${rule} ${dot}`}>
            <Side spaced={grammar.spaced}>{itemText(grammar, rule, dot)}</Side>
          </li>
        ))}
      </ul>
      <p>
        {t(
          "s4 reads the symbol and goes to state 4. r2 uses rule 2. The columns of the variables say where to go after that.",
        )}
      </p>
    </div>
  );
}

/** The state on top of the stack, or the one picked in the table. */
const stateAt = (table: LrTable, moment: ParseMoment | undefined, picked: number) =>
  Math.min(moment ? Number(moment.stack.at(-1)) : picked, table.states.length - 1);

function Ll({
  grammar,
  table,
  moment,
}: {
  grammar: Grammar;
  table: LlTable;
  moment: ParseMoment | undefined;
}) {
  const act = moment?.act;
  const symbols = [...grammar.terminals, table.end];
  return (
    <table className="table is-tight">
      <thead>
        <tr>
          <th aria-label={t("Variable")} />
          {symbols.map((symbol) => (
            <th
              key={symbol}
              data-now={(act?.do === "expand" && act.on === symbol) || undefined}
            >
              <Sym>{symbol}</Sym>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {[...table.cells].map(([variable, cells]) => (
          <tr
            key={variable}
            data-hot={
              (act?.do === "expand" && grammar.rules[act.rule].left[0] === variable) ||
              undefined
            }
          >
            <th scope="row">
              <Sym>{variable}</Sym>
            </th>
            {symbols.map((symbol) => {
              const rules = cells.get(symbol) ?? [];
              const now =
                act?.do === "expand" &&
                act.on === symbol &&
                grammar.rules[act.rule].left[0] === variable;
              return (
                <td key={symbol} data-conflict={rules.length > 1 || undefined}>
                  {rules.map((rule) => {
                    const side = (
                      <Side spaced={grammar.spaced}>
                        {writeSide(
                          grammar.rules[rule].right,
                          grammar.variables,
                          grammar.spaced,
                        )}
                      </Side>
                    );
                    return (
                      <div key={rule} className="whitespace-nowrap">
                        {now ? <mark>{side}</mark> : side}
                      </div>
                    );
                  })}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const actionText = (action: LrAction) =>
  action.do === "shift"
    ? `s${action.state}`
    : action.do === "reduce"
      ? `r${action.rule + 1}`
      : "acc";

function Slr({
  grammar,
  table,
  moment,
  picked,
  onPick,
}: {
  grammar: Grammar;
  table: LrTable;
  moment: ParseMoment | undefined;
  picked: number;
  onPick: (state: number) => void;
}) {
  const act = moment?.act;
  const shown = stateAt(table, moment, picked);
  const symbols = [...grammar.terminals, table.end];
  const variables = [...grammar.variables];
  const on = act && "on" in act ? act.on : act?.do === "accept" ? table.end : null;
  return (
    <table className="table is-tight">
      <thead>
        <tr>
          <th>{t("State")}</th>
          {[...symbols, ...variables].map((symbol, i) => (
            <th
              key={i}
              data-first={i === symbols.length || undefined}
              data-now={(i < symbols.length && symbol === on) || undefined}
            >
              <Sym>{symbol}</Sym>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {table.states.map(({ actions, goto }, state) => (
          <tr key={state} data-hot={state === shown || undefined}>
            <th scope="row">
              <button
                type="button"
                className="math"
                disabled={moment !== undefined}
                title={moment ? undefined : t("Show its items")}
                onClick={() => onPick(state)}
              >
                {state}
              </button>
            </th>
            {symbols.map((symbol) => {
              const own = (actions.get(symbol) ?? []).map(actionText).join(" / ");
              const now = moment && state === shown && symbol === on;
              return (
                <td
                  key={symbol}
                  className="math whitespace-nowrap"
                  data-conflict={own.includes("/") || undefined}
                >
                  {now && own ? <mark>{own}</mark> : own}
                </td>
              );
            })}
            {variables.map((variable, i) => (
              <td key={variable} className="math" data-first={i === 0 || undefined}>
                {goto.get(variable)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** A rule with a dot where the parser is in it. */
function itemText(grammar: Grammar, rule: number, dot: number): string {
  const { left, right } =
    rule < 0
      ? { left: [`${grammar.start}′`], right: [grammar.start] }
      : grammar.rules[rule];
  const side = (symbols: string[]) =>
    symbols.length ? writeSide(symbols, grammar.variables, grammar.spaced) : "";
  const parts = [side(right.slice(0, dot)), "•", side(right.slice(dot))];
  return `${left[0]} → ${parts.filter(Boolean).join(grammar.spaced ? " " : "")}`;
}

function Cyk({
  word,
  moments,
  step,
}: {
  word: string[] | null;
  moments: ParseMoment[] | null;
  step: number;
}) {
  if (!word?.length)
    return (
      <p className="table-empty">
        {t(
          "The table has a cell for every part of the word: short parts at the bottom, the whole word at the top. Each cell gets the variables that can become that part.",
        )}
      </p>
    );
  const cells = new Map<string, string[]>();
  let now = "";
  moments?.slice(0, step + 1).forEach(({ act }, i) => {
    if (act.do !== "cell") return;
    const key = `${act.size} ${act.from}`;
    cells.set(
      key,
      act.found.map(({ variable }) => variable),
    );
    if (i === step) now = key;
  });
  const sizes = Array.from(word, (_, i) => word.length - i);
  return (
    <table className="table is-tight is-triangle">
      <tbody>
        {sizes.map((size) => (
          <tr key={size}>
            <th scope="row" className="math">
              {size}
            </th>
            {word.slice(0, word.length - size + 1).map((_, from) => {
              const key = `${size} ${from}`;
              const own = cells.get(key);
              const text = own && (
                <Side spaced>{own.length ? own.join(" ") : "∅"}</Side>
              );
              return (
                <td key={from} data-quiet={own?.length === 0 || undefined}>
                  {key === now ? <mark>{text}</mark> : text}
                </td>
              );
            })}
          </tr>
        ))}
        <tr>
          <th aria-label={t("The word")} />
          {word.map((symbol, i) => (
            <th key={i} scope="col">
              <Sym>{symbol}</Sym>
            </th>
          ))}
        </tr>
      </tbody>
    </table>
  );
}

/** The lines from the start to the word, each with the symbols the next rule replaces. */
export function Derivation({
  grammar,
  forms,
  step,
}: {
  grammar: Grammar;
  forms: Form[];
  step: number;
}) {
  const ref = useRef<HTMLOListElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [step]);
  const side = (symbols: string[]) => (
    <Side spaced={grammar.spaced}>
      {writeSide(symbols, grammar.variables, grammar.spaced)}
    </Side>
  );
  return (
    <ol className="derivation" ref={ref}>
      {forms.slice(0, step + 1).map(({ symbols, use }, i) => {
        const size = use ? grammar.rules[use.rule].left.length : 0;
        const gap = grammar.spaced ? " " : "";
        return (
          <li key={i}>
            <span>{i ? "⇒" : ""}</span>
            <div>
              {use ? (
                <>
                  {use.at > 0 && side(symbols.slice(0, use.at))}
                  {use.at > 0 && gap}
                  <u data-now={i === step || undefined}>
                    {side(symbols.slice(use.at, use.at + size))}
                  </u>
                  {use.at + size < symbols.length && gap}
                  {use.at + size < symbols.length && side(symbols.slice(use.at + size))}
                </>
              ) : (
                side(symbols)
              )}
            </div>
            {use && (
              <small>
                <Said>
                  {t("Rule {number}: {rule}", {
                    number: use.rule + 1,
                    rule: asSide(grammar.spaced)(
                      writeRule(grammar.rules[use.rule], grammar, grammar.spaced),
                    ),
                  })}
                </Said>
              </small>
            )}
          </li>
        );
      })}
    </ol>
  );
}
