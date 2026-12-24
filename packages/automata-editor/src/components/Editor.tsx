import { t } from "@scholarkit/i18n";
import { openContextMenu, type MenuItem } from "@scholarkit/menu";
import {
  arrange,
  bendTo,
  boundsOf,
  edgeKey,
  edgesOf,
  edgePath,
  padded,
  RADIUS,
  type AutomatonDoc,
  type Edge,
  type Point,
  type State,
} from "@scholarkit/automata";
import { Circle, MousePointer2, Share2, Spline, Trash2, Undo2 } from "lucide-react";
import {
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  addState,
  changeState,
  connect,
  moveStates,
  removeStates,
  setBend,
  setEdge,
} from "../lib/edit";
import { useViewport } from "../lib/viewport";
import { Drawing, type Looks } from "./Drawing";
import { EdgeCard, StateCard } from "./ItemCards";
import { ZoomButtons } from "./ZoomButtons";

type Tool = "select" | "state" | "arrow" | "delete";

interface Selection {
  states: ReadonlySet<string>;
  edge: string | null;
  /** The card with the selection's fields takes the focus. */
  edit: boolean;
}
const NOTHING: Selection = { states: new Set(), edge: null, edit: false };

/** A drag closer than this to where it began is a click. */
const CLICK = 4;

const TOOLS: Array<{
  tool: Tool;
  name: string;
  label: string;
  key: string;
  icon: typeof Circle;
}> = [
  {
    tool: "select",
    name: t("Select"),
    label: t("Select and move"),
    key: "V",
    icon: MousePointer2,
  },
  { tool: "state", name: t("State"), label: t("Add states"), key: "S", icon: Circle },
  {
    tool: "arrow",
    name: t("Transition"),
    label: t("Draw transitions"),
    key: "T",
    icon: Spline,
  },
  { tool: "delete", name: t("Delete"), label: t("Delete"), key: "D", icon: Trash2 },
];

/** What floats over a drawing that fills the window: the words, the step and the tools. */
const FLOATING = { top: 40, right: 320, bottom: 160 };
const FLOATING_NARROW = { top: 40, right: 0, bottom: 200 };

