import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const page = (name: string) => fileURLToPath(new URL(name, import.meta.url));

export default defineConfig({
  build: {
    rolldownOptions: {
      input: [
        "index.html",
        "timesheet.html",
        "sheet.html",
        "live.html",
        "states.html",
      ].map(page),
      // Dependencies ship "use client" directives, which a browser bundle ignores.
      onLog(level, log, handler) {
        if (log.code !== "MODULE_LEVEL_DIRECTIVE") handler(level, log);
      },
    },
  },
});
