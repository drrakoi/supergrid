import { Select as Base } from "@base-ui/react/select";
import { Icon } from "../../icons/index.js";
import { usePortal } from "./foundation.js";

export function Select({
  label,
  options,
  value,
  onChange,
  name,
  defaultOpen,
  onOpenChange,
  autoFocus,
}: {
  label: string;
  options: readonly { value: string; label: string }[];
  value: string;
  onChange?: (value: string) => void;
  name?: string;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  autoFocus?: boolean;
}) {
  return (
    <Base.Root
      items={options}
      name={name}
      value={value}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      onValueChange={(v) => {
        if (v != null) onChange?.(v);
      }}
    >
      <Base.Trigger
        aria-label={label}
        className="sg-button sg-select"
        autoFocus={autoFocus}
      >
        <Base.Value />
        <Icon name="collapse" />
      </Base.Trigger>
      <Base.Portal container={usePortal()}>
        <Base.Positioner
          alignItemWithTrigger={false}
          positionMethod="fixed"
          className="sg-layer"
          sideOffset={4}
        >
          <Base.Popup className="sg-popup">
            <Base.List>
              {options.map((o) => (
                <Base.Item className="sg-item" key={o.value} value={o.value}>
                  <Base.ItemText>{o.label}</Base.ItemText>
                  <Base.ItemIndicator>
                    <Icon name="check" />
                  </Base.ItemIndicator>
                </Base.Item>
              ))}
            </Base.List>
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  );
}
