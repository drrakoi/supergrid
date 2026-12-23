import { Button, IconButton } from "../ui/foundation.js";
import { Select } from "../ui/select.js";

export function Pagination({
  page,
  pageSize,
  total,
  sizes = [10, 25, 50, 100],
  onPage,
  onSize,
  more,
}: {
  page: number;
  pageSize: number;
  total: number;
  sizes?: number[];
  onPage: (page: number) => void;
  onSize: (size: number) => void;
  more?: { disabled: boolean; load: () => void };
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  return (
    <footer className="sg-pagination">
      <span>{total.toLocaleString()} records</span>
      {more ? (
        <Button disabled={more.disabled} onClick={more.load}>
          Load more
        </Button>
      ) : (
        <>
          <div className="sg-page-size">
            <span>Rows per page</span>
            <Select
              label="Page size"
              value={String(pageSize)}
              options={Array.from(new Set([...sizes, pageSize]))
                .filter((n) => n > 0)
                .map((n) => ({ value: String(n), label: String(n) }))}
              onChange={(v) => onSize(Number(v))}
            />
          </div>
          <div className="sg-page-nav">
            <span aria-live="polite">
              Page {page} of {pages}
            </span>
            <IconButton
              label="First page"
              icon="first"
              disabled={page <= 1}
              onClick={() => onPage(1)}
            />
            <IconButton
              label="Previous"
              icon="previous"
              disabled={page <= 1}
              onClick={() => onPage(page - 1)}
            />
            <IconButton
              label="Next"
              icon="expand"
              disabled={page >= pages}
              onClick={() => onPage(page + 1)}
            />
            <IconButton
              label="Last page"
              icon="last"
              disabled={page >= pages}
              onClick={() => onPage(pages)}
            />
          </div>
        </>
      )}
    </footer>
  );
}
