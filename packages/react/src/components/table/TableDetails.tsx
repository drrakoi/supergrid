import { useId, useRef, useState, type ReactNode } from "react";
import { Button } from "../primitives/foundation.js";
import { Icon, type IconSource } from "../../icons/index.js";
import { Rail } from "./Rail.js";
import { logicalKey } from "../../hooks/useDirection.js";
import { useText } from "../../labels.js";

type Entry<T> = {
  label: string;
  icon?: IconSource;
  count?: (row: T) => number;
};

export function TableDetails<T, E extends Entry<T>>({
  entries,
  parent,
  layout = "tabs",
  active,
  onSelect,
  render,
}: {
  entries: readonly E[];
  parent: T;
  layout?: "tabs" | "stacked";
  active: number;
  onSelect: (i: number) => void;
  render: (entry: E, index: number) => ReactNode;
}) {
  const t = useText();
  const id = useId();
  const tabs = useRef<HTMLDivElement>(null);
  const [stacked, setStacked] = useState(layout === "stacked");
  const selected = entries[active] ? active : 0;
  // Mount on first visit, then preserve independent child controllers while switching tabs.
  const [visited, remember] = useState(
    () =>
      new Set(
        stacked ? entries.map((e) => e.label) : [entries[selected].label],
      ),
  );

  function select(index: number) {
    remember((old) => new Set(old).add(entries[index].label));
    onSelect(index);
  }

  function toggle() {
    if (!stacked) remember(new Set(entries.map((e) => e.label)));
    setStacked(!stacked);
  }

  const heading = (e: E) => (
    <>
      {e.icon && <Icon name={e.icon} />}
      {e.label}
      {e.count && <span className="sg-count">{e.count(parent)}</span>}
    </>
  );

  return (
    <div className="sg-relations">
      <Rail />
      <div className="sg-related-controls">
        {stacked ? (
          <h3>{heading(entries[0])}</h3>
        ) : (
          <div
            role="tablist"
            aria-label={t("Related tables")}
            ref={tabs}
            onKeyDown={(event) => {
              const len = entries.length;
              const key = logicalKey(event.key, event.currentTarget);
              const next =
                key === "ArrowRight"
                  ? (selected + 1) % len
                  : key === "ArrowLeft"
                    ? (selected + len - 1) % len
                    : event.key === "Home"
                      ? 0
                      : event.key === "End"
                        ? len - 1
                        : null;
              if (next === null) return;
              event.preventDefault();
              select(next);
              tabs.current
                ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
                [next]?.focus();
            }}
          >
            {entries.map((entry, index) => (
              <Button
                role="tab"
                id={id + "-tab-" + index}
                aria-controls={id + "-panel-" + index}
                tabIndex={selected === index ? 0 : -1}
                key={entry.label}
                variant="ghost"
                aria-selected={selected === index}
                onClick={() => select(index)}
              >
                {heading(entry)}
              </Button>
            ))}
          </div>
        )}
        {entries.length > 1 && (
          <Button
            className="sg-layout"
            variant="ghost"
            icon={stacked ? "tabs" : "stacked"}
            onClick={toggle}
          >
            {t(stacked ? "Use tabs" : "Show all")}
          </Button>
        )}
      </div>
      {entries.map((entry, index) => {
        const shown = stacked || selected === index;
        return (
          <section
            key={entry.label}
            hidden={!shown}
            id={id + "-panel-" + index}
            role={stacked ? "region" : "tabpanel"}
            aria-label={stacked ? entry.label : undefined}
            aria-labelledby={stacked ? undefined : id + "-tab-" + index}
            className="sg-relation"
          >
            {stacked && index > 0 && <h3>{heading(entry)}</h3>}
            {(shown || visited.has(entry.label)) && render(entry, index)}
          </section>
        );
      })}
    </div>
  );
}
