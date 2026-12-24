// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PreviewCard } from "./PreviewCard";

const card = () => document.querySelector(".sk-preview-card");
const point = (at: Element, type: "pointerover" | "pointerout", pointerType: string) =>
  act(() => {
    at.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType }));
  });
const wait = (time: number) => act(() => vi.advanceTimersByTime(time));

let root: Root;
let buttons: HTMLButtonElement[];
const drawn = vi.fn((name: string) => <p>{name}</p>);

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
  // Long after the last test.
  vi.advanceTimersByTime(10_000);
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const place = document.body.appendChild(document.createElement("div"));
  root = createRoot(place);
  act(() =>
    root.render(
      ["one", "two"].map((name) => (
        <PreviewCard key={name} preview={() => drawn(name)}>
          <button>{name}</button>
        </PreviewCard>
      )),
    ),
  );
  buttons = [...place.querySelectorAll("button")];
});
afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  drawn.mockClear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("opens after a moment, and draws nothing before", () => {
  point(buttons[0], "pointerover", "mouse");
  wait(200);
  expect(card()).toBeNull();
  expect(drawn).not.toHaveBeenCalled();
  wait(100);
  expect(card()?.textContent).toBe("one");
  point(buttons[0], "pointerout", "mouse");
  expect(card()).toBeNull();
});

it("opens the next one without a new wait", () => {
  point(buttons[0], "pointerover", "mouse");
  wait(300);
  point(buttons[0], "pointerout", "mouse");
  point(buttons[1], "pointerover", "mouse");
  expect(card()?.textContent).toBe("two");
});

it("stays away from touch", () => {
  point(buttons[0], "pointerover", "touch");
  wait(1000);
  expect(card()).toBeNull();
});

it("closes on Escape and on a click", () => {
  for (const close of [
    () => window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })),
    () => buttons[0].click(),
  ]) {
    point(buttons[0], "pointerover", "mouse");
    wait(300);
    expect(card()).not.toBeNull();
    act(() => void close());
    expect(card()).toBeNull();
    point(buttons[0], "pointerout", "mouse");
  }
});
