// @vitest-environment happy-dom
import { act, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { closeContextMenu, ContextMenuHost, openMenu } from "@scholarkit/menu";
import { ShareMenu } from "./ShareMenu";

let root: Root;
let host: HTMLElement;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => {
    closeContextMenu();
    root.unmount();
  });
  host.remove();
  vi.unstubAllGlobals();
});

const show = (props: ComponentProps<typeof ShareMenu>) =>
  act(async () =>
    root.render(
      <>
        <ShareMenu {...props} />
        <ContextMenuHost />
      </>,
    ),
  );

const click = () => act(async () => host.querySelector("button")!.click());

const labels = () =>
  openMenu()?.entries.map((entry) =>
    typeof entry === "object" && "label" in entry ? entry.label : entry,
  );

test("everything goes under Share, the project's actions apart from the page's", async () => {
  const onDraft = vi.fn();
  await show({ onShare: vi.fn(), onPublish: vi.fn(), onExport: vi.fn(), onDraft });
  await click();
  expect(labels()).toEqual([
    "Share with people…",
    "Publish as a site…",
    "separator",
    "Export…",
    "Draft talk or poster…",
  ]);
  const items = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')];
  await act(async () => items.at(-1)!.click());
  expect(onDraft).toHaveBeenCalledOnce();
  expect(openMenu()).toBeNull();
});

test("someone who can't publish, on the project's map, shares at once", async () => {
  const onShare = vi.fn();
  await show({ onShare });
  await click();
  expect(onShare).toHaveBeenCalledOnce();
  expect(openMenu()).toBeNull();
});

test("a presentation in the demo has just an Export button", async () => {
  const onExport = vi.fn();
  await show({ onExport });
  expect(host.textContent).toBe("Export…");
  await click();
  expect(onExport).toHaveBeenCalledOnce();
});

test("with nothing to do there is no button", async () => {
  await show({});
  expect(host.querySelector("button")).toBeNull();
});
