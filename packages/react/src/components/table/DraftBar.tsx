import { useText } from "../../labels.js";
import { Icon } from "../../icons/index.js";
import { Button } from "../primitives/foundation.js";

/** Save or drop every unsaved edit of a table, right below its rows. */
export function DraftBar({
  cells,
  rows,
  busy,
  error,
  onSave,
  onDiscard,
}: {
  cells: number;
  rows: number;
  busy: boolean;
  error?: string;
  onSave: () => void;
  onDiscard: () => void;
}) {
  const t = useText();
  if (!cells) return null;
  return (
    <div className="sg-drafts" role="group" aria-label={t("Unsaved changes")}>
      <span role="status" className="sg-drafts-count">
        <Icon name="edit" />
        {t(cells === 1 ? "{count} unsaved change" : "{count} unsaved changes", {
          count: cells,
        })}
        {rows > 1 && <small>{t("in {count} rows", { count: rows })}</small>}
      </span>
      {error && (
        <span role="alert" className="sg-drafts-error">
          {error}
        </span>
      )}
      <Button disabled={busy} icon="undo" onClick={onDiscard}>
        {t("Discard")}
      </Button>
      <Button
        variant="primary"
        icon="check"
        busy={busy}
        data-tip={isMac() ? "⌘S" : "Ctrl+S"}
        onClick={onSave}
      >
        {t("Save changes")}
      </Button>
    </div>
  );
}

const isMac = () =>
  typeof navigator !== "undefined" && /Mac|iP/.test(navigator.platform);
