import { agreementClient, type OwnDomainClient } from "@scholarkit/account-menu";
import { invoke } from "@tauri-apps/api/core";
import { toBase64 } from "@scholarkit/editor/lib/project-doc";
import {
  AccountServer,
  ServerError,
  type Answer,
  type SaveFile,
  type Transport,
} from "@scholarkit/editor/lib/account";
import { t } from "@scholarkit/i18n";

export {
  browserSaveFile,
  browserTransport,
  ServerError,
  type Account,
  type Invite,
  type Member,
  type People,
  type SaveFile,
  type ServerProject,
  type ShareRole,
  type Transport,
} from "@scholarkit/editor/lib/account";

import type { SiteBelow } from "@scholarkit/editor/lib/sites-block";

export interface Site {
  slug: string;
  url: string;
  pages: number;
  publishedAt: string;
  /** The site's look: a SiteTheme. A server from before themes leaves it out. */
  theme?: string;
  /** The site has a Map page. A server from before maps leaves it out. */
  map?: boolean;
  /** Where the owner's sites page shows the site. A server from before pins leaves it out. */
  placement?: SitePlacement;
  /** Search engines are asked to leave the site out. An older server leaves it out. */
  noindex?: boolean;
  /** The site has a password or a list of people. An open one, and an older server, leave it out. */
  closed?: boolean;
  /** The project of the site it is below, or null. A server from before that leaves it out. */
  parent?: string | null;
}

/** Another site of the owner's that this one can go below. */
export interface SiteAbove {
  projectId: string;
  title: string;
  url: string;
  /** What its own pages' addresses start with: a site below it takes such an address over. */
  paths: string[];
}

/** Where the site stands, or can stand, among the owner's other sites. */
export interface SiteNesting {
  /** None when it has sites below it itself, or is the front page. */
  above: SiteAbove[];
  /** How many sites are below this one. */
  below: number;
  /** Whether the owner's sites page shows this site in place of the list we make. */
  front: boolean;
}

/** Who can view a site: anyone with the address, with the password, or people on a list. */
export type SiteAccessKind = "open" | "password" | "list" | "course";

/** A course of the owner, as Courses in the account has them. */
export interface SiteCourse {
  id: string;
  name: string;
  /** How many students it has. */
  people: number;
}

/** A line of a site's list. */
export interface SiteReader {
  id: string;
  /** An address, or an ending such as "@student.example.edu". */
  email: string;
  name: string;
  /** When this address last signed in; null for one that hasn't, and for an ending. */
  signedInAt: string | null;
  /** How many people with an ending are signed in. */
  signedIn: number;
}

export interface SiteAccess {
  kind: SiteAccessKind;
  /** Only for the owner, as is the list. */
  password: string | null;
  readers: SiteReader[];
  /** The owner's courses this is the site of: whoever signs in on it joins them. */
  courses: SiteCourse[];
  /** What the owner's plan gives. */
  allowed: { password: boolean; list: boolean };
  /** Whether people can sign in by email: "agreement" waits for the processor agreement. */
  list: "ready" | "agreement" | "off";
}

/** On the owner's sites page: pinned as a card, in the list, or left off. */
export type SitePlacement = "pin" | "list" | "off";

/** The most sites pinned on a sites page. */
export const MAX_PINNED_SITES = 4;

export interface SiteState {
  site: Site | null;
  suggestedSlug: string;
  /** The owner's username, or the one the first publish gives them. A server from before usernames leaves it out. */
  username?: string;
  /** Whether the owner has the username yet: false until their first publish. */
  usernameSaved?: boolean;
  /** What the owner's site addresses start with: <sites host>/@<username>/. */
  baseUrl: string;
  /** The page that lists the owner's sites. */
  ownerPageUrl?: string;
  /** The themes the owner's plan gives (a SiteTheme each). A server from before plan themes leaves it out: every theme. */
  themes?: string[];
  /** How many of the owner's other sites are pinned. A server from before pins leaves it out. */
  pinned?: number;
  /** Left out while the feature is hidden, and by a server from before it. */
  nesting?: SiteNesting;
}

/** A file of the project a site's look uses (uploaded first with uploadAsset). */
export interface SiteStyleFile {
  hash: string;
  name: string;
}

/** A link in a site's header: a page of the site, by its file, or a web address. */
export interface SiteHeaderLink {
  label: string;
  page?: string;
  url?: string;
}

/** A site's own look. Unset options keep the theme's. */
export interface SiteStyle {
  name?: string;
  logo?: SiteStyleFile | null;
  icon?: SiteStyleFile | null;
  shareImage?: SiteStyleFile | null;
  links?: SiteHeaderLink[];
  pageList?: boolean;
  footer?: string;
  accent?: string | null;
  headingFont?: SiteFont | null;
  textFont?: SiteFont | null;
  whiteLabel?: boolean;
}

