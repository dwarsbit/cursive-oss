import { useEffect, useRef, useState } from "react";
import type { Graph } from "@scholarkit/editor/lib/graph";
import { layoutGraph, type Placed } from "@scholarkit/editor/lib/graph-layout";
import type { LayoutRequest } from "./map-layout.worker";

/** The box a project's map is laid out in: bigger for more dots, wider than high. */
export function layoutBox(dots: number): { width: number; height: number } {
  const side = Math.max(640, Math.sqrt(dots) * 92);
  return { width: Math.round(side * 1.3), height: Math.round(side * 0.9) };
}

/**
 * Where the dots of a project's map sit. The layout runs in a worker,
 * so a big project lays out in the background; until it's done, the
 * last layout stays. The dots of the last layout start where they were.
 */
export function useMapLayout(graph: Graph | null): {
  placed: Map<string, Placed> | null;
  busy: boolean;
} {
  // The last layout, and the graph it is of.
  const [laid, setLaid] = useState<{
    graph: Graph;
    placed: Map<string, Placed>;
  } | null>(null);
  const last = useRef<Map<string, Placed> | null>(null);
  const worker = useRef<Worker | null>(null);
  const asked = useRef(0);

  useEffect(
    () => () => {
      worker.current?.terminate();
      worker.current = null;
    },
    [],
  );

  useEffect(() => {
    if (!graph) return;
    const options = {
      ...layoutBox(graph.dots.length),
      ...(last.current ? { start: last.current } : {}),
    };
    const id = ++asked.current;
    const done = (placed: Map<string, Placed>) => {
      if (id !== asked.current) return;
      last.current = placed;
      setLaid({ graph, placed });
    };
    if (typeof Worker === "undefined") {
      // No workers here, as in tests: lay out a moment later, on this thread.
      const timer = setTimeout(() => done(layoutGraph(graph, options)));
      return () => clearTimeout(timer);
    }
    worker.current ??= new Worker(new URL("./map-layout.worker.ts", import.meta.url), {
      type: "module",
    });
    const current = worker.current;
    const listen = (
      event: MessageEvent<{ id: number; placed: Map<string, Placed> }>,
    ) => {
      if (event.data.id === id) done(event.data.placed);
    };
    current.addEventListener("message", listen);
    // Only what the layout reads travels to the worker.
    const request: LayoutRequest = {
      id,
      graph: {
        dots: graph.dots.map((dot) => ({
          id: dot.id,
          kind: dot.kind,
          label: "",
          folder: "",
        })),
        lines: graph.lines.map(({ from, to, kind }) => ({ from, to, kind })),
      },
      options,
    };
    current.postMessage(request);
    return () => current.removeEventListener("message", listen);
  }, [graph]);

  return {
    placed: laid?.placed ?? null,
    busy: Boolean(graph) && laid?.graph !== graph,
  };
}
