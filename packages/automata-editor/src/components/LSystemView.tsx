import { formatNumber, t, tn } from "@scholarkit/i18n";
import {
  EPSILON,
  grow,
  hasChance,
  MOST_ROUNDS,
  padded,
  readLSystem,
  TURTLE,
  walk,
  type LProblem,
  type LSystem,
  type LSystemDoc,
  type Turtle,
} from "@scholarkit/automata";
import { ChevronLeft, ChevronRight, Dices, Pause, Play, Plus } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useStore } from "../lib/store";
import { useViewport } from "../lib/viewport";
import { Word } from "./Maths";
import { RulesField, type RulesHandle } from "./RulesField";
import { Part, Sheet } from "./Sheet";
import { Note } from "./StepNote";
import { Strokes } from "./Strokes";
import { ZoomButtons } from "./ZoomButtons";

/** An L-system: its rules at the left, and the drawing it grows into. */
export function LSystemView({ doc }: { doc: LSystemDoc }) {
  const { change } = useStore();
  const { start, text, seed, angle, heading } = doc;
  const system = useMemo(() => readLSystem({ start, text }), [start, text]);
  /** The last round that isn't too large. */
  const most = useMemo(
    () => (system.rules.length ? grow(system, MOST_ROUNDS, seed).rounds : 0),
    [system, seed],
  );
  const last = Math.min(doc.rounds, most);
  /** While it grows: the round it is at. */
  const [growing, setGrowing] = useState<number | null>(null);
  const round = Math.min(growing ?? last, most);
  const word = useMemo(() => grow(system, round, seed).word, [system, round, seed]);
  const turtle = useMemo(() => walk(word, { angle, heading }), [word, angle, heading]);
  const setRound = (rounds: number) => change({ ...doc, rounds }, "rounds");

  useEffect(() => {
    if (growing === null) return;
    const timer = window.setTimeout(
      () => setGrowing(growing >= last ? null : growing + 1),
      600,
    );
    return () => window.clearTimeout(timer);
  }, [growing, last]);

  return (
    <Sheet doc={doc}>
      <div className="grow">
        <Rules doc={doc} system={system} />
        <div className="sliders">
          <Slider
            label={t("Rounds")}
            value={last}
            max={Math.max(1, most)}
            shown={String(last)}
            onChange={setRound}
          />
          <Slider
            label={t("Angle")}
            value={angle}
            max={180}
            shown={`${formatNumber(angle)}°`}
            onChange={(value) => change({ ...doc, angle: value }, "angle")}
          />
          <Slider
            label={t("Direction at the start")}
            value={heading}
            max={360}
            step={5}
            shown={
              heading % 360 === 0
                ? t("right")
                : heading === 90
                  ? t("up")
                  : `${formatNumber(heading)}°`
            }
            onChange={(value) => change({ ...doc, heading: value }, "heading")}
          />
          <Slider
            label={t("Line width")}
            value={doc.width}
            min={0.5}
            max={8}
            step={0.5}
            shown={formatNumber(doc.width)}
            onChange={(width) => change({ ...doc, width }, "width")}
          />
        </div>
      </div>
      <div className="figure is-sketch">
        {turtle.lines || turtle.areas.length ? (
          <Sketch
            turtle={turtle}
            width={doc.width}
            label={t("Drawing of {name}", { name: doc.name })}
          />
        ) : (
          <p className="figure-message">
            {system.start.length
              ? t("There is no line in this round. F draws one.")
              : t(
                  "Write a word to start with, such as F, and a rule, such as F → F[+F]F.",
                )}
          </p>
        )}
      </div>
      <Note
        lead={t("Round {round}.", { round })}
        text={[
          `${tn(turtle.lines, "{lines} line", "{lines} lines", {
            lines: formatNumber(turtle.lines),
          })},`,
          `${tn(word.length, "{symbols} symbol", "{symbols} symbols", {
            symbols: formatNumber(word.length),
          })}.`,
          ...(round === most && most > 0 && most < MOST_ROUNDS
            ? [t("The next round is too large to draw.")]
            : []),
        ].join(" ")}
      >
        <button
          type="button"
          className="button"
          disabled={round === 0}
          onClick={() => {
            setGrowing(null);
            setRound(round - 1);
          }}
        >
          <ChevronLeft aria-hidden />
          {t("Back")}
        </button>
        <button
          type="button"
          className="button"
          disabled={round >= most}
          onClick={() => {
            setGrowing(null);
            setRound(round + 1);
          }}
        >
          {t("Next round")}
          <ChevronRight aria-hidden />
        </button>
        <button
          type="button"
          className="button is-quiet"
          disabled={!last}
          onClick={() => setGrowing(growing === null ? 0 : null)}
        >
          {growing === null ? <Play aria-hidden /> : <Pause aria-hidden />}
          {growing === null ? t("Grow") : t("Stop")}
        </button>
        {hasChance(system) && (
          <button
            type="button"
            className="button"
            title={t("Let chance decide again")}
            onClick={() => change({ ...doc, seed: (doc.seed % 1_000_000) + 1 }, "seed")}
          >
            <Dices aria-hidden />
            {t("Another one")}
          </button>
        )}
      </Note>
      <div className="halves">
        <Part
          title={tn(
            round,
            "The word after {count} round",
            "The word after {count} rounds",
          )}
        >
          <LongWord word={word} />
        </Part>
        <Symbols />
      </div>
    </Sheet>
  );
}

