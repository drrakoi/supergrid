import { useState, useEffect, useRef } from "react";
import type {
  Engine,
  Facets,
  Field,
  Query,
  Row,
  Source,
} from "@supergrid/core";

export function useRemote<T>(
  source: Source<T> | undefined,
  q: Query,
  revision: number,
  infinite: boolean,
  cache: boolean,
) {
  const [result, setResult] = useState<{
    rows: T[];
    total: number;
    facets?: Facets;
    loading: boolean;
    error?: unknown;
  }>({ rows: [], total: 0, loading: true });
  const pages = useRef(new Map<string, Awaited<ReturnType<Source<T>>>>());
  const previous = useRef({ source, revision });

  useEffect(() => {
    if (!source) return;
    if (
      previous.current.source !== source ||
      previous.current.revision !== revision
    )
      pages.current.clear();
    previous.current = { source, revision };
    const controller = new AbortController();
    const signal = controller.signal;
    const key = JSON.stringify(q);
    setResult((old) => ({ ...old, loading: true, error: undefined }));

    async function run() {
      try {
        const page =
          (cache && pages.current.get(key)) ||
          (await source!({ ...q, signal }));
        if (signal.aborted) return;
        if (cache) {
          pages.current.set(key, page);
          if (pages.current.size > 20)
            pages.current.delete(pages.current.keys().next().value!);
        }
        setResult((old) => ({
          total: page.total,
          facets: page.facets ?? old.facets,
          loading: false,
          rows:
            infinite && q.page > 1
              ? [...old.rows.slice(0, (q.page - 1) * q.size), ...page.rows]
              : page.rows,
        }));
      } catch (error) {
        if (!signal.aborted)
          setResult((old) => ({
            ...old,
            loading: false,
            error: error || "Request failed",
          }));
      }
    }

    void run();
    return () => controller.abort();
  }, [source, q, revision, infinite, cache]);

  return result;
}

export function useSortEngine<T>(
  engine: Engine | undefined,
  rows: readonly Row<T>[],
  field: Field<T> | undefined,
  descending: boolean,
) {
  const [output, setOutput] = useState<{
    rows: readonly Row<T>[];
    field: Field<T>;
    sorted: Row<T>[];
    descending: boolean;
  }>();

  useEffect(() => {
    if (!engine || !field) return;
    const controller = new AbortController();
    const values = Float64Array.from(
      rows,
      (row) => Number(field.read(row.data)) * (descending ? -1 : 1),
    );
    engine
      .sort(values, controller.signal)
      .catch(() =>
        Uint32Array.from(rows.keys()).sort((a, b) => values[a] - values[b]),
      )
      .then((indices) => {
        if (controller.signal.aborted) return;
        const sorted = Array.from(indices, (index) => rows[index]);
        setOutput({ rows, field, descending, sorted });
      });
    return () => controller.abort();
  }, [engine, field, rows, descending]);

  return output &&
    output.rows === rows &&
    output.field === field &&
    output.descending === descending
    ? output.sorted
    : undefined;
}
