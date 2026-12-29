import { describe, expect, it } from "vitest";
import type { OwnDomainInfo } from "@scholarkit/account-menu";
import { anyPending, liveUrl, pendingChanges, pinsWith } from "./publish-rows";
import type { Site } from "./server";

const site: Site = {
  slug: "course-module",
  url: "https://scholark.it/@leon/course-module/",
  pages: 6,
  publishedAt: "2026-12-14T10:00:00.000Z",
  theme: "default",
  map: false,
  placement: "pin",
  noindex: false,
  parent: null,
};

const same = {
  slug: "course-module",
  theme: "default",
  map: false,
  placement: "pin",
  noindex: false,
  parent: null,
} as const;

const domain = (status: OwnDomainInfo["status"]): OwnDomainInfo => ({
  domain: "course.example.org",
  url: "https://course.example.org/",
  status,
  records: [],
  pointsTo: null,
  redirect: true,
  secure: true,
  checkedAt: null,
  nextCheckAt: null,
  liveAt: null,
  removeAt: null,
});

describe("pendingChanges", () => {
  it("has nothing to publish again before the first publish", () => {
    const pending = pendingChanges(null, { ...same, slug: "other", map: true });
    expect(anyPending(pending)).toBe(false);
  });

  it("has nothing when every choice matches the site", () => {
    expect(anyPending(pendingChanges(site, same))).toBe(false);
  });

  it("marks each row whose choice differs", () => {
    expect(
      pendingChanges(site, {
        slug: " Course-Module2 ",
        theme: "default",
        map: true,
        placement: "list",
        noindex: true,
        parent: null,
      }),
    ).toEqual({
      address: true,
      look: false,
      map: true,
      placement: true,
      noindex: true,
    });
  });

  it("reads the address as the server saves it: trimmed, lowercase", () => {
    expect(pendingChanges(site, { ...same, slug: " Course-Module " }).address).toBe(
      false,
    );
  });

  it("leaves placement alone on a server from before pins", () => {
    const old = { ...site, placement: undefined };
    expect(pendingChanges(old, { ...same, placement: "off" }).placement).toBe(false);
  });

  it("leaves search engines alone on a server from before that setting", () => {
    const old = { ...site, noindex: undefined };
    expect(pendingChanges(old, { ...same, noindex: true }).noindex).toBe(false);
  });

  it("reads a site from before maps as without one", () => {
    const old = { ...site, map: undefined };
    expect(pendingChanges(old, same).map).toBe(false);
  });
});

describe("liveUrl", () => {
  it("is the own domain once it is live", () => {
    expect(liveUrl(site, domain("live"))).toBe("https://course.example.org/");
  });

  it("stays the scholark.it address while the domain is not live", () => {
    for (const status of ["pending", "broken", "parked"] as const)
      expect(liveUrl(site, domain(status))).toBe(site.url);
    expect(liveUrl(site, null)).toBe(site.url);
  });
});

describe("pinsWith", () => {
  it("counts this site when it is pinned", () => {
    expect(pinsWith(2, "pin")).toBe(3);
    expect(pinsWith(2, "list")).toBe(2);
  });
});

describe("where the site goes", () => {
  it("waits for publishing when it goes below another site, or back", () => {
    expect(pendingChanges(site, { ...same, parent: "courses" }).address).toBe(true);
    const below = { ...site, parent: "courses" };
    expect(pendingChanges(below, same).address).toBe(true);
    expect(pendingChanges(below, { ...same, parent: "courses" }).address).toBe(false);
    // A server from before it says nothing of it.
    expect(pendingChanges({ ...site, parent: undefined }, same).address).toBe(false);
  });
});