function Rules({ doc, system }: { doc: LSystemDoc; system: LSystem }) {
  const { change } = useStore();
  const [problem] = system.problems;
  const rules = useRef<RulesHandle>(null);
  return (
    <section aria-label={t("Rules")}>
      <label className="start-word">
        <span>{t("Start with")}</span>
        <input
          className="field math"
          placeholder="F"
          value={doc.start}
          maxLength={2000}
          spellCheck={false}
          autoCapitalize="none"
          onChange={(event) => change({ ...doc, start: event.target.value }, "start")}
        />
      </label>
      <RulesField
        ref={rules}
        doc={doc}
        text={doc.text}
        onChange={(text, key) => change({ ...doc, text }, key)}
        numbers={doc.text.split("\n").map((_, line) => {
          const at = system.rules.findIndex((rule) => rule.line === line);
          return at < 0 ? "" : String(at + 1);
        })}
        bad={new Set(system.problems.map(({ line }) => line))}
        placeholder="F → F[+F]F"
        show={(line) => <Word>{line}</Word>}
      />
      <div className="mt-1.5 flex gap-1.5">
        <button
          type="button"
          className="button is-quiet"
          onClick={() => rules.current?.addRule()}
        >
          <Plus aria-hidden />
          {t("Rule")}
        </button>
        <button
          type="button"
          className="button is-quiet math"
          aria-label={t("Insert an arrow")}
          title={t("Insert an arrow")}
          onPointerDown={(event) => event.preventDefault()}
          onClick={() => rules.current?.insert(" → ")}
        >
          →
        </button>
      </div>
      {problem ? (
        <p role="alert" className="outcome mt-2">
          {problemText(problem)}
        </p>
      ) : (
        <p className="mt-2 text-muted-foreground">
          {t(
            "50% F → FF is used half of the time. A < F > B → FF needs A before the F and B after it.",
          )}
        </p>
      )}
    </section>
  );
}

function problemText({ line, why }: LProblem): string {
  const values = { line: line + 1 };
  switch (why) {
    case "arrow":
      return t("Line {line} has no arrow. Write a rule as F → F+F.", values);
    case "left":
      return t(
        "Line {line} has nothing before the arrow. Write a symbol there.",
        values,
      );
    case "chance":
      return t("The chance on line {line} is more than 100%.", values);
    case "context":
      return t(
        "Line {line} has more than one symbol before the arrow. Write what is around it as A < F > B.",
        values,
      );
  }
}

function Slider({
  label,
  value,
  shown,
  min = 0,
  max,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  shown: string;
  min?: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
}) {
  return (
    <label className="slider">
      <span>{label}</span>
      <output>{shown}</output>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={shown}
        style={{ "--at": `${((value - min) / (max - min)) * 100}%` } as object}
        onChange={(event) => onChange(event.target.valueAsNumber)}
      />
    </label>
  );
}

function Symbols() {
  const rows = [
    { symbols: [...TURTLE.draw], does: t("Draw a line forward") },
    { symbols: [TURTLE.move], does: t("Move forward without a line") },
    {
      symbols: [TURTLE.right, TURTLE.left],
      does: t("Turn right or left by the angle"),
    },
    { symbols: [TURTLE.around], does: t("Turn around") },
    {
      symbols: [TURTLE.save, TURTLE.restore],
      does: t("Remember this place, go back to it"),
    },
    { symbols: [TURTLE.open, TURTLE.close], does: t("Fill the area between them") },
  ];
  return (
    <Part title={t("Symbols")}>
      <table className="table is-tight is-symbols">
        <tbody>
          {rows.map(({ symbols, does }) => (
            <tr key={does}>
              <th scope="row">
                <Word>{symbols.join(" ")}</Word>
              </th>
              <td>{does}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p>{t("Every other symbol draws nothing.")}</p>
    </Part>
  );
}

const SHOWN = 1_500;

function LongWord({ word }: { word: string[] }) {
  const more = word.length - SHOWN;
  return (
    <>
      <p className="long-word">
        <Word>{word.slice(0, SHOWN).join("") || EPSILON}</Word>
      </p>
      {more > 0 && (
        <p className="mt-2">
          {tn(more, "And {symbols} more symbol.", "And {symbols} more symbols.", {
            symbols: formatNumber(more),
          })}
        </p>
      )}
    </>
  );
}

function Sketch({
  turtle,
  width,
  label,
}: {
  turtle: Turtle;
  width: number;
  label: string;
}) {
  const { ref, view, fit, zoom, pan } = useViewport(padded(turtle.box));
  const { x, y, k } = view;
  return (
    <>
      <svg
        ref={ref}
        className="drawing sketch"
        role="img"
        aria-label={label}
        onPointerDown={pan}
      >
        <g transform={`translate(${x} ${y}) scale(${k})`}>
          <Strokes turtle={turtle} width={width} />
        </g>
      </svg>
      <ZoomButtons onZoom={zoom} onFit={() => fit()} />
    </>
  );
}
