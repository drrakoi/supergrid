import {
  useEffect,
  useRef,
  useState,
  type ComponentPropsWithoutRef,
} from "react";
import { Input } from "./foundation.js";

type Props = Omit<
  ComponentPropsWithoutRef<typeof Input>,
  "value" | "defaultValue" | "onChange" | "trailing"
> & {
  value: string;
  delay?: number;
  onCommit: (value: string) => void;
  /** Rendered after the input. Receives the text being typed and a setter. */
  trailing?: (
    draft: string,
    commit: (value: string) => void,
  ) => React.ReactNode;
};

/** An input that reports its value after a pause, on Enter or on blur. */
export function DebouncedInput({
  value,
  delay = 250,
  onCommit,
  trailing,
  onBlur,
  onKeyDown,
  ...props
}: Props) {
  const [draft, setDraft] = useState(value);
  const pending = useRef<string | undefined>(undefined);
  const latest = useRef(onCommit);

  useEffect(() => {
    latest.current = onCommit;
  });

  useEffect(() => {
    pending.current = undefined;
    setDraft(value);
  }, [value]);

  function flush() {
    if (pending.current === undefined) return;
    const next = pending.current;
    pending.current = undefined;
    latest.current(next);
  }

  function commit(next: string) {
    setDraft(next);
    pending.current = next;
    flush();
  }

  useEffect(() => {
    if (pending.current === undefined) return;
    const timer = setTimeout(flush, delay);
    return () => clearTimeout(timer);
  }, [draft, delay]);

  return (
    <Input
      {...props}
      value={draft}
      onChange={(event) => {
        const next = event.target.value;
        pending.current = next === value ? undefined : next;
        setDraft(next);
      }}
      onBlur={(event) => {
        flush();
        onBlur?.(event);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter" && !event.nativeEvent.isComposing) flush();
        onKeyDown?.(event);
      }}
      trailing={trailing?.(draft, commit)}
    />
  );
}
