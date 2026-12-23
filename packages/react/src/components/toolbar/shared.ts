import type { GridApi, State } from "@supergrid/core";
import type { GridField } from "../../config/fields.js";
import type { createFormatters } from "../../formatters.js";
import type { FacetOption } from "../../hooks/useTableModel.js";

export interface FilterControls<T extends object> {
  grid: GridApi<T>;
  state: State<T>;
  fields: readonly GridField<T>[];
  facet: (field: GridField<T>) => FacetOption[];
  formatters: ReturnType<typeof createFormatters>;
}
