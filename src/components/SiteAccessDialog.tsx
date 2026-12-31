import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { AtSign, Copy, GraduationCap, RefreshCw, UserPlus, X } from "lucide-react";
import { AgreementNotice, useAgreement } from "@scholarkit/account-menu";
import { coursePath } from "@scholarkit/account-menu/addresses";
import {
  BUTTON,
  Dialog,
  messageOf,
  PRIMARY_BUTTON,
} from "@scholarkit/editor/components/Dialog";
import { cn } from "@scholarkit/editor/lib/cn";
import { currentLanguage, msg, t, tn } from "@scholarkit/i18n";
import { Select } from "@scholarkit/editor/components/Select";
import type {
  Server,
  SiteAccess,
  SiteAccessKind,
  SiteCourse,
  SiteReader,
} from "@/lib/server";
import {
  invitation,
  PASSWORD_LEAST,
  PASSWORD_MOST,
  peopleAndEndings,
  readReaders,
  suggestPassword,
} from "@/lib/site-access";
import { accessOffer, PlansLink } from "./SiteLookParts";

export const ACCESS_KINDS: { id: SiteAccessKind; label: string; hint: string }[] = [
  {
    id: "open",
    label: msg("Anyone with the address"),
    hint: msg("The site is public."),
  },
  {
    id: "password",
    label: msg("Anyone with the password"),
    hint: msg("One password for everyone. We don't know who reads."),
  },
  {
    id: "list",
    label: msg("Only people on your list"),
    hint: msg("Each person signs in with their email address and a code."),
  },
  {
    id: "course",
    label: msg("Students of a course"),
    hint: msg("The list is the course's. Who you add there can view the site."),
  },
];

/** What a plan has or hasn't: a course's students are a list too. */
const planPart = (kind: Exclude<SiteAccessKind, "open">) =>
  kind === "password" ? "password" : "list";
/** Someone who signs in by email gets in. */
const byEmail = (kind: SiteAccessKind) => kind === "list" || kind === "course";

/** The lines of a list that show before "Show all". */
const FEW = 4;

const day = (iso: string) =>
  new Date(iso).toLocaleDateString(currentLanguage(), {
    month: "short",
    day: "numeric",
  });

const FOOTER = "-mx-4 mt-4 -mb-4 flex items-center gap-2 border-t px-4 py-3";

/**
 * The Publish dialog's page for who can view the site. The choice works once it is saved, and
 * people go on and off the list at once: nothing here waits for publishing.
 */
