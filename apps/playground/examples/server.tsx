import type { Source } from "@supergrid/core";
import { SuperTable } from "@supergrid/react";
import { columns, type Order } from "./orders";

// The query holds page, size, search, sort and filters.
const loadOrders: Source<Order> = async ({ signal, ...query }) => {
  const response = await fetch("/api/orders", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(query),
    signal,
  });
  if (!response.ok) throw new Error("Orders could not be loaded.");
  return response.json(); // { rows, total, facets? }
};

export function Orders() {
  return <SuperTable data={loadOrders} columns={columns} selection />;
}
