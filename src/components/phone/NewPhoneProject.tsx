import { useState } from "react";
import { LayoutGrid } from "lucide-react";
import { NewProjectSheet, type PhoneProject } from "@scholarkit/mobile";
import type { AccountServer } from "@scholarkit/editor/lib/account";
import { TemplateTiles } from "@scholarkit/editor/components/StartPage";
import { t } from "@scholarkit/i18n";
import type { serverStore } from "@/lib/server-store";
import { templatePages, TEMPLATES } from "@/templates";
import { BLANK, FEATURED, tileOf } from "../StartTemplates";

/** The template's pages, written to the phone's copy, which sends them to the account. */
async function fill(
  store: ReturnType<typeof serverStore>,
  pages: Record<string, string>,
): Promise<void> {
  try {
    await store.load();
    for (const [path, source] of Object.entries(pages))
      await store.writePage(path, source);
    // On the phone within a moment; opening the project sends what the account lacks.
    for (let wait = 0; wait < 50 && !store.saved(); wait++)
      await new Promise((done) => setTimeout(done, 100));
  } finally {
    store.close();
  }
}

/** New project on the phone: a name and a template, as in the browser. */
export function NewPhoneProject({
  server,
  openStore,
  onMade,
  onClose,
}: {
  server: Pick<AccountServer, "createProject">;
  openStore: (id: string) => ReturnType<typeof serverStore>;
  onMade: (project: PhoneProject) => void;
  onClose: () => void;
}) {
  const [start, setStart] = useState(BLANK);
  const [all, setAll] = useState(false);
  const shown = all
    ? [
        ...FEATURED,
        ...TEMPLATES.map(({ id }) => id).filter((id) => !FEATURED.includes(id)),
      ]
    : FEATURED;
  return (
    <NewProjectSheet
      title={t("New project")}
      placeholder={t("Lecture notes")}
      create={t("Create project")}
      make={(name) => server.createProject(name, "online")}
      fill={async (id) => {
        if (start !== BLANK) await fill(openStore(id), templatePages(start));
      }}
      onMade={onMade}
      onClose={onClose}
    >
      <div className="cursive-phone-templates">
        <span className="phone-field-label" aria-hidden>
          {t("Start with")}
        </span>
        <TemplateTiles
          label={t("Start with")}
          tiles={[{ id: BLANK, name: t("Blank"), look: "blank" }, ...shown.map(tileOf)]}
          value={start}
          onChange={setStart}
          more={
            all
              ? undefined
              : {
                  label: t("More templates…"),
                  icon: <LayoutGrid aria-hidden />,
                  onClick: () => setAll(true),
                }
          }
        />
      </div>
    </NewProjectSheet>
  );
}
