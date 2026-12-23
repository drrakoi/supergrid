import { pageCount } from "@supergrid/core";
import { Button, IconButton } from "../primitives/foundation.js";
import { Select } from "../primitives/select.js";
import { useText, type Translate } from "../../labels.js";

function summarize(
  t: Translate,
  total: number,
  filtered: boolean,
  selected?: number,
) {
  const one = total === 1;
  const rows = t(
    filtered
      ? one
        ? "{count} matching row"
        : "{count} matching rows"
      : one
        ? "{count} row"
        : "{count} rows",
    { count: total.toLocaleString() },
  );
  if (selected === undefined) return rows;
  // Selected rows can sit outside the current filters.
  return t(
    filtered ? "{selected} selected · {rows}" : "{selected} of {rows} selected",
    { selected: selected.toLocaleString(), rows },
  );
}

export function Pagination({
  page,
  pageSize,
  total,
  lines = total,
  filtered,
  selected,
  sizes = [10, 25, 50, 100],
  status,
  onPage,
  onSize,
  more,
}: {
  page: number;
  pageSize: number;
  total: number;
  /** What pages are made of, if not rows. Collapsed groups count once. */
  lines?: number;
  filtered: boolean;
  /** Omit when rows cannot be selected. */
  selected?: number;
  sizes?: readonly number[];
  /** Set while the total is not known, so the footer does not claim zero. */
  status?: "loading" | "unknown";
  onPage: (page: number) => void;
  onSize: (size: number) => void;
  more?: { disabled: boolean; busy: boolean; load: () => void };
}) {
  const t = useText();
  const pages = pageCount(lines, pageSize);
  const hidden = status === "loading" && (
    <span className="sg-skeleton-line" aria-hidden="true" />
  );
  return (
    <footer className="sg-pagination">
      <span>{status ? hidden : summarize(t, total, filtered, selected)}</span>
      {more ? (
        <Button disabled={more.disabled} busy={more.busy} onClick={more.load}>
          {t("Load more")}
        </Button>
      ) : (
        <>
          <div className="sg-page-size">
            <span>{t("Rows per page")}</span>
            <Select
              label={t("Page size")}
              value={String(pageSize)}
              options={Array.from(new Set([...sizes, pageSize]))
                .filter((n) => n > 0)
                .map((n) => ({ value: String(n), label: String(n) }))}
              onChange={(v) => onSize(Number(v))}
            />
          </div>
          <div className="sg-page-nav">
            <span aria-live="polite">
              {status
                ? hidden
                : t("Page {page} of {pages}", {
                    page: page.toLocaleString(),
                    pages: pages.toLocaleString(),
                  })}
            </span>
            <IconButton
              label={t("First page")}
              icon="first"
              disabled={!!status || page <= 1}
              onClick={() => onPage(1)}
            />
            <IconButton
              label={t("Previous")}
              icon="previous"
              disabled={!!status || page <= 1}
              onClick={() => onPage(page - 1)}
            />
            <IconButton
              label={t("Next")}
              icon="expand"
              disabled={!!status || page >= pages}
              onClick={() => onPage(page + 1)}
            />
            <IconButton
              label={t("Last page")}
              icon="last"
              disabled={!!status || page >= pages}
              onClick={() => onPage(pages)}
            />
          </div>
        </>
      )}
    </footer>
  );
}
