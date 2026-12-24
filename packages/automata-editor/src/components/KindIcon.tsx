import type { Doc } from "@scholarkit/automata";
import {
  ArrowRightLeft,
  Layers,
  ListTree,
  Sprout,
  Tally5,
  Waypoints,
} from "lucide-react";

const ICONS = {
  fa: Waypoints,
  pda: Layers,
  tm: Tally5,
  grammar: ListTree,
  lsystem: Sprout,
  conversion: ArrowRightLeft,
};

export function KindIcon({ kind }: { kind: Doc["kind"] }) {
  const Icon = ICONS[kind];
  return <Icon aria-hidden />;
}
