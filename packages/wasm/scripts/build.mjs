// Compile the Rust crate and embed it in src/binary.ts, so that apps have no
// file to serve and contributors without Rust can still build the packages.
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const crate = new URL("..", import.meta.url);
const target = "wasm32-unknown-unknown";
const build = ["build", "--release", "--locked", "--target", target];
const options = { cwd: fileURLToPath(crate), stdio: "inherit" };

// Rust from a system package manager often lacks the WebAssembly target, so
// prefer the compiler that rustup manages.
const which = (tool) =>
  spawnSync("rustup", ["which", tool], { encoding: "utf8" }).stdout?.trim();
const { status } = spawnSync(which("cargo") || "cargo", build, {
  ...options,
  env: { ...process.env, RUSTC: which("rustc") || "rustc" },
});
if (status !== 0) process.exit(status ?? 1);

const file = new URL(`target/${target}/release/supergrid.wasm`, crate);
const bytes = readFileSync(file);
writeFileSync(
  new URL("src/binary.ts", crate),
  `// Generated from lib.rs by \`pnpm build:wasm\`. Do not edit.\nexport const binary =\n  "${bytes.toString("base64")}";\n`,
);
console.log(`Embedded ${(bytes.length / 1024).toFixed(1)} kB`);