/** An automaton to change: states to place and drag, arrows to draw between them. */
export function Editor({
  doc,
  onChange,
  looks,
  label,
  fills = false,
  onUndo,
}: {
  doc: AutomatonDoc;
  /** Changes with the same key are undone together. */
  onChange: (doc: AutomatonDoc, key?: string) => void;
  /** Where a run is. */
  looks?: Looks;
  label: string;
  /** It fills the window instead of a figure on the page. */
  fills?: boolean;
  /** Undo as one of the tools, where nothing else on the page has it. Null when there is none. */
  onUndo?: (() => void) | null;
}) {
  const [tool, setTool] = useState<Tool>("select");
  const [selection, setSelection] = useState(NOTHING);
  /** The arrow being drawn, from a state to the pointer. */
  const [drawn, setDrawn] = useState<{ from: string; to: Point } | null>(null);
  const edges = useMemo(() => edgesOf(doc), [doc]);
  const box = padded(boundsOf(doc.states, edges, doc.start));
  const {
    ref,
    view,
    size,
    at: under,
    fit,
    zoom,
    pan,
  } = useViewport(box, {
    keep: true,
    buttons: fills === undefined ? undefined : "top",
    inset: !fills ? undefined : window.innerWidth > 900 ? FLOATING : FLOATING_NARROW,
  });
  const { x, y, k } = view;
  const drags = useRef(0);
  /** With the arrow tool, a click on one state and then on another connects them too. */
  const [from, setFrom] = useState<string | null>(null);

  const byId = new Map(doc.states.map((state) => [state.id, state]));
  const picked = new Set(
    [...selection.states, selection.edge ?? ""].filter(
      (key) => byId.has(key) || edges.some((edge) => edge.key === key),
    ),
  );
  if (from !== null) picked.add(from);
  const one = selection.states.size === 1 ? byId.get([...selection.states][0]) : null;
  const edge = edges.find(({ key }) => key === selection.edge);

  const pick = (id: string, edit = false) =>
    setSelection({ states: new Set([id]), edge: null, edit });
  const pickEdge = (key: string, edit = false) =>
    setSelection({ states: new Set(), edge: key, edit });
  const place = (at: Point) => {
    const { doc: next, id } = addState(doc, at);
    onChange(next);
    pick(id);
  };
  const join = (a: string, b: string) => {
    onChange(connect(doc, a, b));
    pickEdge(edgeKey(a, b), true);
    setFrom(null);
  };
  const remove = (states: Iterable<string>, key: string | null) => {
    let next = removeStates(doc, states);
    if (key) next = setEdge(next, key, []);
    onChange(next);
    setSelection(NOTHING);
  };
  const tidy = () => {
    const next = arrange(doc);
    onChange(next);
    fit(padded(boundsOf(next.states, edgesOf(next), next.start)));
  };

  /** Follows the pointer until it lets go. */
  const follow = (
    event: ReactPointerEvent,
    move: (at: Point, dx: number, dy: number) => void,
    done: (moved: boolean, at: Point, over: string | undefined) => void,
  ) => {
    const start = under(event);
    const [cx, cy, id] = [event.clientX, event.clientY, event.pointerId];
    let moved = false;
    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      if (!moved && Math.hypot(e.clientX - cx, e.clientY - cy) < CLICK) return;
      moved = true;
      const at = under(e);
      move(at, at.x - start.x, at.y - start.y);
    };
    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      const at = under(e);
      done(moved && e.type === "pointerup", at, stateAt(doc.states, at));
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const draw = (event: ReactPointerEvent, start: string) =>
    follow(
      event,
      (to) => setDrawn({ from: start, to }),
      (moved, at, over) => {
        setDrawn(null);
        if (moved && over) join(start, over);
        else if (moved) {
          // Let go on nothing: a new state there, with the arrow to it.
          const { doc: next, id } = addState(doc, at);
          onChange(connect(next, start, id));
          pickEdge(edgeKey(start, id), true);
        } else if (from !== null) join(from, start);
        else setFrom(start);
      },
    );

  const onPointerDown = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (event.button === 1) return pan(event);
    if (event.button !== 0) return;
    const target = event.target as Element;
    const id = target.closest("[data-state]")?.getAttribute("data-state");
    const key = target.closest("[data-edge]")?.getAttribute("data-edge");
    const handle = target.closest("[data-handle]");
    // A press leaves the field someone was typing in, as anywhere else.
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();

    if (handle && one) return draw(event, one.id);
    if (tool === "arrow" && id) return draw(event, id);
    if (tool === "delete" && (id || key)) return remove(id ? [id] : [], key ?? null);
    if (tool === "state" && !id && !key) return place(under(event));

    if (id) {
      const several = event.shiftKey || event.metaKey || event.ctrlKey;
      const next = new Set(selection.states);
      if (several && next.has(id)) next.delete(id);
      else if (several) next.add(id);
      else if (!next.has(id)) {
        next.clear();
        next.add(id);
      }
      setSelection({ states: next, edge: null, edit: false });
      const starts = new Map(
        doc.states.filter((state) => next.has(state.id)).map((s) => [s.id, s]),
      );
      const undoKey = `drag-${++drags.current}`;
      return follow(
        event,
        (_, dx, dy) => onChange(moveStates(doc, starts, dx, dy), undoKey),
        (moved) => {
          if (!moved && !several) pick(id);
        },
      );
    }
    if (key) {
      const own = edges.find((other) => other.key === key);
      const [a, b] = [byId.get(own?.from ?? ""), byId.get(own?.to ?? "")];
      if (!own || !a || !b) return;
      pickEdge(key);
      const undoKey = `drag-${++drags.current}`;
      return follow(
        event,
        (at) => onChange(setBend(doc, key, bendTo(a, b, at)), undoKey),
        () => undefined,
      );
    }
    setSelection(NOTHING);
    setFrom(null);
    pan(event);
  };

  const onDoubleClick = (event: React.MouseEvent) => {
    if (tool !== "select") return;
    const target = event.target as Element;
    const id = target.closest("[data-state]")?.getAttribute("data-state");
    const key = target.closest("[data-edge]")?.getAttribute("data-edge");
    if (id) pick(id, true);
    else if (key) pickEdge(key, true);
    else place(under(event));
  };

  const onKeyDown = (event: ReactKeyboardEvent) => {
    const target = event.target as Element;
    if (target.closest("input, textarea, [role=listbox], .item-card")) return;
    const focused = {
      state: target.closest("[data-state]")?.getAttribute("data-state") ?? null,
      edge: target.closest("[data-edge]")?.getAttribute("data-edge") ?? null,
    };
    const states = focused.state
      ? new Set([focused.state, ...selection.states])
      : selection.states;
    const key = focused.edge ?? selection.edge;
    const press = event.key;
    if (event.metaKey || event.ctrlKey) {
      if (press.toLowerCase() === "a") {
        event.preventDefault();
        setSelection({
          states: new Set(doc.states.map((state) => state.id)),
          edge: null,
          edit: false,
        });
      }
      return;
    }
    const step = event.shiftKey ? 50 : 10;
    const by = {
      ArrowLeft: [-step, 0],
      ArrowRight: [step, 0],
      ArrowUp: [0, -step],
      ArrowDown: [0, step],
    }[press];
    if (by && states.size) {
      event.preventDefault();
      const starts = new Map(
        doc.states.filter((state) => states.has(state.id)).map((s) => [s.id, s]),
      );
      onChange(moveStates(doc, starts, by[0], by[1]), "nudge");
    } else if ((press === "Delete" || press === "Backspace") && (states.size || key)) {
      event.preventDefault();
      remove(states, key);
    } else if (press === "Enter" || press === "F2" || press === " ") {
      if (focused.state ?? one) {
        event.preventDefault();
        pick(focused.state ?? one!.id, true);
      } else if (key) {
        event.preventDefault();
        pickEdge(key, true);
      }
    } else if (press === "Escape") {
      setSelection(NOTHING);
      setFrom(null);
      setTool("select");
    } else {
      const found = TOOLS.find(({ key: own }) => own === press.toUpperCase());
      if (found) setTool(found.tool);
    }
  };

  const menuFor = (event: React.MouseEvent): MenuItem[] => {
    const target = event.target as Element;
    const id = target.closest("[data-state]")?.getAttribute("data-state");
    const key = target.closest("[data-edge]")?.getAttribute("data-edge");
    const state = byId.get(id ?? "");
    if (state) {
      pick(state.id);
      return [
        { label: t("Rename"), onSelect: () => pick(state.id, true) },
        {
          label: t("Start state"),
          checked: doc.start === state.id,
          onSelect: () => onChange({ ...doc, start: state.id }),
        },
        {
          label: t("Accepting state"),
          checked: state.accept === true,
          onSelect: () => onChange(changeState(doc, state.id, toggled(state))),
        },
        {
          label: t("Add a transition to itself"),
          onSelect: () => join(state.id, state.id),
        },
        "separator",
        {
          label: t("Delete"),
          destructive: true,
          onSelect: () => remove([state.id], null),
        },
      ];
    }
    if (key) {
      pickEdge(key);
      return [
        { label: t("Change symbols"), onSelect: () => pickEdge(key, true) },
        {
          label: t("Reset its curve"),
          disabled: doc.bends?.[key] === undefined,
          onSelect: () => onChange(setBend(doc, key)),
        },
        "separator",
        { label: t("Delete"), destructive: true, onSelect: () => remove([], key) },
      ];
    }
    const at = under(event);
    return [
      { label: t("Add a state here"), onSelect: () => place(at) },
      { label: t("Arrange the states"), disabled: !doc.states.length, onSelect: tidy },
      { label: t("Fit the drawing"), onSelect: () => fit(box) },
    ];
  };

  const onScreen = (at: Point): Point => ({ x: at.x * k + x, y: at.y * k + y });
  const source = drawn && byId.get(drawn.from);

  return (
    <div className="editor" data-tool={tool} onKeyDown={onKeyDown}>
      <div className="dock" role="toolbar" aria-label={t("Drawing tools")}>
        {TOOLS.map(({ tool: own, name, label: what, key, icon: Icon }) => (
          <button
            key={own}
            type="button"
            aria-pressed={tool === own}
            title={`${what} (${key})`}
            onClick={() => {
              setTool(own);
              setFrom(null);
            }}
          >
            <Icon aria-hidden />
            <span>{name}</span>
          </button>
        ))}
        <hr />
        <button
          type="button"
          title={t("Arrange the states")}
          disabled={!doc.states.length}
          onClick={tidy}
        >
          <Share2 aria-hidden />
          <span>{t("Arrange")}</span>
        </button>
        {onUndo !== undefined && (
          <button
            type="button"
            title={t("Undo")}
            disabled={!onUndo}
            onClick={() => onUndo?.()}
          >
            <Undo2 aria-hidden />
            <span>{t("Undo")}</span>
          </button>
        )}
      </div>
      <svg
        ref={ref}
        className="drawing"
        role="application"
        aria-label={label}
        tabIndex={0}
        onPointerDown={onPointerDown}
        onDoubleClick={onDoubleClick}
        onContextMenu={(event) => openContextMenu(event, menuFor(event))}
        style={{
          backgroundPosition: `${x}px ${y}px`,
          backgroundSize: `${24 * k}px ${24 * k}px`,
        }}
      >
        <g transform={`translate(${x} ${y}) scale(${k})`}>
          <Drawing
            states={doc.states}
            edges={edges}
            start={doc.start}
            looks={{ ...looks, picked }}
            handlers={{
              stateName: (state) => stateName(doc, state),
              edgeName: (own) => edgeName(byId, own),
            }}
          >
            {one && tool === "select" && !drawn && (
              <circle
                className="handle"
                data-handle
                cx={one.x + (RADIUS + 13) * Math.SQRT1_2}
                cy={one.y - (RADIUS + 13) * Math.SQRT1_2}
                r={7}
                data-tooltip={t("Drag to draw a transition")}
              />
            )}
            {drawn && source && (
              <path className="edge-new" d={preview(source, drawn.to, doc.states)} />
            )}
          </Drawing>
        </g>
      </svg>
      {!doc.states.length && (
        <p className="canvas-hint">
          {t(
            "Double-click to add a state. Then drag from its dot to draw a transition.",
          )}
        </p>
      )}
      {from !== null && (
        <p className="canvas-hint is-low">
          {t("Now click the state the transition goes to.")}
        </p>
      )}
      {one && !drawn && tool !== "delete" && (
        <StateCard
          key={`${one.id}${selection.edit}`}
          doc={doc}
          state={one}
          at={onScreen(one)}
          reach={(RADIUS + 26) * k}
          room={size}
          focus={selection.edit}
          onChange={onChange}
          onDelete={() => remove([one.id], null)}
          onClose={() => setSelection(NOTHING)}
        />
      )}
      {edge && !drawn && (
        <EdgeCard
          key={`${edge.key}${selection.edit}`}
          doc={doc}
          edge={edge}
          at={onScreen(edge.label)}
          reach={(edge.lines.length * 9 + 10) * k}
          room={size}
          focus={selection.edit}
          onChange={onChange}
          onDelete={() => remove([], edge.key)}
          onClose={() => setSelection(NOTHING)}
        />
      )}
      <ZoomButtons onZoom={zoom} onFit={() => fit(box)} />
    </div>
  );
}

