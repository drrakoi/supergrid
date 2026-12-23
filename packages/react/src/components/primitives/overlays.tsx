import { ContextMenu as Context } from "@base-ui/react/context-menu";
import type { ReactElement, ReactNode } from "react";
import { Menu } from "@base-ui/react/menu";
import { Popover as Pop } from "@base-ui/react/popover";
import { Dialog as Modal } from "@base-ui/react/dialog";
import { Icon, type IconSource } from "../../icons/index.js";
import { Button, usePortal } from "./foundation.js";
import { useText } from "../../labels.js";

type Overlay = { trigger: ReactElement; children: ReactNode };

export function Popover({
  trigger,
  children,
  label,
  align = "start",
  className = "",
  ...props
}: Overlay & {
  label: string;
  align?: "start" | "end";
  className?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}) {
  return (
    <Pop.Root {...props}>
      <Pop.Trigger render={trigger} />
      <Pop.Portal container={usePortal()}>
        <Pop.Positioner
          positionMethod="fixed"
          className="sg-layer"
          align={align}
          sideOffset={6}
        >
          <Pop.Popup
            className={"sg-popup sg-panel " + className}
            aria-label={label}
          >
            {children}
          </Pop.Popup>
        </Pop.Positioner>
      </Pop.Portal>
    </Pop.Root>
  );
}

function Content({
  children,
  align = "end",
}: {
  children: ReactNode;
  align?: "start" | "end";
}) {
  return (
    <Menu.Portal container={usePortal()}>
      <Menu.Positioner
        positionMethod="fixed"
        className="sg-layer"
        align={align}
        sideOffset={5}
      >
        <Menu.Popup className="sg-popup">{children}</Menu.Popup>
      </Menu.Positioner>
    </Menu.Portal>
  );
}

function Item({
  icon,
  variant,
  children,
  ...props
}: Menu.Item.Props & { icon?: IconSource; variant?: string }) {
  return (
    <Menu.Item className="sg-item" data-variant={variant} {...props}>
      {icon && <Icon name={icon} />}
      {children}
    </Menu.Item>
  );
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Menu.Group>
      <Menu.GroupLabel className="sg-group-label">{label}</Menu.GroupLabel>
      {children}
    </Menu.Group>
  );
}

function Choices<V extends string>({
  value,
  choices,
  onChange,
}: {
  value: V;
  choices: readonly { value: V; label: string; icon?: IconSource }[];
  onChange: (value: V) => void;
}) {
  return (
    <Menu.RadioGroup value={value} onValueChange={(next: V) => onChange(next)}>
      {choices.map((choice) => (
        <Menu.RadioItem
          key={choice.value}
          value={choice.value}
          className="sg-item"
          closeOnClick
        >
          {choice.icon && <Icon name={choice.icon} />}
          {choice.label}
          <Menu.RadioItemIndicator className="sg-item-check">
            <Icon name="check" />
          </Menu.RadioItemIndicator>
        </Menu.RadioItem>
      ))}
    </Menu.RadioGroup>
  );
}

export const Dropdown = Object.assign(
  function Dropdown({ children }: { children: ReactNode }) {
    return <Menu.Root modal={false}>{children}</Menu.Root>;
  },
  {
    Trigger: ({ children }: { children: ReactElement }) => (
      <Menu.Trigger render={children} />
    ),
    Content,
    Item,
    Group,
    Choices,
    Separator: () => <Menu.Separator className="sg-separator" />,
  },
);

type DialogProps = {
  title: string;
  description?: string;
  children: ReactNode;
  onClose: () => void;
  open: boolean;
};

export function Dialog({
  title,
  description,
  children,
  onClose,
  open,
}: DialogProps) {
  return (
    <Modal.Root
      open={open}
      onOpenChange={(value) => {
        if (!value) onClose();
      }}
    >
      <Modal.Portal container={usePortal()}>
        <Modal.Backdrop className="sg-backdrop" />
        <Modal.Popup className="sg-dialog">
          <Modal.Title>{title}</Modal.Title>
          {description && <Modal.Description>{description}</Modal.Description>}
          {children}
        </Modal.Popup>
      </Modal.Portal>
    </Modal.Root>
  );
}

export function ConfirmDialog({
  confirmLabel,
  onConfirm,
  variant,
  ...props
}: Omit<DialogProps, "children"> & {
  confirmLabel: string;
  onConfirm: () => void;
  variant?: "primary" | "danger";
}) {
  const t = useText();
  return (
    <Dialog {...props}>
      <div className="sg-line">
        <Button onClick={props.onClose}>{t("Cancel")}</Button>
        <Button variant={variant ?? "primary"} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </div>
    </Dialog>
  );
}

export function ContextMenu({
  children,
  enabled,
}: {
  children: ReactElement;
  enabled: boolean;
}) {
  return enabled ? (
    <Context.Root>
      <Context.Trigger render={children} />
    </Context.Root>
  ) : (
    children
  );
}

export function ContextContent({ children }: { children: ReactNode }) {
  return (
    <Context.Portal container={usePortal()}>
      <Context.Positioner positionMethod="fixed" className="sg-layer">
        <Context.Popup className="sg-popup">{children}</Context.Popup>
      </Context.Positioner>
    </Context.Portal>
  );
}
