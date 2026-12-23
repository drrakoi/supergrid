import { useTable } from "@supergrid/react";
import { columns, type Order } from "./orders";

export function OrderCards({ orders }: { orders: Order[] }) {
  const table = useTable({
    data: orders,
    columns,
    pagination: { pageSize: 6 },
  });

  return (
    <>
      <input
        aria-label="Search orders"
        value={table.state.search}
        onChange={(event) => table.grid.search(event.target.value)}
      />
      {table.rows.map((row) => (
        <article key={row.id}>
          {table.columns.map((column) => (
            <p key={column.id}>{table.render(column, row)}</p>
          ))}
        </article>
      ))}
      <button disabled={table.page <= 1} onClick={table.grid.previousPage}>
        Previous
      </button>
      <button
        disabled={table.page >= table.pageCount}
        onClick={table.grid.nextPage}
      >
        Next
      </button>
    </>
  );
}
