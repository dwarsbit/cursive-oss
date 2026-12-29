// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { Server, SiteAccess, SiteReader } from "@/lib/server";
import { SiteAccessDialog } from "./SiteAccessDialog";

let root: Root;
let host: HTMLElement;
let current: SiteAccess;
const onBack = vi.fn();
const writeText = vi.fn(async () => undefined);

const reader = (email: string, more: Partial<SiteReader> = {}): SiteReader => ({
  id: email,
  email,
  name: "",
  signedInAt: null,
  signedIn: 0,
  ...more,
});
const server = {
  setSiteAccess: vi.fn(
    async (_id: string, kind: SiteAccess["kind"], password?: string) => {
      current = { ...current, kind, password: password ?? current.password };
      return current;
    },
  ),
  addSiteReaders: vi.fn(
    async (_id: string, readers: { email: string; name: string }[]) => {
      current = {
        ...current,
        readers: [...current.readers, ...readers.map((one) => reader(one.email, one))],
      };
      return current;
    },
  ),
  removeSiteReader: vi.fn(async (_id: string, id: string) => {
    current = { ...current, readers: current.readers.filter((one) => one.id !== id) };
    return current;
  }),
  siteClasses: vi.fn(async () => [
    { id: "ethics", name: "Ethics", people: 1 },
    { id: "empty", name: "Empty", people: 0 },
  ]),
  siteClassPeople: vi.fn(async () => [{ email: "gus@example.edu", name: "Gus" }]),
};

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  current = {
    kind: "open",
    password: null,
    readers: [],
    allowed: { password: true, list: true },
    list: "ready",
  };
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const show = (
  more: Partial<SiteAccess> = {},
  url: string | null = "https://x.test/",
) => {
  current = { ...current, ...more };
  return act(async () =>
    root.render(
      <SiteAccessDialog
        server={server as unknown as Server}
        projectId="p"
        initial={current}
        url={url}
        openPlans={() => undefined}
        onChange={() => undefined}
        onBack={onBack}
        onClose={() => undefined}
      />,
    ),
  );
};
const radios = () => [...host.querySelectorAll<HTMLInputElement>("input[type=radio]")];
const button = (label: string) => {
  const found = [...host.querySelectorAll("button")].find(
    (one) => (one.getAttribute("aria-label") ?? one.textContent)?.trim() === label,
  );
  if (!found) throw new Error(`No button "${label}" in: ${host.textContent}`);
  return found;
};
const click = (label: string) => act(async () => button(label).click());
const type = (value: string) =>
  act(async () => {
    const field = host.querySelector<HTMLInputElement | HTMLTextAreaElement>(
      "textarea, input:not([type=radio])",
    )!;
    const proto = Object.getPrototypeOf(field) as object;
    Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(field, value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });

test("closes a site with the password it suggests, and copies the invitation", async () => {
  await show();
  await act(async () => radios()[1]!.click());
  expect(host.textContent).toContain("The site was open until now.");
  await type("short");
  expect(button("Save").disabled).toBe(true);
  await type("amber-harbor-62");
  await click("Save and copy");
  expect(writeText).toHaveBeenCalledWith("https://x.test/\nPassword: amber-harbor-62");
  expect(server.setSiteAccess).toHaveBeenCalledWith("p", "password", "amber-harbor-62");
  expect(onBack).not.toHaveBeenCalled();
  // Saved: nothing is sent again.
  await click("Save");
  expect(server.setSiteAccess).toHaveBeenCalledOnce();
  expect(onBack).toHaveBeenCalledOnce();
});

test("keeps the password when only the choice changes", async () => {
  await show({ kind: "list", password: "amber-harbor-62" });
  await act(async () => radios()[1]!.click());
  await click("Save");
  expect(server.setSiteAccess).toHaveBeenCalledWith("p", "password", undefined);
});

test("adds pasted people and a class, shows a few, and takes one off", async () => {
  await show({ kind: "list", readers: [reader("@example.edu", { signedIn: 9 })] });
  expect(host.textContent).toContain("1 ending");
  expect(host.textContent).toContain("9 signed in");
  await click("Add people…");
  await type(
    "Lena Fischer lena@example.com\nmilan@example.org\nnobody\n@staff.example.edu",
  );
  expect(host.textContent).toContain("1 line has no email address we can use: nobody");
  await click("Copy from a class in Primer…");
  expect(host.textContent).not.toContain("Empty");
  await click("Ethics1 person");
  await click("Add 3 people and 1 ending");
  expect(server.addSiteReaders).toHaveBeenCalledWith("p", [
    { email: "lena@example.com", name: "Lena Fischer" },
    { email: "milan@example.org", name: "" },
    { email: "@staff.example.edu", name: "" },
    { email: "gus@example.edu", name: "Gus" },
  ]);
  expect(host.textContent).toContain("3 people and 2 endings");
  expect(host.querySelectorAll("li")).toHaveLength(4);
  await click("Show all 5");
  expect(host.querySelectorAll("li")).toHaveLength(5);
  await click("Remove Lena Fischer");
  expect(host.textContent).toContain("2 people and 2 endings");
});

test("shows on Free what the plans add, and ends in Done", async () => {
  await show({ allowed: { password: false, list: false } });
  expect(radios().map((one) => one.disabled)).toEqual([false, true, true]);
  expect(host.textContent).toContain("Plus closes a site with a password.");
  await click("Done");
  expect(onBack).toHaveBeenCalledOnce();
  expect(server.setSiteAccess).not.toHaveBeenCalled();
});

test("a site stays closed after its plan ended, and can still be opened", async () => {
  await show({
    kind: "password",
    password: "amber-harbor-62",
    allowed: { password: false, list: false },
  });
  expect(host.textContent).toContain("The site stays closed as it is");
  expect(radios().map((one) => one.disabled)).toEqual([false, false, true]);
  await act(async () => radios()[0]!.click());
  await click("Save");
  expect(server.setSiteAccess).toHaveBeenCalledWith("p", "open", undefined);
});

test("leaves the list out where people can't sign in by email", async () => {
  await show({ list: "off" });
  expect(radios()).toHaveLength(2);
});
