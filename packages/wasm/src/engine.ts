import type { Engine } from "@supergrid/core";
import { compile, type Exports } from "./instance.js";

type Reply = { id: number; order: Uint32Array | null };

function worker() {
  let rust: Promise<Exports>;
  self.onmessage = async ({ data }) => {
    if (data.module) {
      rust = WebAssembly.instantiate(data.module as WebAssembly.Module).then(
        (instance) => instance.exports as unknown as Exports,
      );
      return;
    }
    const { id, values } = data as { id: number; values: Float64Array };
    try {
      const { memory, reset, add_column, values: at, sort, order } = await rust;
      reset(values.length);
      const column = add_column();
      new Float64Array(memory.buffer, at(column), values.length).set(values);
      const count = sort();
      const result = new Uint32Array(memory.buffer, order(), count).slice();
      self.postMessage({ id, order: result }, { transfer: [result.buffer] });
    } catch {
      self.postMessage({ id, order: null });
    }
  };
}

/**
 * Sorts numeric columns in Rust, outside the main thread. The worker starts
 * with the first sort and is used again for the next ones.
 */
export function wasmEngine(): Engine {
  let thread: Promise<Worker> | undefined;
  let last = 0;

  async function start() {
    const module = await compile();
    const source = URL.createObjectURL(
      new Blob([`(${worker.toString()})()`], { type: "text/javascript" }),
    );
    const started = new Worker(source);
    URL.revokeObjectURL(source);
    started.postMessage({ module });
    return started;
  }

  return {
    async sort(values, signal) {
      signal.throwIfAborted();
      thread ??= start();
      const target = await thread;
      signal.throwIfAborted();
      const id = ++last;
      return new Promise((resolve, reject) => {
        function finish() {
          target.removeEventListener("message", receive);
          target.removeEventListener("error", fail);
          signal.removeEventListener("abort", abort);
        }
        function receive({ data }: MessageEvent<Reply>) {
          if (data.id !== id) return;
          finish();
          if (data.order) resolve(data.order);
          else reject(new Error("WASM sort failed"));
        }
        function fail(event: ErrorEvent) {
          finish();
          thread = undefined;
          reject(new Error(event.message || "WASM sort failed"));
        }
        function abort() {
          finish();
          reject(signal.reason);
        }
        target.addEventListener("message", receive);
        target.addEventListener("error", fail);
        signal.addEventListener("abort", abort);
        target.postMessage({ id, values });
      });
    },
  };
}
