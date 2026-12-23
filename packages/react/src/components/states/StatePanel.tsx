import type { CSSProperties } from "react";
import { Icon, type IconSource } from "../../icons/index.js";
import type { StateMessage } from "../../types.js";
import { Button } from "../primitives/foundation.js";

/** The message shown in place of rows. */
export function StatePanel({
  icon,
  title,
  description,
  action,
}: StateMessage & { icon: IconSource }) {
  return (
    <div className="sg-state">
      <span className="sg-ghosts" aria-hidden="true" />
      <span className="sg-state-icon">
        <Icon name={icon} />
      </span>
      <strong>{title}</strong>
      {description && <p>{description}</p>}
      {action && (
        <Button icon={action.icon} onClick={() => void action.onClick()}>
          {action.label}
        </Button>
      )}
    </div>
  );
}

/** Placeholder rows that keep the table's height while the first page loads. */
export function SkeletonRows({
  count,
  before,
  aligns,
  after,
}: {
  count: number;
  /** How many columns of row controls come first. */
  before: number;
  /** The alignment of each data column. */
  aligns: readonly CSSProperties["textAlign"][];
  after: number;
}) {
  const controls = (length: number, side: string) =>
    Array.from({ length }, (_, index) => (
      <td key={side + index} className="sg-utility">
        <span className="sg-skeleton-line" />
      </td>
    ));
  return Array.from({ length: count }, (_, row) => (
    <tr
      key={row}
      className="sg-skeleton-row"
      aria-hidden="true"
      style={{ "--sg-delay": `${row * 70}ms` } as CSSProperties}
    >
      {controls(before, "before")}
      {aligns.map((textAlign, column) => (
        <td key={column} style={{ textAlign }}>
          <span
            className="sg-skeleton-line"
            // Varied widths read as text rather than as a solid block.
            style={{ width: `${40 + ((row * 3 + column * 5) % 5) * 8}%` }}
          />
        </td>
      ))}
      {controls(after, "after")}
    </tr>
  ));
}
