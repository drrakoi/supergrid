import { useState, useSyncExternalStore } from "react";
import { createRoot } from "react-dom/client";
import { createGrid } from "@supergrid/core";
import { Grid, defineColumns, type Theme } from "@supergrid/react";

import { Related } from "./Related";

import "@supergrid/react/styles.css";
import "./playground.css";

const users = Array.from({ length: 1250 }, (_, i) => {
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
    orders: 2 + ((i + 1) % 3),
    activity: Array.from({ length: 14 }, (_, j) =>
      Math.round(
        2 +
          (16 *
            Math.abs(Math.sin((i + 2) * 13 + j * 4.2)) *
            (((i + j) % 7) + 4)) /
            10,
      ),
    ),
    balance: (i * 773.75 + 430) % 7500,
    createdAt: new Date(Date.UTC(2026, 8, 30 - (i % 365))).toISOString(),
  };
});

type User = (typeof users)[number];

function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

const columns = defineColumns<User>([
  {
    key: "name",
    type: "user",
    subtitle: "email",
    label: "Customer",
  },
  {
    key: "status",
    type: "badge",
  },
  {
    key: "plan",
    render: ({ value }) => (
      <span className="demo-plan" data-plan={value}>
        <span aria-hidden="true">
          <i />
          <i />
          <i />
        </span>

        {value}
      </span>
    ),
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
    key: "activity",
    label: "Activity",
    editable: false,
    compare: (a, b) => sum(a as number[]) - sum(b as number[]),
    render: ({ value }) => {
      const label = `${sum(value)} sessions over 14 days`;

      return (
        <span
          className="demo-activity"
          role="img"
          aria-label={label}
          title={label}
        >
          {value.map((height, i) => (
            <i
              key={i}
              style={{
                height,
                opacity: 0.38 + height / 36,
              }}
            />
          ))}
        </span>
      );
    },
  },
  {
    key: "balance",
    type: "currency",
    currency: "EUR",
    align: "right",
  },
  {
    key: "createdAt",
    type: "date",
    label: "Joined",
  },
]);

function getInitialTheme(): Theme {
  try {
    const stored = localStorage.getItem("supergrid-theme");

    if (stored === "light" || stored === "dark" || stored === "system") {
      return stored;
    }
  } catch {
    // Storage may be disabled.
  }

  const scheme = document.documentElement.style.colorScheme;

  return scheme === "light" || scheme === "dark" ? scheme : "system";
}

function applyTheme(theme: Theme): void {
  document.documentElement.style.colorScheme =
    theme === "system" ? "light dark" : theme;
}

function Playground() {
  const [grid] = useState(() => {
    const instance = createGrid<User>();

    instance.expand(users[0].id);

    return instance;
  });

  const canCollapse = useSyncExternalStore(
    grid.subscribe,
    () => grid.getState().expanded.length > 0,
    () => false,
  );

  const [completed, setCompleted] = useState<Set<string>>(() => new Set());

  const [theme, setTheme] = useState<Theme>(getInitialTheme);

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

  function chooseTheme(value: Theme): void {
    setTheme(value);
    applyTheme(value);

    try {
      localStorage.setItem("supergrid-theme", value);
    } catch {
      // Storage may be disabled.
    }
  }

  return (
    <div className={`sg-theme demo ${theme}`}>
      <header className="demo-header">
        <div className="demo-inner">
          <strong>
            <svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">
              <rect width="32" height="32" rx="9" fill="#6354e8" />

              <path d="M7 7h18v5H12v2h13v11H7v-5h13v-2H7Z" fill="white" />

              <path d="M7 7h5v5H7zm13 13h5v5h-5z" fill="#b6b0ff" />
            </svg>
            SuperGrid
          </strong>

          <span>Playground</span>

          <div className="demo-theme" role="group" aria-label="Theme">
            {(["light", "dark", "system"] as const).map((value) => (
              <button
                key={value}
                type="button"
                aria-pressed={theme === value}
                onClick={() => chooseTheme(value)}
              >
                {value[0].toUpperCase() + value.slice(1)}
              </button>
            ))}
          </div>
        </div>
      </header>

      <main className="demo-inner">
        <div className="demo-heading">
          <h1>Customers</h1>

          <span>{users.length.toLocaleString("en-US")}</span>

          <button
            type="button"
            className="demo-collapse"
            disabled={!canCollapse}
            onClick={() => grid.collapseAll()}
          >
            <svg
              viewBox="0 0 16 16"
              width="15"
              height="15"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden="true"
            >
              <path d="M4 2l4 4 4-4M4 14l4-4 4 4" />
            </svg>
            Collapse all
          </button>
        </div>

        <Grid
          grid={grid}
          data={users}
          columns={columns}
          variant="dashed"
          ariaLabel="Customers"
          theme={theme}
          actionMode="hybrid"
          searchable={{
            placeholder: "Search customers…",
          }}
          toolbar={{
            columns: true,
            sort: true,
            density: true,
            views: true,
          }}
          virtualized={{
            height: 570,
          }}
          selectable
          editable
          resizable
          reorderable
          exportable
          filterable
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
              icon: "delete",
              variant: "danger",
              disabled: (row) => row.status === "Blocked",
              confirm: {
                title: "Block customer?",
                confirmLabel: "Block",
              },
              onClick: (row) => {
                grid.update(row.id, {
                  status: "Blocked",
                });
              },
            },
          ]}
          bulkActions={[
            {
              label: "Activate selected",
              icon: "check",
              onClick: (rows) => {
                grid.updateMany(
                  rows.map((row) => row.id),
                  {
                    status: "Active",
                  },
                );

                grid.clearSelection();
              },
            },
          ]}
          details={(["Orders", "Invoices"] as const).map((kind) => ({
            label: kind,
            icon: kind.toLowerCase(),
            count: (row: User) => (kind === "Orders" ? row.orders : 2),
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
      </main>
    </div>
  );
}

const root = document.getElementById("app");

if (!root) {
  throw new Error('Application root "#app" not found.');
}

applyTheme(getInitialTheme());

createRoot(root).render(<Playground />);
