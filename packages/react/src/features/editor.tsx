import { Input } from "../ui/foundation.js";

export function GridCellEditor({
  label,
  value,
  cancel,
  save,
  onError,
}: {
  label: string;
  value: unknown;
  cancel: () => void;
  save: (updated: unknown) => Promise<void>;
  onError: () => void;
}) {
  return (
    <Input
      autoFocus
      aria-label={label}
      defaultValue={String(value ?? "")}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.currentTarget.dataset.cancel = "1";
          cancel();
        }
        if (e.key === "Enter" && !e.nativeEvent.isComposing) {
          e.preventDefault();
          e.currentTarget.blur();
        }
      }}
      onBlur={async (e) => {
        if (e.currentTarget.dataset.cancel) return;
        const text = e.target.value;
        const updated =
          typeof value === "number"
            ? Number(text)
            : typeof value === "boolean"
              ? text === "true"
              : text;
        if (typeof updated === "number" && !Number.isFinite(updated)) {
          onError();
          return;
        }
        try {
          await save(updated);
        } catch {
          onError();
        }
      }}
    />
  );
}
