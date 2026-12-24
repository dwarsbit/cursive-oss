import { t } from "@scholarkit/i18n";
import {
  addLine,
  assume,
  canUse,
  canUseSubproof,
  changeLine,
  endOf,
  endSubproof,
  premisesOf,
  readCites,
  removeLine,
  ruleIn,
  ruleName,
  RULES,
  writeCite,
  type Checked,
  type Cite,
  type Edit,
  type ProofDoc,
  type RuleId,
} from "@scholarkit/logic";
import { openContextMenu } from "@scholarkit/menu";
import { Check, X } from "lucide-react";
import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from "react";
import { MOD } from "@scholarkit/small-app";
import { useDress } from "../lib/look";
import { useStore } from "../lib/store";
import { FormulaField } from "./FormulaField";
import { Formula } from "./Math";
import { RuleGrid } from "./RuleGrid";

type Part = "formula" | "rule" | "cites";
export interface Place {
  /** From 0, the premises included. */
  line: number;
  part: Part;
}

const partOf = ({ line, part }: Place) =>
  `[data-line="${line}"] [data-part="${part}"] input`;

/** What someone does to a proof: from a key, from the buttons below it, or from a menu. */
export function useProofEditor(
  doc: ProofDoc,
  /** Where the lines are. */
  root: RefObject<HTMLDivElement | null>,
) {
  const { change } = useStore();
  /** The line at hand: where the caret is or was. */
  const [placed, setAt] = useState<Place | null>(null);
  const next = useRef<Place | null>(null);
  useEffect(() => {
    if (!next.current) return;
    root.current?.querySelector<HTMLInputElement>(partOf(next.current))?.focus();
    next.current = null;
  });
  const first = premisesOf(doc).length;
  const last = first + doc.lines.length - 1;
  // Undo can take the line away.
  const at = placed && placed.line <= last ? placed : null;
  const here = at?.line ?? last;

  const go = (place: Place) => {
    next.current = place;
    setAt(place);
  };
  const apply = (edit: Edit | null) => {
    if (!edit) return;
    change(edit.doc);
    go({ line: edit.at, part: "formula" });
  };
  const blankBelow = () => {
    const line = doc.lines[here + 1 - first];
    const own = doc.lines[here - first];
    return line && !line.text.trim() && !line.rule && line.depth === (own?.depth ?? 0);
  };
  return {
    at,
    here,
    first,
    setAt,
    go,
    line: () =>
      blankBelow()
        ? go({ line: here + 1, part: "formula" })
        : apply(addLine(doc, here)),
    assume: () => apply(assume(doc, here)),
    end: () => apply(endSubproof(doc, here)),
    remove: (line = here) => apply(removeLine(doc, line)),
    canEnd: (doc.lines[here - first]?.depth ?? 0) > 0,
    setRule: (line: number, rule: RuleId) => {
      change(changeLine(doc, line, { rule }));
      go({ line, part: "cites" });
    },
  };
}
export type ProofEditor = ReturnType<typeof useProofEditor>;

