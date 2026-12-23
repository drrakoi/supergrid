import { useEffect, useState } from "react";
import { useText } from "../../labels.js";

/** Long enough for the line to fill up and fade out. */
const LEAVE = 500;

/**
 * Two lights run along the line below the header while rows are updated. When
 * they arrive the line fills up and fades, instead of stopping halfway.
 */
export function FetchBar({ active }: { active: boolean }) {
  const t = useText();
  const [shown, setShown] = useState(active);
  if (active && !shown) setShown(true);

  useEffect(() => {
    if (active || !shown) return;
    const timer = setTimeout(() => setShown(false), LEAVE);
    return () => clearTimeout(timer);
  }, [active, shown]);

  return (
    <>
      <span className="sg-sr-only" role="status">
        {active && t("Updating…")}
      </span>
      {shown && (
        <div
          className="sg-fetch"
          data-done={active ? undefined : ""}
          aria-hidden="true"
        >
          <i />
          <i />
        </div>
      )}
    </>
  );
}
