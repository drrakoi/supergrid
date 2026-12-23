import { defineConfig } from "vite";

export default defineConfig({
  build: {
    rolldownOptions: {
      // Dependencies ship "use client" directives, which a browser bundle ignores.
      onLog(level, log, handler) {
        if (log.code !== "MODULE_LEVEL_DIRECTIVE") handler(level, log);
      },
    },
  },
});
