import type { Doc } from "@scholarkit/logic";
import { LookContext } from "../lib/look";
import type { View } from "../lib/views";
import { ProofView } from "./ProofView";
import { SettingsDialog } from "./SettingsDialog";
import { TableView } from "./TableView";

/** A document with everything to do with it; it changes in the store around it. */
export function DocView({
  doc,
  view,
  onView,
  settings,
  onSettings,
}: {
  doc: Doc;
  view: View;
  onView: (view: View) => void;
  /** Whether the dialog with its signs and rules is open. */
  settings: boolean;
  onSettings: (open: boolean) => void;
}) {
  const open = () => onSettings(true);
  return (
    <LookContext value={doc.look}>
      {doc.kind === "table" ? (
        <TableView key={doc.id} doc={doc} view={view} onSettings={open} />
      ) : (
        <ProofView
          key={doc.id}
          doc={doc}
          view={view}
          onView={onView}
          onSettings={open}
        />
      )}
      {settings && <SettingsDialog doc={doc} onClose={() => onSettings(false)} />}
    </LookContext>
  );
}
