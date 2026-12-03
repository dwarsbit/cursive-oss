import { layoutGraph, type LayoutOptions } from "@scholarkit/editor/lib/graph-layout";
import type { Graph } from "@scholarkit/editor/lib/graph";

/** Lays out a big map away from the page, so typing never waits for it. */
export interface LayoutRequest {
  id: number;
  graph: Graph;
  options: LayoutOptions;
}

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<LayoutRequest>) => void) | null;
  postMessage: (message: unknown) => void;
};

scope.onmessage = ({ data }) => {
  scope.postMessage({ id: data.id, placed: layoutGraph(data.graph, data.options) });
};