export type SiteFont =
  | "source-serif-4"
  | "literata"
  | "newsreader"
  | "inter"
  | "ibm-plex-sans"
  | "atkinson-hyperlegible"
  | "dm-sans";

export interface SiteStyleState {
  style: SiteStyle;
  /** What the owner's plan gives: `brand` on Plus and Pro, `look` on Pro. */
  allowed: { brand: boolean; look: boolean };
  /** The pages the site would have, for header links. */
  pages?: Array<{ path: string; title: string }>;
}

/** What a learner handed in for an assignment of a published tutorial. */
export interface Submission {
  page: string;
  pageTitle: string;
  assignment: string;
  title: string;
  text: string;
  /** A file handed in with the text. */
  file: { name: string; size: number; contentType: string } | null;
  /** What the assignment gives on the published site now; null when the site no longer has it. */
  points: number | null;
  rubric: Criterion[];
  grade: Grade | null;
  submittedAt: string;
}

export interface Criterion {
  criterion: string;
  points: number;
}

/** The author's grade for handed-in work. */
export interface Grade {
  score: number;
  /** The points per criterion of the rubric; empty without one. */
  criteria: number[];
  feedback: string;
  gradedAt: string;
}

/** Which handed-in work: the page of the site and the assignment on it. */
export interface WorkRef {
  page: string;
  assignment: string;
}

/** A reader who signed in to the published tutorial. */
export interface Learner {
  id: string;
  name: string;
  email: string;
  pagesDone: number;
  points: number;
  lastActiveAt: string;
  submissions: Submission[];
}

export interface Learners {
  /** The published site's pages, and the points its quizzes and assignments give. */
  pages: number;
  points: number;
  learners: Learner[];
}

/** The desktop app's transport: the Rust side adds the account's token. */
export const desktopTransport: Transport = async (method, path, body) => {
  try {
    return await invoke<Answer>("server_request", {
      method,
      path,
      json: body && "json" in body ? JSON.stringify(body.json) : null,
      bytes: body && "bytes" in body ? toBase64(body.bytes) : null,
    });
  } catch (error) {
    throw new ServerError(
      0,
      "offline",
      typeof error === "string" ? error : String(error),
    );
  }
};

/**
 * The Scholarkit server, as Cursive uses it: the account, the account's
 * Cursive projects and a project's document (the shared AccountServer),
 * and a project's published site and its learners.
 *
 * In the browser Cursive runs on the server's own origin and the
 * session cookie signs requests in. The desktop app signs in through
 * the browser once and keeps a token in the system's credential store;
 * its requests go through the Rust side (`packages/tauri-shared/src/account.rs`),
 * so the token never reaches the window.
 */
export class Server extends AccountServer {
  constructor(send: Transport) {
    super(send, "cursive", t("Sign in to your Scholarkit account first."));
  }

  /** The processor agreement that learners need to sign in to a tutorial. */
  readonly agreements = agreementClient((method, path, body) =>
    this.call(method, path, body && { json: body }),
  );

  /** The oldest phone app version the server still works with: GET /api/mobile/min-version. */
  async mobileMinVersion(): Promise<string> {
    const answer = await this.call<{ min: string }>(
      "GET",
      "/api/mobile/min-version?app=cursive",
    );
    return answer.min;
  }

  site(id: string): Promise<SiteState> {
    return this.call("GET", `/api/projects/${encodeURIComponent(id)}/site`);
  }

  /** Publishes the project's pages as the server has them now. */
  publish(
    id: string,
    slug?: string,
    theme?: string,
    map?: boolean,
    placement?: SitePlacement,
    noindex?: boolean,
    /** The project of the site to put it below, or null for the sites page. */
    parent?: string | null,
  ): Promise<Site> {
    return this.call("POST", `/api/projects/${encodeURIComponent(id)}/site`, {
      json: {
        ...(slug ? { slug } : {}),
        ...(theme ? { theme } : {}),
        ...(map === undefined ? {} : { map }),
        ...(placement ? { placement } : {}),
        ...(noindex === undefined ? {} : { noindex }),
        ...(parent === undefined ? {} : { parent }),
      },
    });
  }

  /** The look the owner set for the project's site; it is kept before the first publish too. */
  siteStyle(id: string): Promise<SiteStyleState> {
    return this.call("GET", `/api/projects/${encodeURIComponent(id)}/site/style`);
  }

  saveSiteStyle(id: string, style: SiteStyle): Promise<SiteStyleState> {
    return this.call("PUT", `/api/projects/${encodeURIComponent(id)}/site/style`, {
      json: style,
    });
  }

  /** The site's home page with this look, as one document for a sandboxed frame. */
  async previewSite(
    id: string,
    style: SiteStyle,
    theme: string,
    scheme: "light" | "dark",
  ): Promise<string> {
    const answer = await this.call<{ html: string }>(
      "POST",
      `/api/projects/${encodeURIComponent(id)}/site/preview`,
      { json: { style, theme, scheme } },
    );
    return answer.html;
  }

