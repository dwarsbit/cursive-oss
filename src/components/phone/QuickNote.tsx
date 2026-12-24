import { useMemo, useState } from "react";
import { ChevronDown } from "lucide-react";
import { Sheet, haptic } from "@scholarkit/mobile";
import { t } from "@scholarkit/i18n";
import type { Project } from "@/lib/project";
import { keepChoice, lastChoice, noteChoices, writeNote } from "@/lib/quick-note";

/**
 * Quick note (mock 10): from the + button or the app icon's shortcut, a title and a text that go
 * into a new page, or at the end of a page opened lately.
 */
export function QuickNote({
  id,
  project,
  write,
  onSaved,
  onClose,
}: {
  id: string;
  project: Project;
  write: (path: string, source: string) => void;
  /** The page the note went to. */
  onSaved: (path: string) => void;
  onClose: () => void;
}) {
  const choices = useMemo(() => noteChoices(id, project), [id, project]);
  const [picked, setPicked] = useState(() => {
    const last = lastChoice(id);
    return choices.some((choice) => choice.value === last) ? last! : choices[0]!.value;
  });
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const choice = choices.find((entry) => entry.value === picked) ?? choices[0]!;
  const empty = !title.trim() && !text.trim();

  const save = () => {
    if (empty) return;
    const note = writeNote(project, choice.target, title, text);
    if (!note) return;
    write(note.path, note.source);
    keepChoice(id, choice.value);
    haptic("success");
    onSaved(note.path);
  };

  return (
    <Sheet
      title={t("Quick note")}
      onClose={onClose}
      action={
        <button type="button" className="phone-link" disabled={empty} onClick={save}>
          {t("Save")}
        </button>
      }
    >
      <ul className="phone-list">
        <li>
          <label className="phone-row cursive-phone-pick">
            <span className="flex-1">{t("Add to")}</span>
            <span className="cursive-phone-pick-value">
              {choice.label}
              <ChevronDown aria-hidden />
            </span>
            <select
              value={choice.value}
              onChange={(event) => setPicked(event.target.value)}
              aria-label={t("Add to")}
            >
              {choices.map((entry) => (
                <option key={entry.value} value={entry.value}>
                  {entry.label}
                </option>
              ))}
            </select>
          </label>
        </li>
      </ul>
      <input
        className="cursive-phone-note-title phone-large"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder={t("Title")}
        aria-label={t("Title")}
        enterKeyHint="next"
      />
      <textarea
        className="cursive-phone-note-text phone-large"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={t("Write your note")}
        aria-label={t("Note")}
        rows={5}
        autoFocus
      />
    </Sheet>
  );
}
