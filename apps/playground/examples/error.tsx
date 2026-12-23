import type { Source } from "@supergrid/core";
import { SuperTable } from "@supergrid/react";
import { columns, type Order } from "./orders";

export function Orders({ load }: { load: Source<Order> }) {
  return (
    <SuperTable
      data={load} // If it throws, the table shows the error and a retry button.
      columns={columns}
      states={{
        error: {
          title: "Orders are not available",
          description: "Check your connection and try again.",
        },
      }}
    />
  );
}
