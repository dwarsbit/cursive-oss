import { dressed, type Look } from "@scholarkit/logic";
import { createContext, useContext } from "react";

/** How the document on screen writes its signs. */
export const LookContext = createContext<Look>({});

/** Puts the signs of the document's look in a text. */
export const useDress = () => {
  const look = useContext(LookContext);
  return (text: string) => dressed(text, look);
};
