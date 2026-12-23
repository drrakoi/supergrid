# SuperGrid

SuperGrid is an experimental data grid with a framework-independent TypeScript core, a React renderer and optional Rust/WASM sorting. Start with the [playground](apps/playground/main.tsx) to try the grid. See [implementation limits](apps/documentation/README.md) for current gaps.

## Run locally

Run commands from the repository root. Use Node.js 22.12+ and pnpm 10.12.1, pinned in [package.json](package.json). Rust is optional for everyday React and TypeScript work.

If your shell says `pnpm: command not found`, run `corepack enable pnpm` first. If Corepack is unavailable, install the pinned version with `npm install --global pnpm@10.12.1` instead.

```sh
pnpm --version
pnpm install --frozen-lockfile
pnpm dev
```

Open the local URL printed by Vite, usually [localhost:5173](http://localhost:5173). Press `Ctrl+C` to stop the server. The playground remembers Light, Dark or System in local storage. System follows changes to your device appearance.

- **Editing the demo** — Change [apps/playground/main.tsx](apps/playground/main.tsx) while Vite runs.
- **Editing the library** — The playground imports compiled packages. Keep `pnpm dev` running and start the following watcher in a second terminal. Refresh the browser after recompilation if needed.

```sh
pnpm exec tsc -b packages/core packages/react packages/wasm --watch
```

For a one-time rebuild, run `pnpm build:packages`. After intentional dependency changes, run `pnpm install` and include the updated `pnpm-lock.yaml` with the package manifests.

## Format everything

With Rust and rustfmt installed, run both formatters in one command.

```sh
pnpm format && pnpm format:rust
```

| Command                                                           | What it does                                                                                                               |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `pnpm format`                                                     | Writes Prettier changes across supported files, including TypeScript, TSX, JavaScript, CSS, HTML, JSON, YAML and Markdown. |
| `pnpm format:rust`                                                | Runs rustfmt on the Rust crate in `packages/wasm`.                                                                         |
| `pnpm format:check`                                               | Checks Prettier formatting without changing files.                                                                         |
| `cargo fmt --manifest-path packages/wasm/Cargo.toml --check`      | Checks Rust formatting without changing files.                                                                             |
| `pnpm lint`                                                       | Runs Oxlint and fails on warnings.                                                                                         |
| `pnpm exec oxlint --fix apps packages tests playwright.config.ts` | Applies available automatic lint fixes. Review the diff afterward.                                                         |

Editor settings live in [.editorconfig](.editorconfig). Prettier uses [.prettierrc.json](.prettierrc.json), [.prettierignore](.prettierignore) and [.gitignore](.gitignore). Generated builds and the pnpm lockfile are excluded.

## Test and verify

The browser tests run in Chromium, Firefox and WebKit, the engine of Safari. Install all three once before the first run. Repeat after a Playwright upgrade if a browser is missing.

```sh
pnpm exec playwright install chromium firefox webkit --only-shell
```

On Linux machines missing browser libraries, use `pnpm exec playwright install --with-deps chromium firefox webkit --only-shell` instead.

**Before opening a pull request**, run the same checks as [CI](.github/workflows/checks.yml).

```sh
pnpm verify
cargo fmt --manifest-path packages/wasm/Cargo.toml --check
cargo check --locked --manifest-path packages/wasm/Cargo.toml
```

`pnpm verify` runs the following steps in order and stops at the first failure. The two Cargo checks run separately.

| Command             | What it checks                                                                       |
| ------------------- | ------------------------------------------------------------------------------------ |
| `pnpm format:check` | Prettier formatting                                                                  |
| `pnpm lint`         | Lint errors and warnings                                                             |
| `pnpm check`        | Package builds and TypeScript checks for the playground, tests and Playwright config |
| `pnpm test`         | Vitest unit and server-rendering tests                                               |
| `pnpm browser`      | Production playground build and Playwright browser tests                             |

### Run individual tests

```sh
# Rebuild imported packages after library changes
pnpm build:packages

# Run only formatter tests
pnpm exec vitest run tests/formatters.test.tsx

# Watch unit tests while editing
pnpm exec vitest tests --watch --exclude "**/*.spec.ts"

# Rebuild the playground and run a single browser test file
pnpm build
pnpm exec playwright test tests/grid.spec.ts
pnpm exec playwright test --project=firefox
```

Vitest uses `*.test.ts` and `*.test.tsx`. Playwright uses `tests/**/*.spec.ts` and loads the built playground directly. You can leave the dev server stopped. Type-level API examples live in [tests/types.tsx](tests/types.tsx) and run through `pnpm check`.

## Build and benchmark

| Command                                  | Output                                                                     |
| ---------------------------------------- | -------------------------------------------------------------------------- |
| `pnpm build:packages`                    | JavaScript and TypeScript declarations in each package's `dist/` directory |
| `pnpm build`                             | Package builds and the production playground in `apps/playground/dist/`    |
| `pnpm exec vite preview apps/playground` | Local preview of the last production playground build                      |
| `pnpm build:wasm`                        | Rust code compiled into `packages/wasm/src/binary.ts`                      |

To time and validate a 100,000-row numeric sort in the TypeScript core, run the smoke benchmark.

```sh
pnpm build:packages
node apps/benchmarks/run.mjs
```

### Rust for large tables

`@supergrid/wasm` filters, searches, sorts and totals rows in Rust. The compiled code is part of the package, so apps need no extra file and no Rust.

```tsx
import { createFeed } from "@supergrid/core";
import { rustIndex } from "@supergrid/wasm";

const feed = createFeed(machines, { index: rustIndex() });
```

Use `rustIndex()` for [live data](apps/documentation/supertable.md#live-data). For a large table that is not live, pass `wasmEngine()` as the `engine` prop. It sorts `number`, `decimal` and `currency` columns in a worker.

You need Rust only to change [packages/wasm/src/lib.rs](packages/wasm/src/lib.rs). With a toolchain managed by rustup, run these commands and commit the new `binary.ts`.

```sh
rustup component add rustfmt
rustup target add wasm32-unknown-unknown
pnpm build:wasm
```

## Use SuperTable

`SuperTable` is a data table for admin screens. The React package requires React and React DOM 18 or later. Import the stylesheet once in your app.

```tsx
import { SuperTable, defineColumns } from "@supergrid/react";
import "@supergrid/react/styles.css";

const customers = [{ id: 1, name: "Ada", balance: 1250, joined: "2026-01-20" }];

const columns = defineColumns<(typeof customers)[number]>([
  { key: "name", label: "Customer" },
  { key: "balance", type: "currency", currency: "EUR" },
  { key: "joined", type: "date", format: "dd MMM yyyy" },
]);

export function Customers() {
  return <SuperTable data={customers} columns={columns} selection editable />;
}
```

Search, sorting and pagination are on by default. See the [SuperTable guide](apps/documentation/supertable.md) for the toolbar, filters, timesheets, server data, editing, table states and theming. The playground has five pages: a [timesheet](apps/playground/timesheet.tsx), a [shared sheet](apps/playground/sheet.tsx), [live data](apps/playground/live.tsx), [customers](apps/playground/main.tsx) and [table states](apps/playground/states.tsx).

### Add it to another project

The packages are not on npm yet. Build them, pack them, and install the files in your project. `@supergrid/wasm` is optional.

```sh
pnpm build:packages
pnpm --filter "./packages/*" exec pnpm pack
```

- **Your styles** — The table keeps its layout next to the element styles of Bootstrap and Tailwind. All its class names start with `sg-`.
- **Your brand** — Set `--sg-accent` and `--sg-primary`. See [Theming](apps/documentation/supertable.md#theming).
- **Your language** — Pass a dictionary or your translation function as `labels`.
- **Your markup** — `useTable` gives you the rows, sorting, filters and pages without any markup.
- **Older TypeScript** — Type declarations also resolve with TypeScript 4.9 and `moduleResolution: "node"`.

### Existing `Grid` code

`Grid` keeps its props and renders `SuperTable`. A few things look or behave differently:

- Columns, Density and Views are now sections of one View menu.
- Filters open the condition builder. Applied filters appear in a row under the toolbar.
- The header checkbox selects the current page. The selection bar offers every matching row. `grid.selectAll()` still selects every loaded row.
- Rows are at least 28, 44 and 56 pixels high in the compact, comfortable and spacious densities. They were 36, 52 and 66. Density also changes text, controls and spacing.
- Checkboxes, the details toggle and the row action menu stay fixed while columns scroll.
- The `grouping` plugin shows group headers. It used to set the sort order only.
- The table is a rounded group with capsule buttons and tinted badges. The dark theme is close to black.
- `user` columns show no initials or picture unless you set `avatar`.
- Enter saves an edit and moves down. Tab saves and moves sideways.
- `--sg-accent` is neutral. Set it to your brand color.
- Columns with `options` and boolean columns edit through a list. Arrays and objects are no longer editable as text.

### Cell formatting

Date, datetime and time patterns support `yyyy`, `MMMM`, `MMM`, `MM`, `dd`, `HH`, `mm` and `ss`. ISO calendar dates use UTC. Timestamps use local time. The grid defaults to `en-GB` and `USD`. A currency column can override the grid currency. Percentages use fractions, so 0.25 displays as 25% in English.

For custom output use `format: (value, row) => …`. A column's `render` takes precedence. Sorting and exports use raw values unless configured separately.

### Data and editing

- Use stable unique IDs or supply `getRowId`. Replace arrays immutably.
- Remote sources receive one-based pages and an `AbortSignal`. Keep the source function stable across renders.
- Aggregates use the filtered rows that are loaded.
- Editing stores local patches until reset. Use `editable.onSave` for persistence.

## Releases for maintainers

Run `pnpm changeset` when a change needs a release note. Select the affected packages and version bumps, then commit the generated Markdown file with the change.

When preparing a release, run `pnpm changeset version`, then `pnpm install`. Review the version, changelog and lockfile changes. Run the full CI checks above and `pnpm build:wasm` before publishing.

**Publishing is public.** Only an authorized maintainer signed in to npm should run `pnpm release`. It builds the packages, playground and WASM binary, then runs `changeset publish`.
