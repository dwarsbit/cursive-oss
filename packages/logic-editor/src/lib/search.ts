import type { Search } from "@scholarkit/logic";
import { useEffect, useState } from "react";

/** Looks for a counterexample to an argument. Null while it does, or when there is no argument. */
export function useCounterexample(
  argument: { premises: string[]; conclusion: string } | null,
): Search | null {
  const key = argument && JSON.stringify(argument);
  const [found, setFound] = useState<{ key: string; search: Search } | null>(null);
  useEffect(() => {
    if (!key) return;
    let worker: Worker | undefined;
    // Not for every letter someone types.
    const timer = window.setTimeout(() => {
      worker = new Worker(new URL("./search.worker.ts", import.meta.url), {
        type: "module",
      });
      worker.onmessage = ({ data }: MessageEvent<Search>) =>
        setFound({ key, search: data });
      worker.postMessage(JSON.parse(key));
    }, 250);
    return () => {
      window.clearTimeout(timer);
      worker?.terminate();
    };
  }, [key]);
  return found && found.key === key ? found.search : null;
}
