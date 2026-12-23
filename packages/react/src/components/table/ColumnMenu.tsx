import { useDirection } from "@base-ui/react/direction-provider";
import type { GridApi, SortRule } from "@supergrid/core";
import type { GridField, Pin } from "../../config/fields.js";
import { IconButton } from "../primitives/foundation.js";
import { Dropdown } from "../primitives/overlays.js";
import { useText } from "../../labels.js";

/** Everything one column can do. The trigger doubles as the sort marker. */
export function ColumnMenu<T extends object>({
  field: { id, label, column, groupable },
  pin,
  grid,
  rules,
  icon,
  sortable,
  grouped,
}: {
  field: GridField<T>;
  pin: Pin;
  grid: GridApi<T>;
  rules: readonly SortRule[];
  icon: string;
  sortable: boolean;
  grouped: boolean;
}) {
  const t = useText();
  const rtl = useDirection() === "rtl";
  const pinnable = column.pinnable !== false;
  const hideable = column.hideable !== false;
  const sorted = rules.some((rule) => rule.key === id);

  return (
    <Dropdown>
      <Dropdown.Trigger>
        <IconButton
          className="sg-column-menu"
          icon={icon}
          data-sorted={sorted || undefined}
          label={t("{column} column menu", { column: label })}
        />
      </Dropdown.Trigger>
      <Dropdown.Content
        align={
          (column.align ?? (rtl ? "right" : "left")) ===
          (rtl ? "left" : "right")
            ? "end"
            : "start"
        }
      >
        {sortable && (
          <>
            <Dropdown.Item icon="sortAsc" onClick={() => grid.sort(id, "asc")}>
              {t("Sort ascending")}
            </Dropdown.Item>
            <Dropdown.Item
              icon="sortDesc"
              onClick={() => grid.sort(id, "desc")}
            >
              {t("Sort descending")}
            </Dropdown.Item>
            {sorted && (
              <Dropdown.Item
                icon="close"
                onClick={() =>
                  grid.setSort(rules.filter((rule) => rule.key !== id))
                }
              >
                {t("Clear sort")}
              </Dropdown.Item>
            )}
          </>
        )}
        {pinnable && (
          <>
            {sortable && <Dropdown.Separator />}
            {pin !== "left" && (
              <Dropdown.Item
                icon={rtl ? "pinRight" : "pinLeft"}
                onClick={() => grid.pinColumn(id, "left")}
              >
                {t(rtl ? "Pin right" : "Pin left")}
              </Dropdown.Item>
            )}
            {pin !== "right" && (
              <Dropdown.Item
                icon={rtl ? "pinLeft" : "pinRight"}
                onClick={() => grid.pinColumn(id, "right")}
              >
                {t(rtl ? "Pin left" : "Pin right")}
              </Dropdown.Item>
            )}
            {pin && (
              <Dropdown.Item
                icon="unpin"
                onClick={() => grid.pinColumn(id, false)}
              >
                {t("Unpin")}
              </Dropdown.Item>
            )}
          </>
        )}
        {(groupable || hideable) && (sortable || pinnable) && (
          <Dropdown.Separator />
        )}
        {groupable && (
          <Dropdown.Item
            icon="group"
            onClick={() => grid.groupBy(grouped ? null : id)}
          >
            {grouped
              ? t("Stop grouping")
              : t("Group by {column}", { column: label.toLowerCase() })}
          </Dropdown.Item>
        )}
        {hideable && (
          <Dropdown.Item icon="hide" onClick={() => grid.hideColumn(id)}>
            {t("Hide column")}
          </Dropdown.Item>
        )}
      </Dropdown.Content>
    </Dropdown>
  );
}
