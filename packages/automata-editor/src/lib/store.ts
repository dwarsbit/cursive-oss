import type { Doc } from "@scholarkit/automata";
import type { DocStore } from "@scholarkit/small-app";
import { createContext, useContext } from "react";

/** The documents the screens work on: an app's own, or those of a dialog. */
export const StoreContext = createContext<DocStore<Doc> | null>(null);

export function useStore(): DocStore<Doc> {
  const store = useContext(StoreContext);
  if (!store) throw new Error("StoreContext is missing");
  return store;
}
