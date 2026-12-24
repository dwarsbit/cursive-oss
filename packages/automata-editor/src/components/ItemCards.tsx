import { t } from "@scholarkit/i18n";
import { Select } from "@scholarkit/editor/components/Select";
import {
  BLANK,
  EPSILON,
  readCell,
  readOne,
  readStack,
  readSymbols,
  writeSymbols,
  type AutomatonDoc,
  type Edge,
  type FaTransition,
  type Move,
  type PdaTransition,
  type Point,
  type State,
  type TmTransition,
} from "@scholarkit/automata";
import { ArrowRight, CircleDot, Plus, Trash2, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  changeState,
  edgeTransitions,
  freshTransition,
  setEdge,
  type Transition,
} from "../lib/edit";
import { IconButton } from "@scholarkit/small-app";

interface Placed {
  at: Point;
  /** How far from there the card stays, up or down. */
  reach: number;
  room: { width: number; height: number };
}

interface CardProps extends Placed {
  doc: AutomatonDoc;
  /** The first field takes the focus. */
  focus: boolean;
  onChange: (doc: AutomatonDoc, key?: string) => void;
  onDelete: () => void;
  onClose: () => void;
}

/** A card with the fields of what is selected, over it or under it. */
function Card({
  at,
  reach,
  room,
  label,
  focus,
  onClose,
  children,
}: Placed & {
  label: string;
  focus: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const card = ref.current;
    if (!card) return;
    const measure = new ResizeObserver(() =>
      setSize({ width: card.offsetWidth, height: card.offsetHeight }),
    );
    measure.observe(card);
    if (focus) {
      const field = card.querySelector("input");
      field?.focus();
      field?.select();
    }
    return () => measure.disconnect();
  }, [focus]);
  const above = at.y - reach - size.height;
  const top = above >= 8 ? above : at.y + reach;
  const keep = (value: number, most: number) => Math.max(8, Math.min(value, most - 8));
  return (
    <div
      ref={ref}
      role="group"
      aria-label={label}
      className="item-card"
      style={{
        left: keep(at.x - size.width / 2, room.width - size.width),
        top: keep(top, room.height - size.height),
        // Not hidden: a hidden field can't take the focus.
        opacity: size.width ? 1 : 0,
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" && !(event.key === "Enter" && isField(event.target)))
          return;
        event.stopPropagation();
        onClose();
      }}
    >
      {children}
    </div>
  );
}

const isField = (target: EventTarget) => target instanceof HTMLInputElement;

export function StateCard({
  state,
  doc,
  onChange,
  onDelete,
  ...card
}: CardProps & { state: State }) {
  return (
    <Card {...card} label={t("State {name}", { name: state.name })}>
      <input
        className="field math is-name"
        aria-label={t("Name")}
        value={state.name}
        maxLength={40}
        onChange={(event) =>
          onChange(
            changeState(doc, state.id, { name: event.target.value }),
            `name-${state.id}`,
          )
        }
      />
      <Toggle
        on={doc.start === state.id}
        onClick={() =>
          onChange({ ...doc, start: doc.start === state.id ? null : state.id })
        }
      >
        <ArrowRight aria-hidden />
        {t("Start")}
      </Toggle>
      <Toggle
        on={state.accept === true}
        onClick={() => onChange(changeState(doc, state.id, { accept: !state.accept }))}
      >
        <CircleDot aria-hidden />
        {t("Accepting")}
      </Toggle>
      <IconButton label={t("Delete")} onClick={onDelete}>
        <Trash2 aria-hidden />
      </IconButton>
    </Card>
  );
}

function Toggle({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button type="button" className="toggle" aria-pressed={on} onClick={onClick}>
      {children}
    </button>
  );
}

export function EdgeCard({
  edge,
  doc,
  onChange,
  onDelete,
  ...card
}: CardProps & { edge: Edge }) {
  const own = edgeTransitions(doc, edge.key);
  const set = (next: Transition[], key?: string) =>
    onChange(setEdge(doc, edge.key, next), key && `${key}-${edge.key}`);
  const ends = { from: edge.from, to: edge.to };
  const change = (index: number, next: Transition, field: string) =>
    set(
      own.map((old, i) => (i === index ? next : old)),
      `${field}-${index}`,
    );

  if (doc.kind === "fa")
    return (
      <Card {...card} label={t("Transition")}>
        <SymbolsField
          read={(own as FaTransition[]).map(({ read }) => read)}
          onChange={(read) =>
            set(
              read.map((symbol) => ({ ...ends, read: symbol })),
              "symbols",
            )
          }
        />
        <IconButton label={t("Delete")} onClick={onDelete}>
          <Trash2 aria-hidden />
        </IconButton>
      </Card>
    );

  return (
    <Card {...card} label={t("Transition")}>
      <div className="grid gap-1.5">
        {own.map((transition, index) => (
          <div key={index} className="flex items-center gap-2">
            {"tapes" in transition ? (
              <TmFields
                transition={transition}
                onChange={(next, field) => change(index, next, field)}
              />
            ) : (
              <PdaFields
                transition={transition as PdaTransition}
                onChange={(next, field) => change(index, next, field)}
              />
            )}
            <IconButton
              label={own.length > 1 ? t("Remove") : t("Delete")}
              onClick={() =>
                own.length > 1 ? set(own.filter((_, i) => i !== index)) : onDelete()
              }
            >
              {own.length > 1 ? <X aria-hidden /> : <Trash2 aria-hidden />}
            </IconButton>
          </div>
        ))}
        <button
          type="button"
          className="toggle justify-self-start"
          onClick={() => set([...own, freshTransition(doc, edge.from, edge.to)])}
        >
          <Plus aria-hidden />
          {t("Add another")}
        </button>
      </div>
    </Card>
  );
}

