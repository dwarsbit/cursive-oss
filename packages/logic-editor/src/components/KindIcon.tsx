import type { Doc } from "@scholarkit/logic";
import { ListTree, Table2 } from "lucide-react";

export function KindIcon({ kind }: { kind: Doc["kind"] }) {
  const Icon = kind === "table" ? Table2 : ListTree;
  return <Icon aria-hidden />;
}
