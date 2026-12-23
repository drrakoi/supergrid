import {
  createContext,
  useContext,
  forwardRef,
  type ComponentPropsWithoutRef as Props,
  type ReactNode,
  type RefObject,
} from "react";
import { Checkbox as BaseCheckbox } from "@base-ui/react/checkbox";
import { Switch as BaseSwitch } from "@base-ui/react/switch";
import { Icon, type IconSource } from "../icons/index.js";

export const PortalContext = createContext<
  RefObject<HTMLElement | null> | undefined
>(undefined);

export const usePortal = () => useContext(PortalContext);

type ButtonProps = Props<"button"> & {
  icon?: IconSource;
  variant?: "primary" | "danger" | "ghost";
  busy?: boolean;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  function Button(
    { icon, variant, busy, children, className = "", disabled, ...props },
    ref,
  ) {
    return (
      <button
        type="button"
        {...props}
        ref={ref}
        disabled={busy || disabled}
        aria-busy={busy}
        data-variant={variant}
        className={"sg-button " + className}
      >
        {busy ? <Spinner /> : icon && <Icon name={icon} />}
        {children}
      </button>
    );
  },
);

export const IconButton = forwardRef<
  HTMLButtonElement,
  ButtonProps & { icon: IconSource; label: string }
>(function IconButton({ label, className = "", ...props }, ref) {
  return (
    <Button
      variant="ghost"
      aria-label={label}
      title={label}
      {...props}
      className={"sg-square " + className}
      ref={ref}
    />
  );
});

export function Input({
  icon,
  className = "",
  ...props
}: Props<"input"> & { icon?: IconSource }) {
  const input = <input className={"sg-input " + className} {...props} />;
  return icon ? (
    <span className="sg-input-wrap">
      <Icon name={icon} />
      {input}
    </span>
  ) : (
    input
  );
}

export function Label(props: Props<"label">) {
  return <label className="sg-label" {...props} />;
}

export function Spinner() {
  return <span className="sg-spinner" aria-hidden />;
}

export function Skeleton() {
  return <div className="sg-skeleton" aria-hidden />;
}

export function Badge({
  children,
  variant,
}: {
  children: ReactNode;
  variant?: string;
}) {
  return (
    <span className="sg-badge" data-tone={variant}>
      {children}
    </span>
  );
}

export function Avatar({ src, name = "" }: { src?: string; name?: string }) {
  return src ? (
    <img className="sg-avatar" src={src} alt={name} />
  ) : (
    <b className="sg-avatar" aria-hidden>
      {name
        .split(" ")
        .slice(0, 2)
        .map((p) => p[0])}
    </b>
  );
}

export function Progress({ value }: { value: number }) {
  return (
    <progress
      className="sg-progress"
      aria-label="Progress"
      max={100}
      value={value}
    />
  );
}

export function Checkbox(props: BaseCheckbox.Root.Props) {
  return (
    <BaseCheckbox.Root className="sg-checkbox" {...props}>
      <BaseCheckbox.Indicator>
        <Icon name={props.indeterminate ? "minus" : "check"} />
      </BaseCheckbox.Indicator>
    </BaseCheckbox.Root>
  );
}

export function Switch(props: BaseSwitch.Root.Props) {
  return (
    <BaseSwitch.Root className="sg-switch" {...props}>
      <BaseSwitch.Thumb className="sg-thumb" />
    </BaseSwitch.Root>
  );
}

export function Toolbar({ children }: { children: ReactNode }) {
  return (
    <div className="sg-tools" role="group" aria-label="Grid controls">
      {children}
    </div>
  );
}
