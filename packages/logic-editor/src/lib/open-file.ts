import { t } from "@scholarkit/i18n";
import { readDoc } from "@scholarkit/logic";
import { pickFile, toast } from "@scholarkit/small-app";
import type { Doc } from "@scholarkit/logic";

export const FILE_END = ".logic";

/** Asks for a file and opens it. */
export async function openFile(add: (doc: Doc) => void) {
  const file = await pickFile(`${FILE_END},.json`);
  if (file) await openLogic(file, add);
}

/** Far more than any proof someone wrote. */
const MOST_BYTES = 2_000_000;

export async function openLogic(file: File, add: (doc: Doc) => void) {
  let doc = null;
  if (file.size <= MOST_BYTES)
    try {
      doc = readDoc(JSON.parse(await file.text()));
    } catch {
      // Not our file: said below.
    }
  if (doc) add(doc);
  else
    toast({
      text: t("“{name}” isn’t a file from Logic. Pick one that ends in {end}.", {
        name: file.name,
        end: FILE_END,
      }),
    });
}
