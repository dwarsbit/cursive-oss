import { isDesktop } from "@scholarkit/editor/lib/platform";
import { WritingChecks, WritingStore, type SendGrammar } from "@scholarkit/writing";
import { loadDictionary } from "@scholarkit/writing/dictionaries";

/**
 * Cursive's writing settings on this device. Grammar is on in the browser, where the project is on
 * our server already; in the desktop app you turn it on, because it sends text there.
 */
const store = new WritingStore("cursive", !isDesktop);

/** The checks of one project; grammar only with `send`, for an account. */
export const writingChecks = (project: string, send?: SendGrammar) =>
  new WritingChecks(store, project, loadDictionary, send);
