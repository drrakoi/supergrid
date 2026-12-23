import { defineColumns } from "@supergrid/react";

export type Order = {
  id: number;
  item: string;
  status: "Open" | "Paid" | "Late";
  total: number;
  placed: string; // "2026-01-15"
};

// Keep columns outside the component, so they stay the same between renders.
export const columns = defineColumns<Order>([
  { key: "item", validate: (value) => !value && "Enter a name" },
  {
    key: "status",
    type: "badge",
    filter: { type: "multi-select", faceted: true },
    options: [
      { label: "Open", value: "Open", variant: "info" },
      { label: "Paid", value: "Paid", variant: "success" },
      { label: "Late", value: "Late", variant: "danger" },
    ],
  },
  { key: "total", type: "currency", currency: "EUR", align: "right" },
  { key: "placed", type: "date" },
]);
