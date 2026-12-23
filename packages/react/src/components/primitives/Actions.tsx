import { useState, useRef, type ReactNode } from "react";
import type { Action } from "../../types.js";
import { Button, IconButton } from "./foundation.js";
import { Dropdown, ConfirmDialog, ContextContent } from "./overlays.js";
import { useText } from "../../labels.js";

export function Actions<T>({
  items = [],
  row,
  menu = false,
  context = false,
  compact = false,
  label,
  before,
}: {
  items?: readonly Action<T>[];
  row: T;
  menu?: boolean;
  context?: boolean;
  /** Show actions that have an icon without their label. */
  compact?: boolean;
  /** Name of the menu. */
  label?: string;
  /** Items at the start of the menu. */
  before?: ReactNode;
}) {
  const t = useText();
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
      ) : compact && a.icon ? (
        <IconButton
          key={a.label}
          {...props}
          className="sg-bulk-action"
          icon={a.icon}
          label={a.label}
          busy={busy === a.label}
        />
      ) : (
        <Button key={a.label} {...props} busy={busy === a.label}>
          {a.label}
        </Button>
      );
    });
  if (!controls.length && !before) return null;

  return (
    <>
      {menu ? (
        <Dropdown>
          <Dropdown.Trigger>
            <IconButton
              data-row-actions={label ? undefined : true}
              icon="actions"
              label={label ?? t("Actions")}
              busy={busy !== undefined}
            />
          </Dropdown.Trigger>
          <Dropdown.Content>
            {before}
            {before && controls.length > 0 && <Dropdown.Separator />}
            {controls}
          </Dropdown.Content>
        </Dropdown>
      ) : (
        controls
      )}
      {context && <ContextContent>{controls}</ContextContent>}
      {failed && <span role="alert">{t("Action failed")}</span>}
      {pending && (
        <ConfirmDialog
          open
          title={info?.title ?? t("{action}?", { action: pending.label })}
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