export function SiteAccessDialog({
  server,
  projectId,
  initial,
  url,
  below = 0,
  openPlans,
  openPage,
  onChange,
  onBack,
  onClose,
}: {
  server: Server;
  projectId: string;
  initial: SiteAccess;
  /** Where readers find the site; null before it is published. */
  url: string | null;
  /** How many sites are below it; "all" the owner's others when it is their front page. */
  below?: number | "all";
  openPlans: () => void;
  /** Opens a page of the account in the browser, named by its path. */
  openPage: (path: string) => void;
  onChange: (access: SiteAccess) => void;
  onBack: () => void;
  onClose: () => void;
}) {
  const [access, setAccess] = useState(initial);
  const [kind, setKind] = useState(initial.kind);
  const [password, setPassword] = useState(() => initial.password ?? suggestPassword());
  /** The course picked here; null leaves the site with the ones it has. */
  const [course, setCourse] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const { standing } = useAgreement();
  const passwordField = useId();

  const take = (next: SiteAccess) => {
    setAccess(next);
    onChange(next);
  };
  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setProblem(null);
    try {
      await work();
    } catch (error) {
      setProblem(messageOf(error));
    } finally {
      setBusy(false);
    }
  };

  // Accepted in this dialog: the list is ready then.
  const waits = access.list === "agreement" && !standing?.covered;
  // What the site has already stays its own on a lower plan.
  const locked = (id: SiteAccessKind) =>
    id !== "open" &&
    id !== access.kind &&
    !(byEmail(id) && byEmail(access.kind)) &&
    !access.allowed[planPart(id)];
  const anyLocked = ACCESS_KINDS.some(({ id }) => locked(id));
  const onlyOpen =
    access.kind === "open" && ACCESS_KINDS.slice(1).every(({ id }) => locked(id));
  const ended = access.kind !== "open" && !access.allowed[planPart(access.kind)];

  const trimmed = password.trim();
  const unsaved =
    kind !== access.kind ||
    (kind === "password" && trimmed !== access.password) ||
    (kind === "course" && course !== null);
  const save = () =>
    server.setSiteAccess(projectId, kind, {
      password:
        kind === "password" && trimmed !== access.password ? trimmed : undefined,
      courses: kind === "course" && course ? [course] : undefined,
    });
  const canSave =
    !busy &&
    (kind !== "password" || trimmed.length >= PASSWORD_LEAST) &&
    !(byEmail(kind) && !byEmail(access.kind) && waits) &&
    (kind !== "course" || course !== null || access.courses.length > 0);

  const copy = () => {
    if (!url) return;
    // Asked for before the wait: Safari refuses the clipboard after one.
    void navigator.clipboard.writeText(invitation(url, trimmed)).then(
      () => setCopied(true),
      () => undefined,
    );
    if (unsaved) void run(async () => take(await save()));
  };
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(timer);
  }, [copied]);

  if (adding)
    return (
      <AddPeople
        server={server}
        projectId={projectId}
        onAdded={(next) => {
          take(next);
          setAdding(false);
        }}
        onBack={() => setAdding(false)}
        onClose={onClose}
      />
    );

  return (
    <Dialog
      title={t("Who can view")}
      onClose={onClose}
      onBack={onBack}
      className="publish-dialog"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (onlyOpen || !unsaved) onBack();
          else if (canSave)
            void run(async () => {
              take(await save());
              onBack();
            });
        }}
      >
        <div
          className="mt-3 overflow-hidden rounded-lg border"
          role="radiogroup"
          aria-label={t("Who can view")}
        >
          {ACCESS_KINDS.map(({ id, label, hint }) =>
            // This server can't send codes.
            byEmail(id) && access.list === "off" && access.kind !== id ? null : (
              <div
                key={id}
                className={cn(
                  "border-t px-3 py-2.5 first:border-t-0",
                  kind === id && "bg-tint-soft",
                )}
              >
                <label
                  className={cn(
                    "flex gap-2.5",
                    locked(id) ? "cursor-default" : "cursor-pointer",
                  )}
                >
                  <input
                    type="radio"
                    name="site-access"
                    className="mt-0.5 size-4 flex-none accent-tint"
                    checked={kind === id}
                    disabled={locked(id) || busy}
                    onChange={() => setKind(id)}
                  />
                  <span className="min-w-0 text-[13px]">
                    <span className="font-medium">{t(label)}</span>
                    {locked(id) && (
                      <span className="ml-1.5 rounded-full bg-tint-soft px-1.5 text-2xs leading-[18px] font-medium text-tint-foreground">
                        {id === "password" ? "Plus" : "Pro"}
                      </span>
                    )}
                    <span className="block text-xs text-muted-foreground">
                      {t(hint)}
                    </span>
                  </span>
                </label>
                {kind === id && id === "password" && (
                  <div className="mt-2.5 pl-6.5">
                    <label htmlFor={passwordField} className="text-xs font-medium">
                      {t("Password")}
                    </label>
                    <div className="mt-1 flex gap-2">
                      <div className="flex h-8 min-w-0 flex-1 items-center rounded-md border bg-background focus-within:border-ring">
                        <input
                          id={passwordField}
                          value={password}
                          onChange={(event) => setPassword(event.target.value)}
                          maxLength={PASSWORD_MOST}
                          spellCheck={false}
                          autoCapitalize="none"
                          autoComplete="off"
                          className="h-full min-w-0 flex-1 bg-transparent pl-2 text-[13px] outline-none"
                        />
                        <button
                          type="button"
                          className="grid size-7 flex-none place-items-center rounded-md text-muted-foreground hover:text-foreground"
                          aria-label={t("Suggest another password")}
                          title={t("Suggest another password")}
                          onClick={() => setPassword(suggestPassword())}
                        >
                          <RefreshCw className="size-3.5" aria-hidden />
                        </button>
                      </div>
                      {url && (
                        <button
                          type="button"
                          className={cn(
                            BUTTON,
                            "inline-flex flex-none items-center gap-1.5",
                          )}
                          disabled={busy || trimmed.length < PASSWORD_LEAST}
                          title={t(
                            "The site's address and the password, to send to your readers",
                          )}
                          onClick={copy}
                        >
                          <Copy className="size-3.5" aria-hidden />
                          <span aria-live="polite">
                            {copied
                              ? t("Copied")
                              : unsaved
                                ? t("Save and copy")
                                : t("Copy invitation")}
                          </span>
                        </button>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {trimmed.length < PASSWORD_LEAST
                        ? t("Use at least {count} characters.", {
                            count: PASSWORD_LEAST,
                          })
                        : t("A new password signs everyone out.")}
                    </p>
                  </div>
                )}
                {kind === id && id === "list" && (
                  <div className="mt-2.5 pl-6.5">
                    {waits ? (
                      <AgreementNotice about="readers" />
                    ) : (
                      <Readers
                        readers={access.readers}
                        busy={busy}
                        onAdd={access.allowed.list ? () => setAdding(true) : null}
                        onRemove={(reader) =>
                          void run(async () =>
                            take(await server.removeSiteReader(projectId, reader.id)),
                          )
                        }
                      />
                    )}
                  </div>
                )}
                {kind === id && id === "course" && (
                  <div className="mt-2.5 pl-6.5">
                    {waits ? (
                      <AgreementNotice about="readers" />
                    ) : (
                      <CoursePick
                        server={server}
                        projectId={projectId}
                        current={access.courses}
                        chosen={course}
                        onChoose={setCourse}
                        openPage={openPage}
                      />
                    )}
                  </div>
                )}
              </div>
            ),
          )}
        </div>

        {ended ? (
          <Note>
            {t(
              "This isn't part of your plan now. The site stays closed as it is, and you can always open it.",
            )}{" "}
            <PlansLink onClick={openPlans} offer={accessOffer(access.kind)} />
          </Note>
        ) : (
          anyLocked && (
            <Note>
              {onlyOpen
                ? t(
                    "Plus closes a site with a password. Pro also with a list of people or a course.",
                  )
                : t("Pro also closes a site with a list of people or a course.")}{" "}
              <PlansLink
                onClick={openPlans}
                offer={accessOffer(onlyOpen ? "password" : "list")}
              />
            </Note>
          )
        )}
        {below !== 0 && kind !== "open" && (
          <Note>
            {below === "all"
              ? t(
                  "This closes only this site. Your other sites keep their own setting.",
                )
              : tn(
                  below,
                  "This closes only this site. The site below it keeps its own setting.",
                  "This closes only this site. The {count} sites below it keep their own settings.",
                )}
          </Note>
        )}
        {url && access.kind === "open" && kind !== "open" && (
          <Note>
            {t(
              "The site was open until now. What others saved or a search engine kept is out of our reach.",
            )}
          </Note>
        )}
        {kind === "list" &&
          access.kind !== "list" &&
          access.readers.length === 0 &&
          !waits && (
            <Note>{t("Nobody is on the list yet, so nobody can view the site.")}</Note>
          )}
        {kind === "course" && access.kind !== "course" && !waits && (
          <Note>
            {t(
              "From then on only people on the course's list can join it, also for its quizzes and assignments.",
            )}
          </Note>
        )}
        {problem && (
          <p className="mt-3 text-[13px] text-destructive" role="alert">
            {problem}
          </p>
        )}

        <div className={FOOTER}>
          {onlyOpen ? (
            <>
              <span className="flex-1" />
              <button type="submit" className={BUTTON}>
                {t("Done")}
              </button>
            </>
          ) : (
            <>
              <span className="min-w-0 flex-1 text-xs text-muted-foreground">
                {t("Works at once. No need to publish again.")}
              </span>
              <button type="button" className={BUTTON} onClick={onBack}>
                {t("Cancel")}
              </button>
              <button type="submit" className={PRIMARY_BUTTON} disabled={!canSave}>
                {t("Save")}
              </button>
            </>
          )}
        </div>
      </form>
    </Dialog>
  );
}

