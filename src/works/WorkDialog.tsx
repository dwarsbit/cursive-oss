import { t } from "@scholarkit/i18n";
import { showMenu } from "@scholarkit/menu";
import {
  createShelf,
  historyKey,
  IconButton,
  isSaveKey,
  MOD,
  SHIFT_MOD,
  Toaster,
} from "@scholarkit/small-app";
import { ChevronDown, ChevronLeft, Redo2, Undo2 } from "lucide-react";
import {
  useEffect,
  useId,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import type { AnyDoc, Part, WorkKit } from "./kit";

/** A picture to keep. */
export interface Picture {
  svg: string;
  name: string;
  /** It is the one the dialog was opened for, rather than a new one made from it. */
  first: boolean;
}

export interface WorkDialogProps {
  /** Null while it loads. */
  kit: WorkKit | null;
  /** The picture to change, or null for something new. */
  source: string | null;
  /** What to start with; without it the page with everything there is to start with shows. */
  kind?: string;
  /** Someone else who has the same picture open: the last to save would win. */
  editing: string | null;
  /** Keeps the pictures. The dialog closes when they are kept, and shows why when they aren't. */
  onSave: (pictures: Picture[]) => Promise<void>;
  onClose: () => void;
}

/** What the dialog's keys do: its content says. */
interface Keys {
  cancel: () => void;
  save?: () => void;
  history?: (what: "undo" | "redo") => void;
  inFields?: boolean;
  drop?: (files: File[]) => void;
}

/** Automata or Logic over the page, with Add to page (or Save) and Cancel around it. */
export function WorkDialog({ kit, onClose, ...props }: WorkDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const keysRef = useRef<Keys>({ cancel: onClose });
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    if (!element || element.open) return;
    if (typeof element.showModal === "function") element.showModal();
    else element.setAttribute("open", "");
    // Not on its first button: the reader starts with the work itself.
    element.focus();
  }, []);

  return (
    <dialog
      ref={dialog}
      className="sk-diagram work-dialog"
      aria-labelledby={titleId}
      tabIndex={-1}
      onCancel={(event) => {
        // One from a dialog inside this one is its own.
        if (event.target !== event.currentTarget) return;
        event.preventDefault();
        keysRef.current.cancel();
      }}
      // Keys typed here are the dialog's, not the page's behind it.
      onKeyDown={(event) => {
        event.stopPropagation();
        const target = event.target as HTMLElement;
        if (target.closest("dialog") !== event.currentTarget) return;
        const { save, history, inFields } = keysRef.current;
        const what = history && historyKey(event.nativeEvent, inFields);
        if (isSaveKey(event.nativeEvent)) {
          event.preventDefault();
          save?.();
        } else if (what) {
          event.preventDefault();
          history(what);
        } else if (event.key === "Escape" && target.closest(".work-stage")) {
          // First out of the field or the drawing; once more leaves the dialog.
          event.preventDefault();
          event.currentTarget.focus();
        }
      }}
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes("Files")) event.preventDefault();
      }}
      onDrop={(event) => {
        const files = [...event.dataTransfer.files];
        if (!files.length) return;
        // Never the browser's own answer, which leaves the page.
        event.preventDefault();
        keysRef.current.drop?.(files);
      }}
    >
      {kit ? (
        <Work
          kit={kit}
          titleId={titleId}
          keysRef={keysRef}
          onClose={onClose}
          {...props}
        />
      ) : (
        <>
          <Bar title={props.source === null ? t("New") : t("Edit")} titleId={titleId}>
            <CancelButton onClick={onClose} />
          </Bar>
          <p className="sk-diagram-wait">{t("Opening…")}</p>
        </>
      )}
    </dialog>
  );
}

function Bar({
  title,
  titleId,
  before,
  middle,
  note,
  children,
}: {
  title: string;
  titleId: string;
  before?: ReactNode;
  middle?: ReactNode;
  note?: string | null;
  /** The buttons at the end. */
  children: ReactNode;
}) {
  return (
    <header className="sk-diagram-bar">
      {before}
      <h2 id={titleId} className="sk-diagram-title">
        {title}
      </h2>
      {middle}
      <div className="sk-diagram-note" role="status">
        {note}
      </div>
      {children}
    </header>
  );
}

