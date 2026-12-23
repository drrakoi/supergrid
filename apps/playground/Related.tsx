import { useMemo } from "react";
import { Grid, defineColumns, useGrid, type Theme } from "@supergrid/react";

type RecordRow = {
  id: string;
  item: string;
  status: string;
  date: string;
  amount: number;
};

type Kind = "Orders" | "Invoices";
type Customer = { id: number; name: string; orders: number; createdAt: string };

function records(customer: Customer, kind: Kind) {
  const order = kind === "Orders";
  return Array.from({ length: order ? customer.orders : 2 }, (_, index) => {
    const number = customer.id + index * 1250;
    const date = new Date(customer.createdAt);
    date.setUTCDate(date.getUTCDate() + 7 * (index + 1));

    return {
      id: (order ? "SG-" : "INV-") + number,
      item: order
        ? [
            "Studio license",
            "Team seats × 3",
            "Cloud storage",
            "Priority support",
          ][(number + index) % 4]
        : ["Annual subscription", "Additional seats"][index],
      status: order
        ? index === 1
          ? "Shipped"
          : "Processing"
        : index === 0
          ? "Open"
          : "Paid",
      date: date.toISOString().slice(0, 10),
      amount: order
        ? [129, 84, 36, 75][(number + index) % 4]
        : [399, 48][index],
    };
  });
}

export function Related({
  kind,
  customer,
  theme,
  completed,
  mark,
}: {
  kind: Kind;
  customer: Customer;
  theme: Theme;
  completed: ReadonlySet<string>;
  mark: (ids: string[], done: boolean) => void;
}) {
  const grid = useGrid<RecordRow>();
  const orders = kind === "Orders";
  const done = orders ? "Fulfilled" : "Paid";
  const action = orders ? "Fulfill" : "Mark paid";
  const data = useMemo(
    () =>
      records(customer, kind).map((row) =>
        completed.has(row.id) ? { ...row, status: done } : row,
      ),
    [customer, kind, completed, done],
  );
  const columns = useMemo(
    () =>
      defineColumns<RecordRow>([
        {
          key: "id",
          label: orders ? "Order" : "Invoice",
          render: ({ value }) => (
            <span className="demo-reference">{value}</span>
          ),
        },
        { key: "item", label: orders ? "Product" : "Description" },
        {
          key: "status",
          type: "badge",
          variants: {
            Processing: "warning",
            Shipped: "info",
            Fulfilled: "success",
            Open: "warning",
            Paid: "success",
          },
        },
        { key: "date", label: "Issued", type: "date" },
        { key: "amount", type: "currency", currency: "EUR", align: "right" },
      ]),
    [orders],
  );

  return (
    <Grid
      grid={grid}
      theme={theme}
      ariaLabel={kind + " for " + customer.name}
      data={data}
      columns={columns}
      density="compact"
      searchable={false}
      pagination={false}
      selectable={{ disabled: (row) => row.status === done }}
      actionMode="dropdown"
      actions={[
        {
          label: action,
          icon: "check",
          visible: (row) => row.status !== done,
          onClick: (row) => {
            mark([row.id], true);
            grid.select(row.id, false);
          },
        },
        {
          label: orders ? "Reopen order" : "Reopen invoice",
          icon: "refresh",
          visible: (row) => completed.has(row.id),
          onClick: (row) => mark([row.id], false),
        },
        {
          label: "View details",
          icon: "view",
          onClick: (row) =>
            grid.getState().expanded.includes(row.id)
              ? grid.collapse(row.id)
              : grid.expand(row.id),
        },
      ]}
      bulkActions={[
        {
          label: action + " selected",
          icon: "check",
          onClick: (rows) => {
            mark(
              rows.map((r) => r.id),
              true,
            );
            grid.clearSelection();
          },
        },
      ]}
      details={(row) => (
        <div className="demo-summary">
          <strong>{row.item}</strong>
          <span>{customer.name}</span>
          <span>
            {orders ? "Order" : "Invoice"} {row.id} · {row.status}
          </span>
        </div>
      )}
    />
  );
}
