# Documentation

- [SuperTable guide](supertable.md)

## Implementation limits

- Virtualization measures rows as they appear, so the scrollbar is an estimate for rows not yet shown. A row that scrolls out of view unmounts, including its open details. Horizontal windowing is pending.
- A custom header slot must provide its own pinned column sizing. Grouping covers one column. On a server table, group headers describe the current page only. Ranges are for mouse and keyboard, not touch. History is built into the controller.
- Several types share text rendering. Arbitrary date patterns, granular subscriptions and editors for lists and files remain open.
- Keep immutable plugin arrays stable. Use explicit columns for remote data. Remote pagination assumes a paginated endpoint. A remote table needs `selection.loadIds` to select every matching row. Request races during edits and deep nested typing need further validation.
- Shared editing has no server, storage or access control. Two edits of the same cell are not merged, the last one wins. A live feed has a fixed set of rows until you replace it with `feed.set`. With `rustIndex()`, the values of every column in use are also copied into WebAssembly memory.
- Accessibility, hydration, memory retention, nested virtualization and performance thresholds have not been certified. No release has been published.
