# Implementation limits

- Virtualization uses a fixed vertical estimate. Set virtualized.rowHeight to match CSS and content. Expansion renders the entire current page. Horizontal windowing, dynamic measurement and scroll anchoring are pending.
- A custom header slot must provide its own pinned column sizing. Pinned groups can overlap when their combined width exceeds the scroll area. Grouping currently supplies a default sort only. Clipboard copies one focused cell. History is built into the controller.
- Several types share text rendering and editing. Dedicated editors, arbitrary date patterns, independent tab state restoration, granular subscriptions and exhaustive configuration parity remain open.
- Keep immutable plugin arrays stable. Use explicit columns for remote data. Remote pagination assumes a paginated endpoint. Remote selection across unloaded pages, request races during edits and deep nested typing need further validation.
- Accessibility, hydration, visual regression, memory retention, nested virtualization and performance thresholds have not been certified. No release has been published.
