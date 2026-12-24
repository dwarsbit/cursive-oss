import { t, tn } from "@scholarkit/i18n";
import { rich } from "@scholarkit/i18n/react";
import {
  check,
  hint,
  predicates,
  premisesOf,
  sentences,
  type Hint,
  type ProofDoc,
} from "@scholarkit/logic";
import {
  BookOpen,
  CornerDownLeft,
  Lightbulb,
  ListPlus,
  PencilLine,
  Plus,
  RotateCcw,
  Settings,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { IconButton } from "@scholarkit/small-app";
import { RuleSets } from "./SettingsDialog";
import { ruleSetOf } from "../lib/new";
import { useCounterexample } from "../lib/search";
import { useStore } from "../lib/store";
import { argumentOf, isFirstOrder, type View } from "../lib/views";
import { findingWords, hintWords, problemWords, RULE_WORDS } from "../lib/words";
import { Argument, focusPremise } from "./Argument";
import { Letters } from "./Letters";
import { KEYS, ProofLines, useProofEditor } from "./ProofLines";
import { RuleGrid } from "./RuleGrid";
import { Badge, Note, Sheet } from "./Sheet";
import { Signs } from "./Signs";
import { columnsOf, NoTable, rowsIn, useTable } from "./TableView";
import { TreeView } from "./TreeView";
import { TruthTable } from "./TruthTable";
import { againstArgument, WorldView, type Argument as Whole } from "./WorldView";

/** What isn't wrong yet while someone is still typing the line. */
const UNFINISHED = new Set(["formula", "unknown-rule", "cites", "unreadable-cite"]);

interface Props {
  doc: ProofDoc;
  view: View;
  onView: (view: View) => void;
  onSettings: () => void;
}

export function ProofView({ doc, view, onView, onSettings }: Props) {
  const fields = useRef<HTMLDivElement>(null);
  const checked = useMemo(() => check(doc), [doc]);
  const firstOrder = isFirstOrder(doc);
  const letters = useMemo(
    () =>
      firstOrder
        ? []
        : sentences([
            ...checked.lines.flatMap(({ formula }) => formula ?? []),
            ...(checked.conclusion ? [checked.conclusion] : []),
          ]),
    [checked, firstOrder],
  );
  const root = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const editor = useProofEditor(doc, root);
  const [typing, setTyping] = useState<number | null>(null);
  const [help, setHelp] = useState<{ doc: ProofDoc; hint: Hint; more: boolean } | null>(
    null,
  );
  // A hint is about the proof as it was: a change makes it go away.
  const given = help?.doc === doc ? help : null;
  const askHint = () => setHelp({ doc, hint: hint(doc), more: false });

  const { lines, verdicts } = checked;
  const problemAt = (i: number) => {
    const verdict = verdicts[i];
    // The line someone types in can be gone after undo.
    return verdict?.is === "bad" &&
      !(i === typing && UNFINISHED.has(verdict.problem.why))
      ? verdict.problem
      : null;
  };
  const wrong = lines.filter((_, i) => problemAt(i)).length;

  const hintNote = given && (
    <HintNote
      given={given}
      doc={doc}
      onMore={() => setHelp({ ...given, more: true })}
      onCounterexample={() => onView(firstOrder ? "world" : "table")}
    />
  );
  /** The line a hint goes under, from 0; -1 for above the first. */
  const hintAt = !given
    ? null
    : given.hint.is === "step"
      ? given.hint.after - 1
      : given.hint.is === "reason"
        ? given.hint.line - 1
        : given.hint.is === "impossible"
          ? (given.hint.assumption ?? given.hint.line ?? lines.length) - 1
          : lines.length - 1;

  const below = (i: number): ReactNode => {
    const problem = problemAt(i);
    const hinted = hintAt === i ? hintNote : null;
    if (!problem) return hinted;
    return (
      <>
        <Note
          is="bad"
          title={
            problem.why === "formula"
              ? t("Line {line} isn’t a formula yet.", { line: i + 1 })
              : t("Line {line} doesn’t follow yet.", { line: i + 1 })
          }
          actions={
            !given && (
              <button type="button" className="button" onClick={askHint}>
                <Lightbulb aria-hidden />
                <span>{t("Give me a hint")}</span>
              </button>
            )
          }
        >
          {problemWords(problem, lines[i], doc.rules)}
        </Note>
        {hinted}
      </>
    );
  };

  return (
    <Sheet
      doc={doc}
      kind={t("Proof")}
      badge={
        checked.done ? (
          <Badge is="good">{t("Proof complete")}</Badge>
        ) : wrong ? (
          <Badge is="bad">
            {tn(wrong, "{count} line doesn’t follow", "{count} lines don’t follow")}
          </Badge>
        ) : (view === "lines" || view === "tree") &&
          checked.conclusion &&
          lines.length > premisesOf(doc).length ? (
          <Badge is="open">{t("Not finished")}</Badge>
        ) : null
      }
      dock={
        <>
          {view === "lines" && (
            <>
              <button
                type="button"
                className="button is-quiet"
                title={t("Add a line ({key})", { key: KEYS.line })}
                onClick={editor.line}
              >
                <Plus aria-hidden />
                <span>{t("New line")}</span>
              </button>
              <button
                type="button"
                className="button is-quiet"
                title={t("Start a subproof ({key})", { key: KEYS.assume })}
                onClick={editor.assume}
              >
                <ListPlus aria-hidden />
                <span>{t("Assume")}</span>
              </button>
              <button
                type="button"
                className="button is-quiet"
                title={t("Go on after the subproof ({key})", { key: KEYS.end })}
                disabled={!editor.canEnd}
                onClick={editor.end}
              >
                <CornerDownLeft aria-hidden />
                <span>{t("End subproof")}</span>
              </button>
              <hr />
            </>
          )}
          {view === "tree" ? (
            <Zoom zoom={zoom} onZoom={setZoom} />
          ) : (
            <Signs firstOrder={firstOrder || view !== "table"} />
          )}
          <hr />
          {view === "lines" && (
            <>
              <button type="button" className="button is-quiet" onClick={askHint}>
                <Lightbulb aria-hidden />
                <span>{t("Hint")}</span>
              </button>
              <Rules
                doc={doc}
                line={
                  editor.at || !wrong
                    ? editor.here
                    : lines.findIndex((_, i) => problemAt(i))
                }
                editor={editor}
                onSettings={onSettings}
              />
            </>
          )}
          {view !== "lines" && (
            <button type="button" className="button is-quiet" onClick={onSettings}>
              <Settings aria-hidden />
              <span>{t("Settings")}</span>
            </button>
          )}
        </>
      }
    >
      <Argument doc={doc} root={fields} />
      <Letters doc={doc} letters={letters} />
      {view === "tree" ? (
        <TreeView doc={doc} checked={checked} zoom={zoom} />
      ) : view === "table" ? (
        <ArgumentTable doc={doc} />
      ) : view === "world" ? (
        <Counterexample doc={doc} />
      ) : (
        <div
          onFocus={(event) => {
            const own = (event.target as Element).closest<HTMLElement>("[data-line]");
            setTyping(own ? Number(own.dataset.line) : null);
          }}
          onBlur={() => setTyping(null)}
        >
          {hintAt !== null && hintAt < 0 && hintNote}
          <ProofLines
            doc={doc}
            checked={checked}
            editor={editor}
            typing={typing !== null && !problemAt(typing) ? typing : null}
            firstOrder={firstOrder}
            below={below}
            root={root}
            onPremise={(index) => {
              // Empty premises have no line.
              const at = doc.premises.flatMap((own, i) => (own.trim() ? [i] : []))[
                index
              ];
              focusPremise(fields.current, at);
            }}
          />
          {!doc.lines.length && (
            <button type="button" className="button proof-start" onClick={editor.line}>
              <Plus aria-hidden />
              {t("Write a line")}
            </button>
          )}
          {checked.done ? (
            <Note is="good" title={t("The proof is complete.")}>
              {t("Every line follows, and the last one is the conclusion.")}
            </Note>
          ) : (
            doc.lines.every(({ text }) => !text) && (
              <p className="quiet proof-keys">
                {rich(
                  "<0>Enter</0> adds a line, <0>{assume}</0> starts a subproof and <0>{end}</0> ends it. In a rule’s field, type its name or pick it.",
                  [(c) => <kbd>{c}</kbd>],
                  { assume: KEYS.assume, end: KEYS.end },
                )}
              </p>
            )
          )}
        </div>
      )}
    </Sheet>
  );
}

function HintNote({
  given,
  doc,
  onMore,
  onCounterexample,
}: {
  given: { hint: Hint; more: boolean };
  doc: ProofDoc;
  onMore: () => void;
  onCounterexample: () => void;
}) {
  const { first, then } = hintWords(given.hint, doc.rules);
  const plain =
    given.hint.is === "impossible" &&
    given.hint.line === undefined &&
    given.hint.assumption === undefined;
  return (
    <Note
      is="hint"
      actions={
        then && !given.more ? (
          <button type="button" className="button" onClick={onMore}>
            {t("Show the step")}
          </button>
        ) : (
          plain && (
            <button type="button" className="button" onClick={onCounterexample}>
              {t("Show a counterexample")}
            </button>
          )
        )
      }
    >
      {first}
      {given.more && then && <span className="hint-step">{then}</span>}
    </Note>
  );
}

const ZOOMS = [0.5, 0.7, 0.85, 1, 1.25, 1.5, 2];

function Zoom({ zoom, onZoom }: { zoom: number; onZoom: (zoom: number) => void }) {
  const at = ZOOMS.indexOf(zoom);
  return (
    <div className="dock-zoom">
      <IconButton
        label={t("Zoom out")}
        disabled={!at}
        onClick={() => onZoom(ZOOMS[at - 1])}
      >
        <ZoomOut aria-hidden />
      </IconButton>
      <button type="button" title={t("Back to 100%")} onClick={() => onZoom(1)}>
        {Math.round(zoom * 100)}%
      </button>
      <IconButton
        label={t("Zoom in")}
        disabled={at === ZOOMS.length - 1}
        onClick={() => onZoom(ZOOMS[at + 1])}
      >
        <ZoomIn aria-hidden />
      </IconButton>
    </div>
  );
}

/** The rules, over the bar at the bottom: they go to the line at hand. */
function Rules({
  doc,
  line: at,
  editor,
  onSettings,
}: {
  doc: ProofDoc;
  /** The line at hand, from 0. */
  line: number;
  editor: ReturnType<typeof useProofEditor>;
  onSettings: () => void;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const key = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("pointerdown", away);
    window.addEventListener("keydown", key, true);
    return () => {
      window.removeEventListener("pointerdown", away);
      window.removeEventListener("keydown", key, true);
    };
  }, [open]);
  const line = doc.lines[at - editor.first];
  const rule =
    line && line.rule in RULE_WORDS ? (line.rule as keyof typeof RULE_WORDS) : null;
  const set = ruleSetOf(doc.rules);
  return (
    <div className="dock-rules" ref={box}>
      <button
        type="button"
        className="button is-quiet"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
      >
        <BookOpen aria-hidden />
        <span>{t("Rules")}</span>
        <small>{set ? set.name : t("Your own set")}</small>
      </button>
      {open && (
        <div className="rule-menu is-up">
          <RuleGrid
            book={doc.rules}
            firstOrder={isFirstOrder(doc)}
            rule={rule}
            onPick={(id) => {
              if (!line || line.rule === "AS") return;
              editor.setRule(at, id);
              setOpen(false);
            }}
          />
          <div className="rule-set">
            <span>{t("Rules as in")}</span>
            <RuleSets doc={doc} />
          </div>
          <button
            type="button"
            className="button"
            onClick={() => {
              setOpen(false);
              onSettings();
            }}
          >
            <Settings aria-hidden />
            {t("Names and more…")}
          </button>
        </div>
      )}
    </div>
  );
}

