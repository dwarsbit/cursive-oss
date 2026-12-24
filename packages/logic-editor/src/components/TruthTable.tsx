import { t } from "@scholarkit/i18n";
import {
  isSign,
  value,
  written,
  type Look,
  type Reading,
  type Table,
} from "@scholarkit/logic";
import type { KeyboardEvent, ReactNode } from "react";
import { useDress } from "../lib/look";

export interface Column {
  /** Above the formula, such as "Premise". */
  title: string;
  reading: Reading;
}

/** A truth table: the letters, then each formula with its values under its signs. */
export function TruthTable({
  table,
  columns,
  look,
  marked,
  row: picked,
  onRow,
  tag,
}: {
  table: Table;
  columns: readonly Column[];
  look: Look;
  /** Rows that say something, such as a counterexample. */
  marked: ReadonlySet<number>;
  row?: number;
  onRow?: (row: number) => void;
  /** What a marked row is. */
  tag?: string;
}) {
  const dress = useDress();
  return (
    <div className="truth-scroll">
      <table className="truth">
        <thead>
          <tr>
            <th className="truth-number" aria-label={t("Row")} />
            {table.letters.map((letter) => (
              <th key={letter} className="truth-letter" scope="col">
                {letter}
              </th>
            ))}
            {columns.map(({ title, reading }, i) => (
              <th key={i} className="truth-formula" scope="col">
                <small>{title}</small>
                <Cells
                  reading={reading}
                  render={({ text }) => (
                    <i data-sign={isSign(text) || undefined}>{dress(text)}</i>
                  )}
                />
              </th>
            ))}
            {tag && <th className="truth-tag" aria-label={t("What the row shows")} />}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, i) => (
            <tr
              key={i}
              data-marked={marked.has(i) || undefined}
              data-picked={picked === i || undefined}
              onClick={onRow && (() => onRow(i))}
            >
              <th className="truth-number" scope="row">
                {i + 1}
              </th>
              {table.letters.map((letter) => (
                <td
                  key={letter}
                  className="truth-letter"
                  data-false={!row[letter] || undefined}
                >
                  {written(row[letter], look)}
                </td>
              ))}
              {columns.map(({ reading }, at) => (
                <td key={at} className="truth-formula">
                  <Cells
                    reading={reading}
                    render={({ node }, main) => {
                      if (!node || (look.main && !main)) return <i />;
                      const own = value(node, row);
                      return (
                        <i data-value={main ? own : undefined}>
                          <span>{written(own, look)}</span>
                        </i>
                      );
                    }}
                  />
                </td>
              ))}
              {tag && <td className="truth-tag">{marked.has(i) && tag}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** One cell under each sign and letter, so a column of values lines up with it. */
function Cells({
  reading,
  render,
}: {
  reading: Reading;
  render: (piece: Reading["pieces"][number], main: boolean) => ReactNode;
}) {
  return (
    <span className="cells">
      {reading.pieces.map((piece, i) => {
        const main = piece.node === reading.formula;
        return (
          <span
            key={i}
            data-main={main || undefined}
            data-bracket={!piece.node || undefined}
            data-sign={isSign(piece.text) || undefined}
          >
            {render(piece, main)}
          </span>
        );
      })}
    </span>
  );
}

/** A place in the table to fill in, from 0. */
export interface Spot {
  column: number;
  row: number;
}

export const focusSpot = (root: HTMLElement | null, { column, row }: Spot) =>
  root?.querySelector<HTMLElement>(`[data-at="${column},${row}"]`)?.focus();

/** Down the column, and from its end on to the top of the next. */
export const spotAfter = ({ column, row }: Spot, rows: number): Spot =>
  row + 1 < rows ? { column, row: row + 1 } : { column: column + 1, row: 0 };

/** A table to fill in: T and F give a value and go on to the next cell, the arrows move. */
export function PracticeTable({
  table,
  columns,
  look,
  answers,
  wrong,
  spot,
  onSpot,
  onAnswer,
}: {
  table: Table;
  columns: ReadonlyArray<{
    id: string;
    title: ReactNode;
    label: string;
    /** Whether the table is about this formula, not only on the way to it. */
    asked: boolean;
  }>;
  look: Look;
  answers: Readonly<Record<string, boolean>>;
  /** The cells that show as wrong. */
  wrong: ReadonlySet<string>;
  /** The cell at hand. */
  spot: Spot | null;
  onSpot: (spot: Spot) => void;
  onAnswer: (cell: string, value: boolean | undefined) => void;
}) {
  const move = (event: KeyboardEvent<HTMLButtonElement>, spot: Spot) => {
    const { column, row } = spot;
    const typed = event.key.toLowerCase();
    const values = look.values ?? "TF";
    const given =
      typed === "t" || typed === "1" || typed === values[0].toLowerCase()
        ? true
        : typed === "f" || typed === "0" || typed === values[1].toLowerCase()
          ? false
          : undefined;
    const steps: Record<string, Spot> = {
      ArrowUp: { column, row: row - 1 },
      ArrowDown: { column, row: row + 1 },
      Enter: { column, row: row + 1 },
      ArrowLeft: { column: column - 1, row },
      ArrowRight: { column: column + 1, row },
    };
    const clear = typed === "backspace" || typed === "delete";
    const next =
      given === undefined ? steps[event.key] : spotAfter(spot, table.rows.length);
    if (event.ctrlKey || event.metaKey || (!next && !clear)) return;
    event.preventDefault();
    if (given !== undefined || clear) onAnswer(`${columns[column].id}:${row}`, given);
    if (next) focusSpot(event.currentTarget.closest("table"), next);
  };
  return (
    <div className="truth-scroll">
      <table className="truth is-practice">
        <thead>
          <tr>
            <th className="truth-number" aria-label={t("Row")} />
            {table.letters.map((letter) => (
              <th key={letter} className="truth-letter" scope="col">
                {letter}
              </th>
            ))}
            {columns.map(({ id, title, asked }) => (
              <th
                key={id}
                className="truth-formula"
                scope="col"
                data-asked={asked || undefined}
              >
                {title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {table.rows.map((row, i) => (
            <tr key={i}>
              <th className="truth-number" scope="row">
                {i + 1}
              </th>
              {table.letters.map((letter) => (
                <td
                  key={letter}
                  className="truth-letter"
                  data-false={!row[letter] || undefined}
                >
                  {written(row[letter], look)}
                </td>
              ))}
              {columns.map(({ id, label, asked }, at) => {
                const cell = `${id}:${i}`;
                const own = answers[cell];
                const bad = wrong.has(cell);
                const here = spot?.column === at && spot.row === i;
                return (
                  <td
                    key={id}
                    className="truth-formula"
                    data-asked={asked || undefined}
                    data-wrong={bad || undefined}
                  >
                    <button
                      type="button"
                      data-at={`${at},${i}`}
                      data-here={here || undefined}
                      aria-label={
                        own === undefined
                          ? t("{formula}, row {row}: empty", {
                              formula: label,
                              row: i + 1,
                            })
                          : bad
                            ? t("{formula}, row {row}: {value}, wrong", {
                                formula: label,
                                row: i + 1,
                                value: written(own, look),
                              })
                            : t("{formula}, row {row}: {value}", {
                                formula: label,
                                row: i + 1,
                                value: written(own, look),
                              })
                      }
                      onFocus={() => onSpot({ column: at, row: i })}
                      onClick={(event) => {
                        // Safari gives a button no focus.
                        event.currentTarget.focus();
                        if (here)
                          onAnswer(
                            cell,
                            own === undefined ? true : own ? false : undefined,
                          );
                      }}
                      onKeyDown={(event) => move(event, { column: at, row: i })}
                    >
                      {own === undefined ? "" : written(own, look)}
                    </button>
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
