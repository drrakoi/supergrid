import { SuperTable, type Labels } from "@supergrid/react";
import { columns, type Order } from "./orders";

const arabic: Labels = {
  "Search…": "بحث…",
  "{count} rows": "{count} صفًا",
};

export function Orders({ orders }: { orders: Order[] }) {
  return (
    <SuperTable
      dir="rtl" // Not needed if the page already has dir="rtl".
      locale="ar-EG"
      labels={arabic}
      data={orders}
      columns={columns}
    />
  );
}
