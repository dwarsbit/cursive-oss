// @vitest-environment happy-dom
import { fromFile } from "@scholarkit/automata";
import type { MadePicture, WorkHost } from "@scholarkit/editor/lib/workspace";
import { fromFile as fromLogic, partOf } from "@scholarkit/logic";
import { ContextMenuHost } from "@scholarkit/menu";
import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { dialogFor, useWorks } from "./use-works";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// A proof on screen looks for a counterexample in a worker, which happy-dom doesn't have.
vi.stubGlobal(
  "Worker",
  class {
    postMessage() {}
    terminate() {}
  },
);

let root: Root;
/** The project's files. */
let files: Map<string, string>;
let host: Pick<WorkHost, "create" | "edit">;
const onEditing = vi.fn();
const onProblem = vi.fn();

function Page() {
  const works = useWorks({
    read: async (path) => files.get(path) ?? Promise.reject(new Error(path)),
    save: async (path, svg, name) => {
      const at = path ?? `attachments/${name}`;
      files.set(at, svg);
      return at;
    },
    editing: () => null,
    onEditing,
    onProblem,
  });
  useEffect(() => {
    host = works;
  });
  return (
    <>
      {works.dialog}
      <ContextMenuHost />
    </>
  );
}

const dialog = () => document.querySelector(".work-dialog");
const button = (name: string | RegExp) => {
  const found = [...document.querySelectorAll("button")].find((each) => {
    const label = each.getAttribute("aria-label") ?? each.textContent ?? "";
    return typeof name === "string" ? label === name : name.test(label);
  });
  if (!found) throw new Error(`No button ${name}`);
  return found;
};
const press = (name: string | RegExp) => act(async () => button(name).click());
/** Opens the dialog and waits for its screen. What it gives comes once it closes. */
const open = async (start: () => Promise<MadePicture[]>) => {
  let made!: Promise<MadePicture[]>;
  await act(async () => {
    made = start();
  });
  await vi.waitFor(async () => {
    await act(async () => {});
    if (!document.querySelector(".work-stage")) throw new Error("not open yet");
  });
  return { made };
};
const closed = () =>
  vi.waitFor(async () => {
    await act(async () => {});
    if (dialog()) throw new Error("still open");
  });
const rename = (name: string) =>
  act(async () => {
    const field = document.querySelector<HTMLInputElement>(".work-stage input")!;
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(
      field,
      name,
    );
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });

beforeAll(async () => {
  // happy-dom has no popovers.
  Object.assign(HTMLElement.prototype, { showPopover() {}, hidePopover() {} });
  // The screens are loaded when a dialog opens.
  await Promise.all([import("./automata"), import("./logic")]);
}, 30_000);
beforeEach(() => {
  files = new Map();
  vi.clearAllMocks();
  document.body.innerHTML = "<div id=root></div>";
  root = createRoot(document.getElementById("root")!);
  act(() => root.render(<Page />));
});
afterEach(() => act(() => root.unmount()));

const AUTOMATON = "attachments/Ends in 01.automata.svg";
/** Puts the example "Ends in 01" on the page. */
const addAutomaton = async () => {
  const { made } = await open(() => host.create({ app: "automata" }));
  await press("Ends in 01");
  await press("Add to page");
  await closed();
  return made;
};

describe("the dialog of Automata and Logic", () => {
  it("opens the pictures of both apps, and no others", () => {
    expect(dialogFor(AUTOMATON)).toBe("automata");
    expect(dialogFor("attachments/Late train.logic.svg")).toBe("logic");
    expect(dialogFor("attachments/Study design.figure.svg")).toBeNull();
    expect(dialogFor("attachments/Photo.svg")).toBeNull();
  });

  it("adds a picture that opens again", async () => {
    expect(await addAutomaton()).toEqual([{ path: AUTOMATON, name: "Ends in 01" }]);
    expect(fromFile(files.get(AUTOMATON)!)?.name).toBe("Ends in 01");
  });

  it("opens the kind that was asked for, with nothing to add yet", async () => {
    const { made } = await open(() => host.create({ app: "logic", kind: "proof" }));
    expect(dialog()!.querySelector("h2")!.textContent).toBe("New proof");
    expect(button("Add to page").disabled).toBe(true);
    await press("Cancel");
    expect(dialog()).toBeNull();
    expect(await made).toEqual([]);
  });

  it("puts a result under the picture it was made from", async () => {
    const { made } = await open(() => host.create({ app: "automata" }));
    await press("Ends in 01");
    await press("Convert");
    await press(/Make it deterministic/);
    await press("Finish");
    expect(dialog()!.textContent).toContain("Goes under “Ends in 01” on the page.");
    await press("Add to page");
    await closed();
    expect((await made).map(({ name }) => name)).toEqual([
      "Ends in 01",
      "Ends in 01, as a DFA",
    ]);
  });

  it("changes a picture where it is, and says which one is open", async () => {
    await addAutomaton();
    const { made } = await open(() => host.edit(AUTOMATON));
    expect(onEditing).toHaveBeenLastCalledWith(AUTOMATON);
    await rename("Ends in one");
    await press("Save");
    await closed();
    expect(await made).toEqual([]);
    expect([...files.keys()]).toEqual([AUTOMATON]);
    expect(fromFile(files.get(AUTOMATON)!)?.name).toBe("Ends in one");
    expect(onEditing).toHaveBeenLastCalledWith(null);
  });

  it("asks before changes are lost", async () => {
    await addAutomaton();
    const before = files.get(AUTOMATON);
    await open(() => host.edit(AUTOMATON));
    await rename("Ends in one");
    await press("Cancel");
    expect(dialog()!.textContent).toContain("Discard your changes?");
    await press("Keep editing");
    await press("Cancel");
    await press("Discard");
    expect(dialog()).toBeNull();
    expect(files.get(AUTOMATON)).toBe(before);
  });

  it("says once that someone else changed the picture", async () => {
    await addAutomaton();
    await open(() => host.edit(AUTOMATON));
    await rename("Mine");
    files.set(AUTOMATON, files.get(AUTOMATON)! + "<!-- theirs -->");
    await press("Save");
    await vi.waitFor(() =>
      expect(dialog()!.textContent).toContain("Someone changed this"),
    );
    expect(files.get(AUTOMATON)).toContain("theirs");
    await press("Save");
    await closed();
    expect(fromFile(files.get(AUTOMATON)!)?.name).toBe("Mine");
  });

  it("shows the tree of a proof when that is picked, and picks it again later", async () => {
    await open(() => host.create({ app: "logic" }));
    await press("Someone everyone admires");
    await press("Show on the page: Lines");
    await act(async () => {
      [...document.querySelectorAll<HTMLElement>("[role^=menuitem]")]
        .find((item) => item.textContent === "Tree")!
        .click();
    });
    await press("Add to page");
    await closed();
    const [[path, file]] = [...files];
    expect(partOf(file)).toBe("tree");
    expect(fromLogic(file)?.kind).toBe("proof");
    await open(() => host.edit(path));
    expect(button("Show on the page: Tree")).toBeTruthy();
  });

  it("says why a picture can't be opened", async () => {
    files.set(AUTOMATON, "<svg></svg>");
    let made!: Promise<MadePicture[]>;
    await act(async () => {
      made = host.edit(AUTOMATON);
    });
    await closed();
    expect(await made).toEqual([]);
    expect(onProblem).toHaveBeenCalledWith(
      "Ends in 01 can’t be opened. The file may be damaged or gone.",
    );
    expect(onEditing).toHaveBeenLastCalledWith(null);
  });
});