const CancelButton = ({ onClick }: { onClick: () => void }) => (
  <button type="button" className="sk-diagram-button" onClick={onClick}>
    {t("Cancel")}
  </button>
);

type WorkProps = Omit<WorkDialogProps, "kit"> & {
  kit: WorkKit;
  titleId: string;
  keysRef: RefObject<Keys>;
};

function Work(props: WorkProps) {
  const { kit, source, kind } = props;
  // The documents are only in the dialog: what is kept is on the page.
  const [{ shelf, part }] = useState(() => {
    const shelf = createShelf<AnyDoc>({ read: kit.read });
    const found = source === null ? null : kit.open(source);
    const doc = found?.doc ?? (kind ? kit.make(kind) : null);
    if (doc) shelf.add(doc);
    return { shelf, part: found?.part ?? null };
  });
  const { docs, open } = shelf.useShelf();
  const at = docs.findIndex(({ id }) => id === open);

  return (
    <kit.Store store={shelf}>
      {at < 0 ? (
        <Start {...props} add={shelf.add} />
      ) : (
        <Opened {...props} shelf={shelf} docs={docs} at={at} savedPart={part} />
      )}
    </kit.Store>
  );
}

/** Everything there is to start with. */
function Start({
  kit,
  titleId,
  keysRef,
  add,
  onClose,
}: WorkProps & { add: (doc: AnyDoc) => void }) {
  useImperativeHandle(keysRef, () => ({
    cancel: onClose,
    drop: (files) => void kit.drop(files[0], add),
  }));
  return (
    <>
      <Bar title={t("New")} titleId={titleId}>
        <CancelButton onClick={onClose} />
      </Bar>
      <div className={`work-stage sk-app ${kit.className}`}>
        <kit.Start />
        <Toaster />
      </div>
    </>
  );
}

