import { useState, useRef } from "react";
import type { Action } from "../types.js";
import { Button, IconButton } from "../ui/foundation.js";
import { Dropdown, ConfirmDialog, ContextContent } from "../ui/overlays.js";

export function Actions<T>({
  items = [],
  row,
  menu = false,
  context = false,
}: {
  items?: Action<T>[];
  row: T;
  menu?: boolean;
  context?: boolean;
}) {
  const [busy, setBusy] = useState<string>();
  const [failed, setFailed] = useState(false);
  const [pending, setPending] = useState<Action<T>>();
  const lock = useRef(false);

  async function run(a: Action<T>) {
    if (lock.current || a.disabled?.(row)) return;
    lock.current = true;
    setBusy(a.label);
    setFailed(false);
    try {
      await a.onClick(row);
    } catch {
      setFailed(true);
    } finally {
      lock.current = false;
      setBusy(undefined);
    }
  }

  const info =
    typeof pending?.confirm === "object" ? pending.confirm : undefined;
  const controls = items
    .filter((a) => a.visible?.(row) !== false)
    .map((a) => {
      const props = {
        icon: a.icon,
        variant: a.variant,
        disabled: busy !== undefined || a.disabled?.(row),
        onClick: () => (a.confirm ? setPending(a) : void run(a)),
      };
      return menu ? (
        <Dropdown.Item key={a.label} {...props}>
          {a.label}
        </Dropdown.Item>
      ) : (
        <Button key={a.label} {...props} busy={busy === a.label}>
          {a.label}
        </Button>
      );
    });
  if (!controls.length) return null;

  return (
    <>
      {menu ? (
        <Dropdown>
          <Dropdown.Trigger>
            <IconButton
              data-row-actions
              icon="actions"
              label="Actions"
              busy={busy !== undefined}
            />
          </Dropdown.Trigger>
          <Dropdown.Content>{controls}</Dropdown.Content>
        </Dropdown>
      ) : (
        controls
      )}
      {context && <ContextContent>{controls}</ContextContent>}
      {failed && <span role="alert">Action failed</span>}
      {pending && (
        <ConfirmDialog
          open
          title={info?.title ?? pending.label + "?"}
          description={info?.description}
          variant={pending.variant}
          confirmLabel={info?.confirmLabel ?? pending.label}
          onClose={() => setPending(undefined)}
          onConfirm={() => {
            setPending(undefined);
            void run(pending);
          }}
        />
      )}
    </>
  );
}