const toggled = (state: State): Partial<State> => ({ accept: !state.accept });

const stateAt = (states: readonly State[], { x, y }: Point) =>
  states.findLast((state) => Math.hypot(state.x - x, state.y - y) <= RADIUS + 6)?.id;

/** The arrow being drawn: to the pointer, or around when it is over the state itself. */
function preview(source: State, to: Point, states: readonly State[]): string {
  if (stateAt(states, to) === source.id)
    return edgePath(
      edgesOf({
        kind: "fa",
        id: "",
        name: "",
        words: [],
        states: [source],
        start: null,
        transitions: [{ from: source.id, to: source.id, read: "" }],
      })[0],
    );
  const length = Math.hypot(to.x - source.x, to.y - source.y) || 1;
  const x = source.x + ((to.x - source.x) / length) * RADIUS;
  const y = source.y + ((to.y - source.y) / length) * RADIUS;
  return `M${x} ${y}L${to.x} ${to.y}`;
}

function stateName(doc: AutomatonDoc, state: State): string {
  const what = [
    ...(state.id === doc.start ? [t("start state")] : []),
    ...(state.accept ? [t("accepting state")] : []),
  ];
  return [t("State {name}", { name: state.name }), ...what].join(", ");
}

const edgeName = (byId: ReadonlyMap<string, State>, edge: Edge) =>
  t("Transition from {from} to {to}: {symbols}", {
    from: byId.get(edge.from)?.name ?? "",
    to: byId.get(edge.to)?.name ?? "",
    symbols: edge.lines.join("; "),
  });