/** The truth table of the argument, next to its proof. */
function ArgumentTable({ doc }: { doc: ProofDoc }) {
  const premises = useMemo(() => premisesOf(doc), [doc]);
  const made = useTable({ mode: "argument", premises, conclusion: doc.conclusion });
  if (made.why) return <NoTable why={made.why} />;
  const says = findingWords(made.found);
  return (
    <>
      <TruthTable
        table={made.table}
        columns={columnsOf("argument", made.readings)}
        look={doc.look}
        marked={new Set(rowsIn(made.found))}
        tag={made.found.is === "invalid" ? t("Counterexample") : undefined}
      />
      <Note is={says.good ? "good" : "bad"} title={`${says.title}.`}>
        {says.why} {says.good ? t("So there is a proof.") : t("So there is no proof.")}
      </Note>
    </>
  );
}

/** A small world where the premises are true and the conclusion is not. */
function Counterexample({ doc }: { doc: ProofDoc }) {
  const argument = useMemo(() => argumentOf(doc), [doc]);
  if (!argument)
    return (
      <p className="quiet sheet-gap">
        {t("Write the premises and the conclusion first.")}
      </p>
    );
  return <FoundOrMade doc={doc} argument={argument} />;
}

function FoundOrMade({ doc, argument }: { doc: ProofDoc; argument: Whole }) {
  const { change } = useStore();
  const search = useCounterexample({
    premises: argument.premises.map(({ text }) => text),
    conclusion: argument.conclusion.text,
  });
  const { world: own } = doc;
  const make = () =>
    change({ ...doc, world: search?.world ?? { size: 2, names: {}, holds: {} } });
  if (own) {
    const works = againstArgument(argument, own);
    return (
      <>
        <WorldView
          argument={argument}
          world={own}
          look={doc.look}
          onChange={(world) => change({ ...doc, world })}
        />
        <Note
          is={works ? "bad" : "plain"}
          title={
            works ? t("This is a counterexample.") : t("This is no counterexample yet.")
          }
          actions={
            <button
              type="button"
              className="button"
              onClick={() => {
                const { world: _, ...rest } = doc;
                change(rest);
              }}
            >
              <RotateCcw aria-hidden />
              {t("Back to what Logic found")}
            </button>
          }
        >
          {works
            ? t(
                "All premises are true here and the conclusion is false, so there is no proof.",
              )
            : t(
                "In a counterexample all premises are true and the conclusion is false.",
              )}
        </Note>
      </>
    );
  }
  const makeOwn = (
    <button type="button" className="button" onClick={make}>
      <PencilLine aria-hidden />
      {search?.world ? t("Change it") : t("Make one yourself")}
    </button>
  );
  if (!search)
    return <p className="quiet sheet-gap">{t("Looking for a counterexample…")}</p>;
  if (!search.world)
    return (
      <div className="sheet-gap">
        <Note title={t("No counterexample found.")} actions={makeOwn}>
          {search.upTo > 0
            ? tn(
                search.upTo,
                "There is none with {count} thing. A larger one may exist: only a proof can show that the argument is valid.",
                "There is none with up to {count} things. A larger one may exist: only a proof can show that the argument is valid.",
              )
            : t(
                "The search took too long. Only a proof can show that the argument is valid.",
              )}
        </Note>
      </div>
    );
  const pairs = predicates(
    [...argument.premises, argument.conclusion].map(({ formula }) => formula),
  ).some(({ places }) => places > 1);
  return (
    <>
      <WorldView argument={argument} world={search.world} look={doc.look} />
      <Note is="bad" title={t("This argument isn’t valid.")} actions={makeOwn}>
        {pairs
          ? t(
              "In this small world all premises are true and the conclusion is false. The numbers are its things, and an arrow goes from the first to the second.",
            )
          : t(
              "In this small world all premises are true and the conclusion is false. The numbers are its things.",
            )}
      </Note>
    </>
  );
}