/** The document on screen, which can be one that was made from the first. */
function Opened({
  kit,
  source,
  kind,
  editing,
  titleId,
  keysRef,
  shelf,
  docs,
  at,
  savedPart,
  onSave,
  onClose,
}: WorkProps & {
  shelf: ReturnType<typeof createShelf<AnyDoc>>;
  docs: AnyDoc[];
  at: number;
  savedPart: string | null;
}) {
  const doc = docs[at];
  const first = docs[0];
  const isNew = source === null;
  // A page of steps that led to a new document isn't worth a picture of its own.
  const both = doc !== first && !(isNew && kit.isStep(first));

  const [views, setViews] = useState<Readonly<Record<string, string>>>({});
  const { all, now: view } = kit.views(doc, views[doc.id] ?? null);
  const look = (next: string) => setViews({ ...views, [doc.id]: next });
  /** Which picture of a document goes on the page, by the document's id. */
  const [chosen, setChosen] = useState<Readonly<Record<string, string>>>(() =>
    savedPart ? { [first.id]: savedPart } : {},
  );
  const [saving, setSaving] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const partIn = (parts: Part[], of: AnyDoc): Part | undefined =>
    parts.find(({ id }) => id === chosen[of.id]) ??
    // Someone who looks at the tree means the tree.
    (of === doc ? parts.find(({ id }) => id === view) : undefined) ??
    parts[0];
  const parts = kit.useParts(doc);
  const part = partIn(parts, doc);
  const changed = docs.length > 1 || docs.some(({ id }) => shelf.canUndo(id));

  const save = async () => {
    if (!part || saving) return;
    setSaving(true);
    setLeaving(false);
    setProblem(null);
    try {
      const before = both ? partIn(kit.partsOf(first), first) : undefined;
      const picture = async (own: Part, of: AnyDoc): Promise<Picture> => ({
        svg: await own.file(),
        name: of.name.trim() || t("Untitled"),
        first: of === first,
      });
      await onSave([
        // One that didn't change stays as it is.
        ...(before && (isNew || shelf.canUndo(first.id))
          ? [await picture(before, first)]
          : []),
        await picture(part, doc),
      ]);
      onClose();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
      setSaving(false);
    }
  };
  const cancel = () => {
    if (saving) return;
    if (changed) setLeaving(true);
    else onClose();
  };
  useImperativeHandle(keysRef, () => ({
    cancel,
    save: () => void save(),
    history: (what) => shelf[what](doc.id),
    inFields: kit.undoInFields,
  }));

  // Closing the window would lose the changes.
  useEffect(() => {
    if (!changed) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed]);

  const titles = kit.titles(doc);
  const before = docs[at - 1];
  // Back to everything there is to start with, until there is work to lose.
  const back = before
    ? { label: before.name || t("Untitled"), run: () => shelf.show(before.id) }
    : isNew && !kind && !changed
      ? { label: t("New"), run: () => shelf.close(doc.id) }
      : null;
  const note =
    problem ??
    (both
      ? t("Goes under “{name}” on the page.", { name: first.name || t("Untitled") })
      : editing &&
        t(
          "{name} is editing this too. The last one to save replaces the other’s changes.",
          { name: editing },
        ));

  return (
    <>
      <Bar
        title={isNew || doc !== first ? titles.made : titles.edited}
        titleId={titleId}
        before={
          back && (
            <button
              type="button"
              className="work-back"
              title={t("Back to {name}", { name: back.label })}
              onClick={back.run}
            >
              <ChevronLeft aria-hidden />
              <span>{back.label}</span>
            </button>
          )
        }
        middle={
          all.length > 0 && (
            <div className="work-views sk-app">
              <div className="segments" role="group" aria-label={t("View")}>
                {all.map(({ id, name }) => (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={id === view}
                    onClick={() => look(id)}
                  >
                    {name}
                  </button>
                ))}
              </div>
            </div>
          )
        }
        note={leaving ? t("Discard your changes?") : note}
      >
        {leaving ? (
          <>
            <button
              type="button"
              className="sk-diagram-button"
              autoFocus
              onClick={() => setLeaving(false)}
            >
              {t("Keep editing")}
            </button>
            <button
              type="button"
              className="sk-diagram-button sk-diagram-danger"
              onClick={onClose}
            >
              {t("Discard")}
            </button>
          </>
        ) : (
          <>
            <div className="work-history sk-app">
              <IconButton
                label={t("Undo")}
                shortcut={`${MOD}Z`}
                disabled={!shelf.canUndo(doc.id)}
                onClick={() => shelf.undo(doc.id)}
              >
                <Undo2 aria-hidden />
              </IconButton>
              <IconButton
                label={t("Redo")}
                shortcut={`${SHIFT_MOD}Z`}
                disabled={!shelf.canRedo(doc.id)}
                onClick={() => shelf.redo(doc.id)}
              >
                <Redo2 aria-hidden />
              </IconButton>
            </div>
            <CancelButton onClick={cancel} />
            <div className="work-save">
              <button
                type="button"
                className="sk-diagram-button sk-diagram-primary"
                disabled={!part || saving}
                title={
                  part ? undefined : t("There is nothing to show on the page yet.")
                }
                onClick={() => void save()}
              >
                {saving
                  ? t("Saving…")
                  : isNew || doc !== first
                    ? t("Add to page")
                    : t("Save")}
              </button>
              {part && parts.length > 1 && (
                <button
                  type="button"
                  className="sk-diagram-button sk-diagram-primary"
                  aria-haspopup="menu"
                  aria-label={t("Show on the page: {name}", { name: part.name })}
                  title={t("Show on the page: {name}", { name: part.name })}
                  disabled={saving}
                  onClick={(event) => {
                    const { right, bottom } =
                      event.currentTarget.getBoundingClientRect();
                    showMenu({
                      x: right,
                      y: bottom + 4,
                      end: true,
                      entries: [
                        { note: t("Show on the page") },
                        ...parts.map(({ id, name }) => ({
                          label: name,
                          checked: id === part.id,
                          onSelect: () => setChosen({ ...chosen, [doc.id]: id }),
                        })),
                      ],
                    });
                  }}
                >
                  <ChevronDown aria-hidden />
                </button>
              )}
            </div>
          </>
        )}
      </Bar>
      <div className={`work-stage sk-app ${kit.className}`}>
        <kit.Screen key={doc.id} doc={doc} view={view} onView={look} />
        <Toaster />
      </div>
    </>
  );
}
