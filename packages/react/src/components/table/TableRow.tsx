import type { ReactNode } from "react";
import type { GridApi, Row, State } from "@supergrid/core";
import { actionPin, pinStyle } from "../../config/fields.js";
import type { Selection } from "../../config/resolve.js";
import type { createFormatters } from "../../formatters.js";
import type { TableModel } from "../../hooks/useTableModel.js";
import type { SuperTableProps } from "../../types.js";
import { Checkbox, IconButton } from "../primitives/foundation.js";
import {
  ContextContent,
  ContextMenu,
  Dropdown,
} from "../primitives/overlays.js";
import type { EditFailure } from "../../hooks/useEdits.js";
import { TableCell } from "./TableCell.js";
import { useText } from "../../labels.js";

export function TableRow<T extends object, C extends object>({
  item,
  row: { id, data },
  first,
  props,
  grid,
  state,
  model: { columns, pins, groupField, folded, drafts, feed },
  changes,
  selection,
  formatters,
  height,
  open,
  selected,
  nested,
  menu,
  context,
  actions,
  details,
  setFailure,
}: {
  /** Shared by the row and its details, so both are measured together. */
  item: string;
  row: Row<T>;
  first: boolean;
  props: SuperTableProps<T, C>;
  grid: GridApi<T>;
  state: State<T>;
  model: TableModel<T>;
  selection: Selection<T>;
  /** Unsaved edits of a row in a feed. */
  changes?: Partial<T>;
  formatters: ReturnType<typeof createFormatters>;
  height?: number;
  open: boolean;
  selected: boolean;
  nested: boolean;
  menu: boolean;
  context: boolean;
  actions: ReactNode;
  details: ReactNode;
  setFailure: (failure: EditFailure | undefined) => void;
}) {
  const t = useText();
  const end = actionPin(pins, menu);
  const span =
    columns.length +
    Number(nested) +
    Number(!!selection) +
    Number(!!props.actions);

  return (
    <>
      <ContextMenu enabled={context}>
        <tr
          style={{ height }}
          data-item={item}
          className={props.rowClassName?.(data)}
          data-expanded={open || !!details || undefined}
          aria-selected={selection ? selected : undefined}
        >
          {nested && (
            <td
              className="sg-utility"
              data-pin="left"
              style={pinStyle("left", "details")}
            >
              <IconButton
                className="sg-expander"
                icon={open ? "collapse" : "expand"}
                aria-expanded={open}
                label={t("Toggle details")}
                data-tip={undefined}
                onClick={() => (open ? grid.collapse(id) : grid.expand(id))}
              />
            </td>
          )}
          {selection && (
            <td
              className="sg-utility"
              data-pin="left"
              style={pinStyle("left", "select")}
            >
              <Checkbox
                aria-label={t("Select {row}", { row: id })}
                disabled={!selection.allowed(data)}
                checked={selected}
                onCheckedChange={(checked) => grid.select(id, checked)}
              />
            </td>
          )}
          {columns.map((field, index) => (
            <TableCell
              key={field.id}
              field={field}
              index={index}
              pin={pins[index]}
              id={id}
              row={data}
              feed={feed}
              changes={changes}
              first={first && index === 0}
              grid={grid}
              state={state}
              grouped={!!groupField}
              folded={folded.has(field.id)}
              previous={drafts.get(id)?.previous}
              highlight={
                typeof props.highlightChanges === "object"
                  ? props.highlightChanges.includes(field.id)
                  : props.highlightChanges
              }
              ranges={props.ranges}
              editable={props.editable}
              formatters={formatters}
              setFailure={setFailure}
            />
          ))}
          {props.actions && (
            <ActionCell
              pinned={end}
              custom={!!props.slots?.actions}
              menu={menu}
              context={context}
              hover={props.actionMode === "hover"}
            >
              {actions}
            </ActionCell>
          )}
        </tr>
      </ContextMenu>
      {(open || !!details) && (
        <tr data-item={item} data-from={open ? undefined : "cell"}>
          <td className="sg-details" colSpan={span}>
            {details}
          </td>
        </tr>
      )}
    </>
  );
}

/** Built-in actions render their own menus. Custom slots are wrapped here. */
function ActionCell({
  pinned,
  custom,
  menu,
  context,
  hover,
  children,
}: {
  pinned?: "right";
  custom: boolean;
  menu: boolean;
  context: boolean;
  hover: boolean;
  children: ReactNode;
}) {
  const t = useText();
  const className = menu
    ? "sg-utility sg-actions"
    : hover
      ? "sg-hover"
      : undefined;
  return (
    <td
      className={className}
      data-pin={pinned}
      style={pinStyle(pinned, "actions")}
    >
      {custom && context && <ContextContent>{children}</ContextContent>}
      {custom && menu ? (
        <Dropdown>
          <Dropdown.Trigger>
            <IconButton data-row-actions label={t("Actions")} icon="actions" />
          </Dropdown.Trigger>
          <Dropdown.Content>{children}</Dropdown.Content>
        </Dropdown>
      ) : (
        children
      )}
    </td>
  );
}