/** What a finite automaton reads on an arrow: kept as it was typed while the field is open. */
function SymbolsField({
  read,
  onChange,
}: {
  read: string[];
  onChange: (read: string[]) => void;
}) {
  const [text, setText] = useState(() =>
    read.length === 1 && read[0] === "" ? "" : writeSymbols(read),
  );
  const set = (next: string) => {
    setText(next);
    onChange(readSymbols(next));
  };
  const field = useRef<HTMLInputElement>(null);
  return (
    <label className="item-symbols">
      <span>{t("On")}</span>
      <input
        ref={field}
        className="field math"
        value={text}
        placeholder={EPSILON}
        title={t("Symbols, such as 0, 1 or [a-z]. Leave it empty for ε.")}
        spellCheck={false}
        autoCapitalize="none"
        onChange={(event) => set(event.target.value)}
      />
      <button
        type="button"
        className="toggle math"
        aria-label={t("Insert the empty word")}
        title={t("Insert the empty word")}
        onClick={() => {
          if (!read.includes(""))
            set([text.trim(), EPSILON].filter(Boolean).join(", "));
          field.current?.focus();
        }}
      >
        {EPSILON}
      </button>
    </label>
  );
}

function SmallField({
  label,
  value,
  placeholder,
  wide,
  onChange,
}: {
  label: string;
  value: string;
  placeholder: string;
  wide?: boolean;
  onChange: (text: string) => void;
}) {
  return (
    <label className="flex items-center gap-1.5">
      <span>{label}</span>
      <input
        className={`field math text-center ${wide ? "w-14" : "w-9"}`}
        value={value}
        placeholder={placeholder}
        spellCheck={false}
        autoCapitalize="none"
        onFocus={(event) => event.target.select()}
        onChange={(event) => onChange(event.target.value)}
      />
    </label>
  );
}

function PdaFields({
  transition,
  onChange,
}: {
  transition: PdaTransition;
  onChange: (next: PdaTransition, field: string) => void;
}) {
  return (
    <>
      <SmallField
        label={t("Read")}
        value={transition.read}
        placeholder={EPSILON}
        onChange={(text) => onChange({ ...transition, read: readOne(text) }, "read")}
      />
      <SmallField
        label={t("Pop")}
        value={transition.pop}
        placeholder={EPSILON}
        wide
        onChange={(text) => onChange({ ...transition, pop: readStack(text) }, "pop")}
      />
      <SmallField
        label={t("Push")}
        value={transition.push}
        placeholder={EPSILON}
        wide
        onChange={(text) => onChange({ ...transition, push: readStack(text) }, "push")}
      />
    </>
  );
}

const MOVES: Array<{ value: Move; label: string }> = [
  { value: "L", label: t("Left") },
  { value: "R", label: t("Right") },
  { value: "S", label: t("Stay") },
];

function TmFields({
  transition,
  onChange,
}: {
  transition: TmTransition;
  onChange: (next: TmTransition, field: string) => void;
}) {
  return (
    <div className="grid gap-1.5">
      {transition.tapes.map((tape, i) => {
        const set = (next: Partial<typeof tape>, field: string) =>
          onChange(
            {
              ...transition,
              tapes: transition.tapes.map((old, j) =>
                i === j ? { ...old, ...next } : old,
              ),
            },
            `${field}-${i}`,
          );
        return (
          <div key={i} className="flex items-center gap-2">
            {transition.tapes.length > 1 && (
              <span className="text-muted-foreground">
                {t("Tape {number}", { number: i + 1 })}
              </span>
            )}
            <SmallField
              label={t("Read")}
              value={tape.read === BLANK ? "" : tape.read}
              placeholder={BLANK}
              onChange={(text) => set({ read: readCell(text, true) }, "read")}
            />
            <SmallField
              label={t("Write")}
              value={tape.write === BLANK ? "" : tape.write}
              placeholder={BLANK}
              onChange={(text) => set({ write: readCell(text) }, "write")}
            />
            <Select
              className="w-20"
              aria-label={t("Move")}
              value={tape.move}
              options={MOVES}
              onChange={(move) => set({ move }, "move")}
            />
          </div>
        );
      })}
    </div>
  );
}