const Note = ({ children }: { children: ReactNode }) => (
  <p className="mt-2 text-xs text-muted-foreground">{children}</p>
);

const students = (count: number) => tn(count, "{count} student", "{count} students");

/** Which course's students can view the site, and the way to its list. */
function CoursePick({
  server,
  projectId,
  current,
  chosen,
  onChoose,
  openPage,
}: {
  server: Server;
  projectId: string;
  /** The courses this is the site of now. */
  current: SiteCourse[];
  chosen: string | null;
  onChoose: (course: string | null) => void;
  openPage: (path: string) => void;
}) {
  const [courses, setCourses] = useState<SiteCourse[] | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    server.siteCourses(projectId).then(
      (loaded) => live && setCourses(loaded),
      (error: unknown) => live && setProblem(messageOf(error)),
    );
    return () => {
      live = false;
    };
  }, [server, projectId]);

  if (problem)
    return (
      <p className="text-[13px] text-destructive" role="alert">
        {problem}
      </p>
    );
  if (!courses)
    return <p className="text-[13px] text-muted-foreground">{t("Loading…")}</p>;
  if (courses.length === 0)
    return (
      <div className="flex min-h-8 items-center gap-2">
        <span className="min-w-0 flex-1 text-[13px]">
          {t("You have no courses yet.")}
        </span>
        <button
          type="button"
          className={cn(BUTTON, "flex-none")}
          onClick={() => openPage(coursePath())}
        >
          {t("Open Courses")}
        </button>
      </div>
    );
  const several = current.length > 1;
  const value = chosen ?? (several ? SEVERAL : (current[0]?.id ?? ""));
  const one = courses.find(({ id }) => id === value);
  return (
    <>
      <Select
        aria-label={t("Course")}
        className="w-full"
        value={value}
        placeholder={t("Choose a course")}
        options={[
          ...(several
            ? [{ value: SEVERAL, label: current.map(({ name }) => name).join(", ") }]
            : []),
          ...courses.map(({ id, name, people }) => ({
            value: id,
            label: name,
            note: students(people),
          })),
        ]}
        onChange={(next) =>
          // What the site has already is no choice to save.
          onChoose(
            next === SEVERAL || (!several && next === current[0]?.id) ? null : next,
          )
        }
      />
      {one && (
        <button
          type="button"
          className="mt-1.5 text-xs font-medium underline underline-offset-2"
          onClick={() => openPage(coursePath(one.id, "students"))}
        >
          {t("Open the course's list")}
        </button>
      )}
    </>
  );
}
/** The site is of more than one course, and stays so. */
const SEVERAL = "several";