/** A proof in lines, with a bar for every subproof. */
export function ProofLines({
  doc,
  checked,
  editor,
  typing,
  firstOrder,
  onPremise,
  below,
  root,
}: {
  doc: ProofDoc;
  checked: Checked;
  editor: ProofEditor;
  /** The line someone is still writing: it isn't wrong yet. */
  typing: number | null;
  firstOrder: boolean;
  /** A premise is changed where the argument is. Without it the premises are fixed. */
  onPremise?: (index: number) => void;
  /** What goes under a line, such as what is wrong with it. */
  below?: (line: number) => ReactNode;
  root: RefObject<HTMLDivElement | null>;
}) {
  const { change } = useStore();
  const { lines, verdicts, scopes } = checked;
  const { at, first } = editor;
  const cited = new Set<number>();
  const own = at && at.line >= first ? lines[at.line] : undefined;
  const cites = own ? readCites(own.cites) : [];
  if (!("unreadable" in cites))
    for (const cite of cites) {
      if ("line" in cite) cited.add(cite.line - 1);
      else for (let i = cite.from - 1; i < cite.to; i++) cited.add(i);
    }

  /** What citing a line means for the one at hand: that line, or the subproof it is in. */
  const citeOf = (line: number): Cite | null => {
    if (!at || at.line < first || lines[at.line]?.rule === "AS") return null;
    if (canUse(scopes, line, at.line)) return { line: line + 1 };
    const start = scopes[line].find((own) => canUseSubproof(scopes, own, at.line));
    return start === undefined
      ? null
      : { from: start + 1, to: endOf(scopes, start) + 1 };
  };
  const cite = (line: number) => {
    const found = citeOf(line);
    if (!found || !at || "unreadable" in cites) return;
    const text = writeCite(found);
    const all = cites.map(writeCite);
    const next = all.includes(text)
      ? all.filter((one) => one !== text)
      : [...all, text];
    change(changeLine(doc, at.line, { cites: next.join(", ") }));
  };

  return (
    <div className="proof" ref={root}>
      {lines.map((line, i) => {
        const after = lines[i + 1];
        const isPremise = line.rule === "PR";
        const starts =
          line.rule === "AS" || (isPremise && after?.rule !== "PR")
            ? "starts"
            : undefined;
        const bars = Array.from({ length: line.depth + 1 }, (_, depth) => ({
          opens: depth === 0 ? i === 0 : depth === line.depth && line.rule === "AS",
          ends:
            !after ||
            after.depth < depth ||
            (after.depth === depth && depth > 0 && after.rule === "AS"),
        }));
        const verdict =
          i === typing && verdicts[i].is === "bad"
            ? ({ is: "open" } as const)
            : verdicts[i];
        const note = below?.(i);
        const target = at && at.line !== i ? citeOf(i) : null;
        return (
          <div key={i} role="group" aria-label={t("Line {line}", { line: i + 1 })}>
            <div
              className="proof-line"
              data-line={i}
              data-is={verdict.is}
              data-cited={cited.has(i) || undefined}
              data-here={at?.line === i || undefined}
              data-starts={starts}
              onContextMenu={(event) => {
                if (isPremise || (event.target as Element).closest("input:focus"))
                  return;
                openContextMenu(event, [
                  {
                    label: t("Add a line below"),
                    onSelect: () => {
                      const { doc: next, at: line } = addLine(doc, i);
                      change(next);
                      editor.go({ line, part: "formula" });
                    },
                  },
                  {
                    label: t("Remove line {line}", { line: i + 1 }),
                    onSelect: () => editor.remove(i),
                  },
                ]);
              }}
            >
              <button
                type="button"
                className="proof-number"
                tabIndex={-1}
                disabled={!target}
                title={
                  target
                    ? t("Follow from {lines}", { lines: writeCite(target) })
                    : undefined
                }
                aria-label={t("Line {line}", { line: i + 1 })}
                onPointerDown={(event) => event.preventDefault()}
                onClick={() => cite(i)}
              >
                {i + 1}
              </button>
              {bars.map(({ opens, ends }, depth) => (
                <span
                  key={depth}
                  className="proof-bar"
                  data-opens={opens || undefined}
                  data-ends={(ends && !note) || undefined}
                />
              ))}
              {isPremise && !onPremise ? (
                <span className="proof-formula is-premise">
                  <Formula text={line.text} />
                </span>
              ) : isPremise ? (
                <button
                  type="button"
                  className="proof-formula is-premise"
                  title={t("Change this premise")}
                  onClick={() => onPremise?.(i)}
                >
                  <Formula text={line.text} />
                </button>
              ) : (
                <LineFields
                  doc={doc}
                  line={i}
                  editor={editor}
                  wrong={verdict.is === "bad" ? wrongPart(verdict.problem.why) : null}
                  firstOrder={firstOrder}
                  count={lines.length}
                />
              )}
              {isPremise && (
                <span className="proof-reason">
                  <span className="proof-rule is-fixed">{t("Premise")}</span>
                </span>
              )}
              <span className="proof-status">
                {verdict.is === "good" ? (
                  <Check role="img" aria-label={t("Follows")} />
                ) : verdict.is === "bad" ? (
                  <X role="img" aria-label={t("Doesn’t follow")} />
                ) : null}
              </span>
            </div>
            {note && (
              <div className="proof-note">
                <span className="proof-number" />
                {bars.map(({ ends }, depth) => (
                  <span
                    key={depth}
                    className="proof-bar"
                    data-gone={ends || undefined}
                  />
                ))}
                <div>{note}</div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

const wrongPart = (why: string): Part | null =>
  why === "formula"
    ? "formula"
    : why === "unknown-rule" || why === "rule-off"
      ? "rule"
      : ["cites", "unreadable-cite", "no-line", "later", "closed"].includes(why)
        ? "cites"
        : null;

function LineFields({
  doc,
  line,
  editor,
  wrong,
  firstOrder,
  count,
}: {
  doc: ProofDoc;
  line: number;
  editor: ProofEditor;
  /** The field that can't be read or isn't right by itself. */
  wrong: Part | null;
  firstOrder: boolean;
  count: number;
}) {
  const { change } = useStore();
  const dress = useDress();
  const { text, rule, cites } = doc.lines[line - editor.first];
  const assumes = rule === "AS";
  const known = RULES.find((id) => id === rule);
  const picking = editor.at?.line === line && editor.at.part === "rule" && !assumes;
  const set = (next: { text?: string; rule?: string; cites?: string }) =>
    change(changeLine(doc, line, next), `${line}:${Object.keys(next)[0]}`);

  const keys = (part: Part) => (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    const field = event.currentTarget;
    const act = () => event.preventDefault();
    if (event.key === "Enter") {
      act();
      if (event.metaKey || event.ctrlKey) editor.assume();
      else if (event.shiftKey) editor.end();
      else editor.line();
    } else if (event.key === "ArrowUp" && line > editor.first) {
      act();
      editor.go({ line: line - 1, part });
    } else if (event.key === "ArrowDown" && line < count - 1) {
      act();
      editor.go({ line: line + 1, part });
    } else if (event.key === "Backspace" && !field.value) {
      act();
      if (part === "cites") editor.go({ line, part: "rule" });
      else if (part === "rule") editor.go({ line, part: "formula" });
      else editor.remove(line);
    } else if (event.key === "Escape") field.blur();
  };

  return (
    <>
      <span className="proof-formula" data-part="formula">
        <FormulaField
          value={text}
          label={t("Formula of line {line}", { line: line + 1 })}
          placeholder={assumes ? t("Assumption") : t("Formula")}
          invalid={wrong === "formula"}
          onFocus={() => editor.setAt({ line, part: "formula" })}
          onChange={(next) => set({ text: next })}
          onKeyDown={keys("formula")}
        />
      </span>
      <span className="proof-reason">
        {assumes ? (
          <span className="proof-rule is-fixed">{t("Assumption")}</span>
        ) : (
          <>
            <span className="proof-rule" data-part="rule">
              <input
                className="math is-upright"
                aria-label={t("Rule of line {line}", { line: line + 1 })}
                aria-invalid={wrong === "rule" || undefined}
                placeholder={t("Rule")}
                value={dress(known ? ruleName(known, doc.rules) : rule)}
                maxLength={40}
                spellCheck={false}
                autoComplete="off"
                onFocus={(event) => {
                  editor.setAt({ line, part: "rule" });
                  event.currentTarget.select();
                }}
                onChange={(event) => set({ rule: event.target.value })}
                onBlur={() => {
                  const id = ruleIn(rule, doc.rules);
                  if (id && id !== rule) set({ rule: id });
                  editor.setAt({ line, part: "formula" });
                }}
                onKeyDown={keys("rule")}
              />
              {picking && (
                <div className="rule-menu">
                  <RuleGrid
                    book={doc.rules}
                    firstOrder={firstOrder}
                    rule={ruleIn(rule, doc.rules)}
                    byKeys={false}
                    onPick={(id) => editor.setRule(line, id)}
                  />
                </div>
              )}
            </span>
            <span className="proof-cites" data-part="cites">
              <input
                aria-label={t("Lines that line {line} follows from", {
                  line: line + 1,
                })}
                aria-invalid={wrong === "cites" || undefined}
                placeholder={t("Lines")}
                value={cites}
                maxLength={80}
                spellCheck={false}
                autoComplete="off"
                onFocus={() => editor.setAt({ line, part: "cites" })}
                onChange={(event) =>
                  set({ cites: event.target.value.replace(/[-—]/g, "–") })
                }
                onKeyDown={keys("cites")}
              />
            </span>
          </>
        )}
      </span>
    </>
  );
}

/** The keys that add to a proof, as the buttons show them. */
export const KEYS = { line: "↵", assume: `${MOD}↵`, end: "⇧↵" };