  /** The published sites below the project's own: what its Sites block shows. */
  async sitesBelow(id: string): Promise<SiteBelow[]> {
    const answer = await this.call<{ sites: SiteBelow[] }>(
      "GET",
      `/api/projects/${encodeURIComponent(id)}/site/below`,
    );
    return answer.sites;
  }

  unpublish(id: string): Promise<void> {
    return this.call("DELETE", `/api/projects/${encodeURIComponent(id)}/site`);
  }

  /** The published site's own domain: the API's /api/projects/:id/site/domain routes. */
  siteDomain(id: string): OwnDomainClient {
    const path = `/api/projects/${encodeURIComponent(id)}/site/domain`;
    return {
      get: () => this.call("GET", path),
      connect: (domain, redirect) =>
        this.call("PUT", path, { json: { domain, redirect } }),
      update: (redirect) => this.call("PATCH", path, { json: { redirect } }),
      check: () => this.call("POST", `${path}/check`),
      remove: () => this.call("DELETE", path),
    };
  }

  /** Who can view the project's site. Fails with 404 while the feature is hidden. */
  siteAccess(id: string): Promise<SiteAccess> {
    return this.call("GET", `${sitePath(id)}/access`);
  }

  /**
   * Changes it at once, without publishing. Without a password the site keeps the one it had, and
   * without courses the ones it is of.
   */
  setSiteAccess(
    id: string,
    kind: SiteAccessKind,
    { password, courses }: { password?: string; courses?: string[] } = {},
  ): Promise<SiteAccess> {
    return this.call("PUT", `${sitePath(id)}/access`, {
      json: { kind, ...(password && { password }), ...(courses && { courses }) },
    });
  }

  addSiteReaders(
    id: string,
    readers: { email: string; name: string }[],
  ): Promise<SiteAccess> {
    return this.call("POST", `${sitePath(id)}/readers`, { json: { readers } });
  }

  removeSiteReader(id: string, reader: string): Promise<SiteAccess> {
    return this.call("DELETE", `${sitePath(id)}/readers/${encodeURIComponent(reader)}`);
  }

  /** The owner's courses, and the students of one, to copy to a site's list. */
  async siteCourses(id: string): Promise<SiteCourse[]> {
    const answer = await this.call<{ classes: SiteCourse[] }>(
      "GET",
      `${sitePath(id)}/classes`,
    );
    return answer.classes;
  }
  async siteCoursePeople(
    id: string,
    group: string,
  ): Promise<{ email: string; name: string }[]> {
    const answer = await this.call<{ people: { email: string; name: string }[] }>(
      "GET",
      `${sitePath(id)}/classes/${encodeURIComponent(group)}`,
    );
    return answer.people;
  }

  /** An address that lets this person's browser in to a closed site, once and soon. */
  async openSite(id: string): Promise<string> {
    const answer = await this.call<{ url: string }>("POST", `${sitePath(id)}/open`);
    return answer.url;
  }

  /** Who signed in to the project's published tutorial, with their progress and work. */
  learners(id: string): Promise<Learners> {
    return this.call("GET", `/api/projects/${encodeURIComponent(id)}/learners`);
  }

  /** Grades a learner's work: points per criterion of the rubric, or one score. */
  grade(
    id: string,
    learnerId: string,
    work: WorkRef,
    grade: { score?: number; criteria?: number[]; feedback: string },
  ): Promise<Grade> {
    return this.call("PUT", `${learnerPath(id, learnerId)}/grade`, {
      json: { ...work, ...grade },
    });
  }

  clearGrade(id: string, learnerId: string, work: WorkRef): Promise<void> {
    return this.call(
      "DELETE",
      `${learnerPath(id, learnerId)}/grade?${workQuery(work)}`,
    );
  }
}

const sitePath = (id: string) => `/api/projects/${encodeURIComponent(id)}/site`;

const learnerPath = (id: string, learnerId: string) =>
  `/api/projects/${encodeURIComponent(id)}/learners/${encodeURIComponent(learnerId)}`;

const workQuery = (work: WorkRef) =>
  `page=${encodeURIComponent(work.page)}&assignment=${encodeURIComponent(work.assignment)}`;

/** The API path of the file a learner handed in with their work. */
export const handedInFilePath = (id: string, learnerId: string, work: WorkRef) =>
  `${learnerPath(id, learnerId)}/file?${workQuery(work)}`;

/** On the desktop the Rust side gets the file and asks where to save it. */
export const desktopSaveFile: SaveFile = async (path, name) => {
  try {
    await invoke<boolean>("server_download", { path, name });
  } catch (error) {
    throw new ServerError(
      0,
      "download",
      typeof error === "string" ? error : String(error),
    );
  }
};
