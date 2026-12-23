import { useEffect, useState } from "react";
import type { GridApi, Id, State } from "@supergrid/core";
import type { GridField } from "../config/fields.js";
import { useText } from "../labels.js";
import type { EditOptions, SuperTableProps } from "../types.js";
import type { TableModel } from "./useTableModel.js";

/** Turn a new cell value into a change to its row. */
export function patchOf<T extends object>(
  field: GridField<T>,
  row: T,
  value: unknown,
): Partial<T> {
  const { column } = field;
  return "update" in column && column.update
    ? column.update(value, row)
    : ({ [field.id]: value } as Partial<T>);
}

/** Whether a cell may change, and the reason if the column gives one. */
export function permission<T extends object>(
  { column }: GridField<T>,
  row: T,
): { allowed: boolean; reason?: string } {
  const update = "update" in column && column.update;
  if (column.key === undefined && !update) return { allowed: false };
  const answer =
    typeof column.editable === "function"
      ? column.editable(row)
      : column.editable !== false;
  return typeof answer === "string"
    ? { allowed: false, reason: answer }
    : { allowed: answer };
}

export interface CellChange<T extends object> {
  id: Id;
  field: GridField<T>;
  value: unknown;
}

export interface EditFailure {
  message: string;
  retry: () => void;
}

export type Edits<T extends object> = ReturnType<typeof useEdits<T>>;

/** Change many cells at once, and collect edits until they are saved. */
export function useEdits<T extends object>(
  editable: SuperTableProps<T>["editable"],
  grid: GridApi<T>,
  state: State<T>,
  model: TableModel<T>,
) {
  const t = useText();
  const options: EditOptions<T> = typeof editable === "object" ? editable : {};
  const draft = options.mode === "draft";
  const [failure, setFailure] = useState<EditFailure>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const { drafts } = model;

  useEffect(() => {
    if (!drafts.size) setError(undefined);
  }, [drafts]);

  async function persist(
    changes: readonly { id: Id; row: T; previous: T }[],
  ): Promise<void> {
    if (options.onSaveAll) await options.onSaveAll(changes);
    else
      await Promise.all(
        changes.map(({ row, previous }) => options.onSave?.(row, previous)),
      );
  }

  /** Several edits as one undo step, kept only if they can be saved. */
  function apply(changes: readonly CellChange<T>[]) {
    if (!changes.length) return;
    const rows = new Map(model.rows.map((row) => [row.id, row.data]));
    const edited = new Map<Id, { row: T; previous: T; patch: Partial<T> }>();
    for (const { id, field, value } of changes) {
      const previous = edited.get(id)?.previous ?? rows.get(id);
      if (!previous) continue;
      const row = edited.get(id)?.row ?? previous;
      // Two cells may change the same property, as the days of a week do.
      const patch = patchOf(field, row, value);
      edited.set(id, {
        previous,
        row: { ...row, ...patch },
        patch: { ...edited.get(id)?.patch, ...patch },
      });
    }
    const undo = grid.applyEdits(
      [...edited].map(([id, { patch }]) => [id, patch] as const),
    );
    if (draft || !(options.onSave || options.onSaveAll)) return;
    setFailure(undefined);
    persist([...edited].map(([id, edit]) => ({ id, ...edit }))).catch(() => {
      undo();
      setFailure({
        message: t("Unable to save"),
        retry: () => apply(changes),
      });
    });
  }

  async function save() {
    if (busy || !drafts.size) return;
    const { changes } = grid.getState();
    setBusy(true);
    setError(undefined);
    try {
      await persist([...drafts].map(([id, item]) => ({ id, ...item })));
      grid.markSaved(changes);
    } catch (reason) {
      setError(
        reason instanceof Error && reason.message
          ? reason.message
          : t("Unable to save"),
      );
    } finally {
      setBusy(false);
    }
  }

  return {
    draft,
    drafts,
    apply,
    save,
    busy,
    error,
    failure,
    setFailure,
    discard: grid.discard,
    editing: state.editing,
  };
}
