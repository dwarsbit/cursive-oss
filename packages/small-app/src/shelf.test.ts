// @vitest-environment happy-dom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { createShelf, type Shelf } from "./shelf";

interface Note {
  id: string;
  text: string;
}
let made = 0;
const note = (text: string): Note => ({ id: `n${made++}`, text });
const make = () =>
  createShelf<Note>({
    storageKey: "test.notes",
    read: (value) => {
      const { text } = (value ?? {}) as Partial<Note>;
      return typeof text === "string" ? note(text) : null;
    },
    fromLink: (packed) => (packed === "bad" ? null : note(packed)),
  });

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

/** What the app sees of a shelf. */
function look(shelf: ReturnType<typeof make>) {
  const seen: { now: Shelf<Note> } = { now: { docs: [], open: null, homes: {} } };
  const Probe = () => {
    seen.now = shelf.useShelf();
    return null;
  };
  act(() => createRoot(document.createElement("div")).render(createElement(Probe)));
  return {
    texts: () => seen.now.docs.map(({ text }) => text),
    open: () => seen.now.docs.find(({ id }) => id === seen.now.open)?.text,
    doc: () => seen.now.docs.find(({ id }) => id === seen.now.open)!,
  };
}

beforeEach(() => {
  localStorage.clear();
  window.location.hash = "";
});

describe("createShelf", () => {
  it("adds next to the open document and gives a closed one back", () => {
    const shelf = make();
    const seen = look(shelf);
    act(() => ["a", "b"].forEach((text) => shelf.add(note(text))));
    const { id } = seen.doc();
    let back = () => {};
    act(() => (back = shelf.close(id)));
    expect([seen.texts(), seen.open()]).toEqual([["a"], "a"]);
    act(back);
    expect([seen.texts(), seen.open()]).toEqual([["a", "b"], "b"]);
  });

  it("undoes typing in one step", () => {
    const shelf = make();
    const seen = look(shelf);
    act(() => shelf.add(note("")));
    for (const text of ["o", "on", "one"])
      act(() => shelf.change({ ...seen.doc(), text }, "text"));
    act(() => shelf.change({ ...seen.doc(), text: "two" }));
    const { id } = seen.doc();
    act(() => shelf.undo(id));
    expect(seen.open()).toBe("one");
    act(() => shelf.undo(id));
    expect([seen.open(), shelf.canUndo(id)]).toEqual(["", false]);
    act(() => (shelf.redo(id), shelf.redo(id)));
    expect([seen.open(), shelf.canRedo(id)]).toEqual(["two", false]);
  });

  it("keeps the documents, and leaves out what is none", () => {
    vi.useFakeTimers();
    const shelf = make();
    act(() => ["a", "b"].forEach((text) => shelf.add(note(text))));
    vi.runAllTimers();
    vi.useRealTimers();
    const kept = JSON.parse(localStorage.getItem("test.notes")!) as { docs: unknown[] };
    localStorage.setItem(
      "test.notes",
      JSON.stringify({ ...kept, docs: [...kept.docs, 7] }),
    );
    const seen = look(make());
    expect([seen.texts(), seen.open()]).toEqual([["a", "b"], "b"]);
  });

  it("opens a link once, and says when it is broken", () => {
    const shelf = make();
    const seen = look(shelf);
    const open = (packed: string) => {
      window.location.hash = `doc=${packed}`;
      let fine = false;
      act(() => void (fine = shelf.openLinked()));
      return fine;
    };
    expect([open("a"), open("b"), open("a"), open("bad")]).toEqual([
      true,
      true,
      true,
      false,
    ]);
    expect([seen.texts(), seen.open()]).toEqual([["a", "b"], "a"]);
  });
});
