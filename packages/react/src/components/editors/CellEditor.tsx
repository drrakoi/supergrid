import { useId, useRef, useState } from "react";
import type { GridField } from "../../config/fields.js";
import { Input } from "../primitives/foundation.js";
import { Select } from "../primitives/select.js";
import { fromDraft, toDraft, type EditorKind } from "./values.js";
import { useText } from "../../labels.js";

export function CellEditor<T extends object>({
  field,
  kind,
  row,
  value,
  seed,
  close,
  save,
}: {
  field: GridField<T>;
  kind: EditorKind;
  row: T;
  value: unknown;
  /** Starting text, when typing on the cell opened the editor. */
  seed?: string;
  /**
   * Leave the editor. Keyboard exits return focus to the cell, or to the one
   * reached with the given arrow key.
   */
  close: (refocus: boolean, move?: string) => void;
  save: (updated: unknown) => Promise<void>;
}) {
  const t = useText();
  const id = useId();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const done = useRef(false);
  const initial = toDraft(kind, value);
  const input =
    typeof field.column.input === "object" ? field.column.input : undefined;
  const label = t("Edit {column}", { column: field.label });

  async function commit(draft: string, refocus: boolean, move?: string) {
    if (done.current) return;
    if (draft === initial) {
      done.current = true;
      close(refocus, move);
      return;
    }
    const parsed = fromDraft(kind, draft, field, value);
    const problem =
      "error" in parsed
        ? t(parsed.error)
        : field.column.validate?.(parsed.value, row);
    if (problem) {
      setError(problem);
      return;
    }
    done.current = true;
    setBusy(true);
    setError(undefined);
    try {
      await save((parsed as { value: unknown }).value);
      close(refocus, move);
    } catch (reason) {
      // Stay open so the text is not lost.
      done.current = false;
      setBusy(false);
      setError(
        reason instanceof Error && reason.message
          ? reason.message
          : t("Unable to save"),
      );
    }
  }

  const message = error && (
    <span className="sg-cell-error" id={id} role="alert">
      {error}
    </span>
  );

  if (kind === "options")
    return (
      <span className="sg-editor">
        <Select
          label={label}
          defaultOpen
          autoFocus
          value={initial}
          options={
            field.options?.map((option) => ({
              label: option.label,
              value: String(option.value),
            })) ?? [
              { label: t("Yes"), value: "true" },
              { label: t("No"), value: "false" },
            ]
          }
          onChange={(next) => void commit(next, true)}
          onOpenChange={(open) => {
            // Choosing a value reports the change before the list closes.
            if (!open && !done.current) close(true);
          }}
        />
        {message}
      </span>
    );

  return (
    <span className="sg-editor">
      <Input
        autoFocus
        icon={input?.icon}
        placeholder={input?.placeholder}
        aria-label={label}
        aria-invalid={!!error}
        aria-describedby={error ? id : undefined}
        aria-busy={busy}
        readOnly={busy}
        type={kind === "date" ? "date" : "text"}
        inputMode={kind === "number" ? "decimal" : undefined}
        // The column decides the width, so opening the editor moves nothing.
        size={1}
        style={{ textAlign: field.column.align }}
        defaultValue={seed ?? initial}
        onFocus={(event) => {
          const { value: text, type } = event.currentTarget;
          if (type === "date") return;
          event.currentTarget.setSelectionRange(
            seed === undefined ? 0 : text.length,
            text.length,
          );
        }}
        onChange={() => setError(undefined)}
        onKeyDown={(event) => {
          event.stopPropagation();
          if (event.key === "Escape") {
            done.current = true;
            close(true);
          }
          if (event.key === "Enter" && !event.nativeEvent.isComposing) {
            event.preventDefault();
            void commit(event.currentTarget.value, true, "ArrowDown");
          }
          if (event.key === "Tab") {
            event.preventDefault();
            void commit(
              event.currentTarget.value,
              true,
              event.shiftKey ? "ArrowLeft" : "ArrowRight",
            );
          }
        }}
        onBlur={(event) => void commit(event.currentTarget.value, false)}
      />
      {message}
    </span>
  );
}
