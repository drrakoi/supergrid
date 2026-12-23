import type { Engine } from "@supergrid/core";

function worker() {
  self.onmessage = async ({ data: { url, values } }) => {
    try {
      const { instance } = await WebAssembly.instantiate(
        await (await fetch(url)).arrayBuffer(),
      );
      const { memory, allocate, sort } = instance.exports as {
        memory: WebAssembly.Memory;
        allocate: (n: number) => number;
        sort: (ptr: number, n: number) => number;
      };
      const ptr = allocate(values.length);
      new Float64Array(memory.buffer, ptr, values.length).set(values);
      const result = sort(ptr, values.length);
      self.postMessage(new Uint32Array(memory.buffer, result, values.length));
    } catch {
      self.postMessage(null);
    }
  };
}

export function wasmEngine(url = "/supergrid.wasm"): Engine {
  return {
    sort(values, signal) {
      return new Promise((resolve, reject) => {
        signal.throwIfAborted();
        const src = URL.createObjectURL(
          new Blob(["(" + worker.toString() + ")()"], {
            type: "text/javascript",
          }),
        );
        const thread = new Worker(src);

        function cleanup() {
          signal.removeEventListener("abort", abort);
          thread.terminate();
          URL.revokeObjectURL(src);
        }

        function abort() {
          cleanup();
          reject(signal.reason);
        }

        signal.addEventListener("abort", abort);
        thread.onmessage = (e) => {
          cleanup();
          if (e.data) resolve(e.data);
          else reject(Error("WASM sort failed"));
        };
        thread.onerror = (e) => {
          cleanup();
          reject(e);
        };
        thread.postMessage({
          url: new URL(url, document.baseURI).href,
          values,
        });
      });
    },
  };
}
