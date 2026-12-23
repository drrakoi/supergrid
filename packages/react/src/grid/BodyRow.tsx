import type { ReactNode } from "react";
import type { GridApi, Row, State } from "@supergrid/core";
import type { createFormatters } from "../formatters.js";
import type { Props } from "../types.js";
import { Checkbox, IconButton } from "../ui/foundation.js";
import { ContextContent, ContextMenu, Dropdown } from "../ui/overlays.js";
import { BodyCell } from "./BodyCell.js";
import type { GridField, Pin } from "./fields.js";

export function BodyRow<T extends object, C extends object>({
  row: { id, data },
  props,
  grid,
  state,
  columns,
  pins,
  formatters,
  height,
  open,
  selected,
  nested,
  menu,
  context,
  actions,
  details,
  setSaveFailed,
}: {
  row: Row<T>;
  props: Props<T, C>;
  grid: GridApi<T>;
  state: State<T>;
  columns: readonly GridField<T>[];
  pins: readonly Pin[];
  formatters: ReturnType<typeof createFormatters>;
  height?: number;
  open: boolean;
  selected: boolean;
  nested: boolean;
  menu: boolean;
  context: boolean;
  actions: ReactNode;
  details: ReactNode;
  setSaveFailed: (failed: boolean) => void;
}) {
  const { selectable } = props;
  const disabled =
    typeof selectable === "object" && !!selectable.disabled?.(data);
  const span =
    columns.length +
    Number(nested) +
    Number(!!selectable) +
    Number(!!props.actions);

  return (
    <>
      <ContextMenu enabled={context}>
        <tr
          style={{ height }}
          className={props.rowClassName?.(data)}
          data-expanded={open || undefined}
          aria-selected={selected}
        >
          {nested && (
            <td className="sg-utility">
              <IconButton
                className="sg-expander"
                icon={open ? "minus" : "add"}
                aria-expanded={open}
                label="Toggle details"
                onClick={() => (open ? grid.collapse(id) : grid.expand(id))}
              />
            </td>
          )}
          {selectable && (
            <td className="sg-utility">
              <Checkbox
                aria-label={"Select " + id}
                disabled={disabled}
                checked={selected}
                onCheckedChange={(checked) => grid.select(id, checked)}
              />
            </td>
          )}
          {columns.map((field, index) => (
            <BodyCell
              key={field.id}
              field={field}
              index={index}
              pin={pins[index]}
              id={id}
              row={data}
              grid={grid}
              state={state}
              editable={props.editable}
              formatters={formatters}
              setSaveFailed={setSaveFailed}
            />
          ))}
          {props.actions && (
            <ActionCell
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
      {open && (
        <tr>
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
  custom,
  menu,
  context,
  hover,
  children,
}: {
  custom: boolean;
  menu: boolean;
  context: boolean;
  hover: boolean;
  children: ReactNode;
}) {
  const className = menu
    ? "sg-utility sg-actions"
    : hover
      ? "sg-hover"
      : undefined;
  return (
    <td className={className}>
      {custom && context && <ContextContent>{children}</ContextContent>}
      {custom && menu ? (
        <Dropdown>
          <Dropdown.Trigger>
            <IconButton data-row-actions label="Actions" icon="actions" />
          </Dropdown.Trigger>
          <Dropdown.Content>{children}</Dropdown.Content>
        </Dropdown>
      ) : (
        children
      )}
    </td>
  );
}
