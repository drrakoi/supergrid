import { useMemo, useState, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import { createGrid, type Id } from "@supergrid/core";
import {
  Segments,
  SuperTable,
  defineColumns,
  type Theme,
} from "@supergrid/react";

import { Related, countRecords } from "./Related";
import { createServer } from "./server";
import { Shell } from "./Shell";

const initialUsers = Array.from({ length: 1250 }, (_, i) => {
  const name = [
    "Ava Patel",
    "Miles Chen",
    "Sofia Rossi",
    "Noah Kim",
    "Elena Cruz",
    "James King",
    "Maya Green",
    "Owen Bell",
    "Lina Park",
    "Alex Scott",
  ][i % 10];

  return {
    id: i + 1,
    name,
    email:
      name.toLowerCase().replace(" ", ".") + (i < 10 ? "" : i) + "@example.com",
    status: ["Active", "Pending", "Active", "Blocked", "Active"][i % 5],
    plan: ["Scale", "Team", "Starter", "Team", "Scale", "Starter", "Team"][
      i % 7
    ],
    orders: 7 + ((i * 5) % 13),
    balance: (i * 773.75 + 430) % 7500,
    createdAt: new Date(Date.UTC(2026, 8, 30 - (i % 365))).toISOString(),
  };
});

type User = (typeof initialUsers)[number];

const columns = defineColumns<User>([
  {
    key: "name",
    type: "user",
    subtitle: "email",
    label: "Customer",
    pinned: "left",
    searchable: true,
    hideable: false,
    validate: (value) => !String(value).trim() && "Enter a name",
  },
  {
    key: "status",
    type: "badge",
    filter: { type: "multi-select", faceted: true },
    options: [
      {
        label: "Active",
        value: "Active",
        variant: "success",
      },
      { label: "Pending", value: "Pending", variant: "warning" },
      { label: "Blocked", value: "Blocked", variant: "danger" },
    ],
  },
  {
    key: "plan",
    filter: { type: "multi-select", faceted: true },
    options: ["Starter", "Team", "Scale"],
  },
  {
    key: "orders",
    align: "center",
    editable: false,
    render: ({ row, value, grid }) => {
      const open = grid.getState().expanded.includes(row.id);

      return (
        <button
          type="button"
          className="demo-count"
          aria-label={`${value} orders for ${row.name}`}
          aria-expanded={open}
          onClick={(event) => {
            event.stopPropagation();

            if (grid.getState().expanded.includes(row.id)) {
              grid.collapse(row.id);
            } else {
              grid.expand(row.id);
            }
          }}
        >
          {value}
        </button>
      );
    },
  },
  {
    key: "balance",
    type: "currency",
    aggregate: "sum",
    currency: "EUR",
    align: "right",
    filter: { type: "range" },
  },
  {
    key: "createdAt",
    type: "date",
    label: "Joined",
    filter: { type: "date-range" },
  },
]);

function Customers({ theme }: { theme: Theme }) {
  const [grid] = useState(() => {
    const instance = createGrid<User>();

    instance.expand(initialUsers[0].id);

    return instance;
  });

  const canCollapse = useSyncExternalStore(
    grid.subscribe,
    () => grid.getState().expanded.length > 0,
    () => false,
  );

  const long = useSyncExternalStore(
    grid.subscribe,
    () => grid.getState().size > 10,
    () => false,
  );

  const [users, setUsers] = useState(initialUsers);
  const [mode, setMode] = useState<"server" | "client">("client");
  const server = useMemo(() => createServer(users, columns), [users]);

  /** Change the data and the table, so an earlier edit cannot hide it. */
  function change(ids: readonly Id[], patch: Partial<User>): void {
    const chosen = new Set(ids);

    setUsers((previous) =>
      previous.map((user) =>
        chosen.has(user.id) ? { ...user, ...patch } : user,
      ),
    );
    grid.updateMany(ids, patch);
  }

  function addCustomer(): void {
    const id = Math.max(0, ...users.map((user) => user.id)) + 1;

    setUsers([
      {
        ...initialUsers[0],
        id,
        name: "New customer",
        email: `customer${id}@example.com`,
        status: "Pending",
        plan: "Starter",
        balance: 0,
        createdAt: new Date().toISOString(),
      },
      ...users,
    ]);
    grid.resetFilters();
    grid.setSort([]);
  }

  const [completed, setCompleted] = useState<Set<string>>(() => new Set());

  function mark(ids: string[], done: boolean): void {
    setCompleted((previous) => {
      const next = new Set(previous);

      for (const id of ids) {
        if (done) {
          next.add(id);
        } else {
          next.delete(id);
        }
      }

      return next;
    });
  }

  return (
    <SuperTable
      grid={grid}
      data={mode === "server" ? server.source : users}
      columns={columns}
      density="comfortable"
      ariaLabel="Customers"
      theme={theme}
      actionMode="hybrid"
      rowKey="id"
      toolbar={{
        title: "Customers",
        leading: (
          <Segments
            label="Data mode"
            value={mode}
            options={[
              { value: "server", label: "Server", icon: "server" },
              { value: "client", label: "Client", icon: "browser" },
            ]}
            onChange={(value) => {
              setMode(value);
              grid.goToPage(1);
            }}
          />
        ),
        search: {
          placeholder: "Search customers…",
          columns: ["name", "email"],
        },
        filters: {
          mode: "plain",
          modes: ["plain", "advanced", "command"],
          columns: ["status", "plan", "balance", "createdAt"],
        },
        sort: { multiple: true, reorderable: true },
        view: {
          columns: true,
          density: true,
          pinning: true,
          grouping: true,
          savedViews: { storageKey: "supergrid-customer-views" },
        },
        export: { formats: ["csv", "json"] },
        actions: [
          {
            label: "Collapse all",
            disabled: () => !canCollapse,
            onClick: () => grid.collapseAll(),
          },
          {
            label: "Add customer",
            icon: "add",
            variant: "primary",
            onClick: addCustomer,
          },
        ],
      }}
      states={{
        empty: {
          title: "No customers yet",
          description: "Add your first customer.",
          action: { label: "Add customer", onClick: addCustomer },
        },
      }}
      selection={{
        mode: "multiple",
        toolbar: "floating",
        loadIds: server.loadIds,
      }}
      pagination={{ pageSize: 10, pageSizes: [10, 25, 50, 100] }}
      editable={{
        onSave: async (row) => {
          setUsers((previous) =>
            previous.map((user) => (user.id === row.id ? row : user)),
          );
        },
      }}
      // Long pages scroll inside the table, so the header stays in view.
      virtualized={long && { height: 720 }}
      resizable
      reorderable
      actions={[
        {
          label: "Edit status",
          icon: "edit",
          onClick: (row) => {
            grid.edit(row.id, "status");
          },
        },
        {
          label: "Block customer",
          icon: "ban",
          variant: "danger",
          disabled: (row) => row.status === "Blocked",
          confirm: {
            title: "Block customer?",
            confirmLabel: "Block",
          },
          onClick: (row) => {
            change([row.id], { status: "Blocked" });
          },
        },
      ]}
      bulkActions={[
        {
          label: "Activate selected",
          icon: "check",
          onClick: (_rows, { ids }) => {
            change(ids, { status: "Active" });
            grid.clearSelection();
          },
        },
        {
          label: "Move to Scale",
          icon: "sortAsc",
          onClick: (_rows, { ids }) => {
            change(ids, { plan: "Scale" });
            grid.clearSelection();
          },
        },
        {
          label: "Export selected",
          icon: "export",
          onClick: () => grid.export("csv", "selected"),
        },
        {
          label: "Delete selected",
          icon: "delete",
          variant: "danger",
          confirm: {
            title: "Delete customers?",
            description: "Their orders and invoices are deleted too.",
            confirmLabel: "Delete",
          },
          onClick: (_rows, { ids }) => {
            const removed = new Set(ids);

            setUsers((previous) =>
              previous.filter((user) => !removed.has(user.id)),
            );
            grid.clearSelection();
          },
        },
      ]}
      details={(["Orders", "Invoices"] as const).map((kind) => ({
        label: kind,
        icon: kind.toLowerCase(),
        count: (row: User) => countRecords(row, kind),
        render: (row: User) => (
          <Related
            kind={kind}
            customer={row}
            theme={theme}
            completed={completed}
            mark={mark}
          />
        ),
      }))}
    />
  );
}

createRoot(document.getElementById("app")!).render(
  <Shell page="index.html" title="Customers demo">
    {(theme) => <Customers theme={theme} />}
  </Shell>,
);
