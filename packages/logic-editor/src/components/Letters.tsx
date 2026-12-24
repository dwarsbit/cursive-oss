import { t } from "@scholarkit/i18n";
import type { Doc } from "@scholarkit/logic";
import { useStore } from "../lib/store";
import { Formula } from "./Math";

/** What each letter stands for, so that a row can be read as words. */
export function Letters({ doc, letters }: { doc: Doc; letters: readonly string[] }) {
  const { change } = useStore();
  if (!letters.length) return null;
  return (
    <div className="letters" role="group" aria-label={t("What the letters stand for")}>
      {letters.map((letter) => {
        const own = doc.letters[letter] ?? "";
        const placeholder = t("What it stands for");
        return (
          <label key={letter}>
            <Formula text={letter} />
            <span className="grow-field" data-value={own || placeholder}>
              <input
                value={own}
                size={1}
                maxLength={200}
                placeholder={placeholder}
                aria-label={t("What {letter} stands for", { letter })}
                onChange={(event) =>
                  change(
                    {
                      ...doc,
                      letters: { ...doc.letters, [letter]: event.target.value },
                    },
                    `letter:${letter}`,
                  )
                }
              />
            </span>
          </label>
        );
      })}
    </div>
  );
}
