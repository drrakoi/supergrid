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
import { Icon, type IconSource } from "../../icons/index.js";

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
      data-tip={label}
      {...props}
      className={"sg-square " + className}
      ref={ref}
    />
  );
});

export const Input = forwardRef<
  HTMLInputElement,
  Props<"input"> & { icon?: IconSource; trailing?: ReactNode }
>(function Input({ icon, trailing, className = "", ...props }, ref) {
  const input = (
    <input ref={ref} className={"sg-input " + className} {...props} />
  );
  return icon ? (
    <span className="sg-input-wrap">
      <Icon name={icon} />
      {input}
      {trailing}
    </span>
  ) : (
    input
  );
});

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
  icon,
}: {
  children: ReactNode;
  variant?: string;
  /** Replaces the dot. */
  icon?: IconSource;
}) {
  return (
    <span className="sg-badge" data-tone={variant}>
      {icon && <Icon name={icon} />}
      {children}
    </span>
  );
}

/** Choose one of a few options that are all visible. */
export function Segments<V extends string>({
  label,
  value,
  options,
  onChange,
  compact,
}: {
  label: string;
  value: V;
  options: readonly { value: V; label: string; icon?: IconSource }[];
  onChange: (value: V) => void;
  /** Show options that have an icon without their label. */
  compact?: boolean;
}) {
  return (
    <div className="sg-segments" role="group" aria-label={label}>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-label={option.label}
          data-tip={compact && option.icon ? option.label : undefined}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.icon && <Icon name={option.icon} />}
          {!(compact && option.icon) && option.label}
        </button>
      ))}
    </div>
  );
}

/** One of three colors that stays with the name wherever the row moves. */
function avatarColor(name: string) {
  let sum = 0;
  for (const letter of name) sum += letter.codePointAt(0)!;
  return sum % 3;
}

export function Avatar({ src, name = "" }: { src?: string; name?: string }) {
  return src ? (
    <img className="sg-avatar" src={src} alt={name} />
  ) : (
    <b className="sg-avatar" data-color={avatarColor(name)} aria-hidden>
      {name
        .split(" ")
        .slice(0, 2)
        .map((p) => p[0])}
    </b>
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
