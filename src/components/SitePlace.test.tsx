// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { SiteNesting } from "@/lib/server";
import { baseOf, SitePlace } from "./SitePlace";

let root: Root;
let host: HTMLElement;
const onChange = vi.fn();
const courses = {
  projectId: "courses",
  title: "Courses",
  url: "https://courses.example.com/",
  paths: ["about"],
};
const nesting: SiteNesting = { above: [courses], below: 0, front: false };

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  onChange.mockReset();
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

const show = (given: Partial<SiteNesting>, parent: string | null = null) =>
  act(() =>
    root.render(
      <SitePlace
        nesting={{ ...nesting, ...given }}
        parent={parent}
        onChange={onChange}
        baseUrl="https://scholark.it/@sam/"
        slug="survey"
      />,
    ),
  );

test("offers the sites page and the other sites", () => {
  show({});
  expect(host.textContent).toContain("scholark.it/@sam/survey");
  act(() => host.querySelector<HTMLElement>("#site-place-below")!.click());
  expect(onChange).toHaveBeenLastCalledWith("courses");
  show({}, "courses");
  expect(host.textContent).toContain("Courses");
  act(() => host.querySelector<HTMLElement>("#site-place-page")!.click());
  expect(onChange).toHaveBeenLastCalledWith(null);
});

test("has no choice where there is none", () => {
  show({ above: [] });
  expect(host.textContent).toBe("");
  show({ above: [], below: 2 });
  expect(host.textContent).toContain("2 sites are below this one.");
  show({ above: [], front: true });
  expect(host.textContent).toContain("scholark.it/@sam.");
});

test("starts the address with the site above", () => {
  const page = "https://scholark.it/@sam/";
  expect(baseOf(nesting, "courses", page)).toBe("https://courses.example.com/");
  expect(baseOf(nesting, null, page)).toBe(page);
  expect(baseOf(undefined, "gone", page)).toBe(page);
});