/** The list: endings first, then people, each with when they signed in. */
function Readers({
  readers,
  busy,
  onAdd,
  onRemove,
}: {
  readers: SiteReader[];
  busy: boolean;
  /** Null when the plan no longer has lists: people can still be taken off. */
  onAdd: (() => void) | null;
  onRemove: (reader: SiteReader) => void;
}) {
  const [all, setAll] = useState(false);
  const shown = all ? readers : readers.slice(0, FEW);
  return (
    <>
      <div className="flex min-h-8 items-center gap-2">
        <span className="min-w-0 flex-1 text-[13px]" role="status">
          {readers.length > 0 ? peopleAndEndings(readers) : t("Nobody yet")}
        </span>
        {onAdd && (
          <button
            type="button"
            className={cn(BUTTON, "inline-flex flex-none items-center gap-1.5")}
            disabled={busy}
            onClick={onAdd}
          >
            <UserPlus className="size-3.5" aria-hidden />
            {t("Add people…")}
          </button>
        )}
      </div>
      {readers.length > 0 && (
        <div className="mt-2 overflow-hidden rounded-lg border bg-background">
          <ul className="max-h-64 divide-y overflow-y-auto">
            {shown.map((reader) => {
              const ending = reader.email.startsWith("@");
              const first = ending
                ? reader.email.slice(1)
                : reader.name || reader.email;
              const second = ending
                ? t("Everyone with this ending")
                : reader.name
                  ? reader.email
                  : null;
              return (
                <li
                  key={reader.id}
                  className="flex items-center gap-2 py-1.5 pr-1.5 pl-3"
                >
                  {ending && (
                    <AtSign
                      className="size-4 flex-none text-muted-foreground"
                      aria-hidden
                    />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px]">{first}</span>
                    {second && (
                      <span className="block truncate text-xs text-muted-foreground">
                        {second}
                      </span>
                    )}
                  </span>
                  <span className="flex-none text-xs text-muted-foreground">
                    {ending
                      ? tn(reader.signedIn, "{count} signed in", "{count} signed in")
                      : reader.signedInAt
                        ? t("Signed in {day}", { day: day(reader.signedInAt) })
                        : t("Not yet")}
                  </span>
                  <button
                    type="button"
                    className="grid size-7 flex-none place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground disabled:opacity-50"
                    aria-label={t("Remove {name}", { name: first })}
                    title={t("Remove {name}", { name: first })}
                    disabled={busy}
                    onClick={() => onRemove(reader)}
                  >
                    <X className="size-3.5" aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
          {readers.length > FEW && !all && (
            <button
              type="button"
              className="block w-full border-t py-1.5 text-center text-[13px] font-medium underline underline-offset-2 hover:bg-muted"
              onClick={() => setAll(true)}
            >
              {t("Show all {count}", { count: readers.length })}
            </button>
          )}
        </div>
      )}
    </>
  );
}

function AddPeople({
  server,
  projectId,
  onAdded,
  onBack,
  onClose,
}: {
  server: Server;
  projectId: string;
  onAdded: (access: SiteAccess) => void;
  onBack: () => void;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const [courses, setCourses] = useState<SiteCourse[]>([]);
  const [choosing, setChoosing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const fieldId = useId();
  const { readers, unread } = readReaders(text);

  useEffect(() => {
    field.current?.focus();
    let current = true;
    // Without courses the button stays away.
    server.siteCourses(projectId).then(
      (loaded) => current && setCourses(loaded.filter(({ people }) => people > 0)),
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [server, projectId]);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setProblem(null);
    try {
      await work();
    } catch (error) {
      setProblem(messageOf(error));
    } finally {
      setBusy(false);
    }
  };
  const copyCourse = (id: string) =>
    run(async () => {
      const people = await server.siteCoursePeople(projectId, id);
      const lines = people.map(({ email, name }) =>
        name ? `${name.replace(/[,;<>"]/g, " ")}, ${email}` : email,
      );
      setText((known) => [known.trimEnd(), ...lines].filter(Boolean).join("\n") + "\n");
      setChoosing(false);
      field.current?.focus();
    });

  return (
    <Dialog
      title={t("Add people")}
      onClose={onClose}
      onBack={onBack}
      className="publish-dialog"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (readers.length > 0 && !busy)
            void run(async () =>
              onAdded(await server.addSiteReaders(projectId, readers)),
            );
        }}
      >
        <label
          htmlFor={fieldId}
          className="mt-1.5 block text-[13px] text-muted-foreground"
        >
          {t(
            "Paste email addresses, with a name if you like. Copy the columns from a spreadsheet, or put one on each line. Start with @ to let in everyone with that ending.",
          )}
        </label>
        <textarea
          ref={field}
          id={fieldId}
          value={text}
          onChange={(event) => setText(event.target.value)}
          rows={6}
          spellCheck={false}
          autoCapitalize="none"
          className="mt-2 block w-full resize-y rounded-md border bg-background px-2.5 py-2 text-[13px] leading-relaxed outline-none focus:border-ring"
        />
        {unread.length > 0 && (
          <p className="mt-1 text-xs text-destructive" role="status">
            {tn(
              unread.length,
              "{count} line has no email address we can use: {first}",
              "{count} lines have no email address we can use, such as: {first}",
              { first: unread[0]!.slice(0, 60) },
            )}
          </p>
        )}
        {courses.length > 0 &&
          (choosing ? (
            <ul className="mt-2 max-h-40 divide-y overflow-y-auto rounded-lg border">
              {courses.map((group) => (
                <li key={group.id}>
                  <button
                    type="button"
                    className="flex w-full items-center gap-2 px-3 py-1.5 text-left text-[13px] hover:bg-muted disabled:opacity-50"
                    disabled={busy}
                    onClick={() => void copyCourse(group.id)}
                  >
                    <span className="min-w-0 flex-1 truncate">{group.name}</span>
                    <span className="flex-none text-xs text-muted-foreground">
                      {students(group.people)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <button
              type="button"
              className={cn(BUTTON, "mt-2 inline-flex items-center gap-1.5")}
              onClick={() => setChoosing(true)}
            >
              <GraduationCap className="size-3.5" aria-hidden />
              {t("Copy from a course…")}
            </button>
          ))}
        <Note>
          {t("They get no email from us. Send them the site's address yourself.")}
        </Note>
        {problem && (
          <p className="mt-3 text-[13px] text-destructive" role="alert">
            {problem}
          </p>
        )}
        <div className={FOOTER}>
          <span className="flex-1" />
          <button type="button" className={BUTTON} onClick={onBack}>
            {t("Cancel")}
          </button>
          <button
            type="submit"
            className={PRIMARY_BUTTON}
            disabled={busy || readers.length === 0}
          >
            {readers.length === 0
              ? t("Add")
              : t("Add {people}", { people: peopleAndEndings(readers) })}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
