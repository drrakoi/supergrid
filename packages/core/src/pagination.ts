export const pageCount = (total: number, size: number) =>
  Math.max(1, Math.ceil(total / Math.max(1, size)));

export const clampPage = (page: number, total: number, size: number) =>
  Math.min(Math.max(1, Math.floor(page)), pageCount(total, size));

/** Slice one page, or everything up to it for infinite lists. */
export function paginate<T>(
  rows: readonly T[],
  page: number,
  size: number,
  cumulative = false,
) {
  return rows.slice(cumulative ? 0 : (page - 1) * size, page * size);
}
