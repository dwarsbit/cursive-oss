import {
  citationsInMarkdown,
  citedIn,
  type Cited,
  type CitedWork,
} from "@scholarkit/assistant";
import { passagesOf } from "@scholarkit/editor/references/passages";
import {
  familyName,
  pageReferences,
  type Reference,
} from "@scholarkit/editor/references/reference";

/** A reference as the check finds its work: by its Binder item, and by its details. */
function workOf(ref: Reference): CitedWork {
  const first = ref.author[0] ?? ref.editor[0] ?? "";
  const work = {
    ...(ref.doi ? { doi: ref.doi } : {}),
    ...(ref.title ? { title: ref.title } : {}),
    ...(ref.year ? { year: ref.year } : {}),
    ...(first ? { author: familyName(first) } : {}),
  };
  return {
    author: ref.author.length ? ref.author : ref.editor,
    year: ref.year,
    source: ref.binder
      ? { binder: ref.binder.id, item: ref.binder.item, path: ref.binder.path, work }
      : { work },
    passages: passagesOf(ref) !== null,
  };
}

/** The citations of one page, each with the reference the page keeps for it. */
export function citedOnPage(path: string, markdown: string): Cited[] {
  const found = citationsInMarkdown(markdown);
  if (!found.length) return [];
  const refs = new Map(pageReferences(markdown).map((ref) => [ref.key, ref]));
  return citedIn(path, found, (key) => {
    const ref = refs.get(key);
    return ref ? workOf(ref) : null;
  });
}
