import { SuperTable, type Labels } from "@supergrid/react";
import { columns, type Order } from "./orders";

// Keyed by the English text. Missing texts stay English.
const german: Labels = {
  "Search…": "Suchen…",
  "{count} rows": "{count} Zeilen",
  "Page {page} of {pages}": "Seite {page} von {pages}",
};

export function Orders({ orders }: { orders: Order[] }) {
  return (
    <SuperTable
      data={orders}
      columns={columns}
      labels={german}
      locale="de-DE"
    />
  );
}
