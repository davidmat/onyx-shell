import esbuild from "esbuild";
import { readFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const watch = process.argv.includes("--watch");

// Plugin to inline the ghostty-vt.wasm as base64
const wasmInlinePlugin = {
  name: "wasm-inline",
  setup(build) {
    build.onResolve({ filter: /\.wasm$/ }, (args) => {
      if (args.kind === "import-statement" || args.kind === "require-call") {
        return {
          path: resolve(args.resolveDir, args.importer ? "" : "", args.path),
          namespace: "wasm-inline",
        };
      }
    });
    build.onLoad({ filter: /.*/, namespace: "wasm-inline" }, (args) => {
      const wasm = readFileSync(args.path);
      const b64 = wasm.toString("base64");
      return {
        contents: `export default "data:application/wasm;base64,${b64}";`,
        loader: "js",
      };
    });
  },
};

const context = await esbuild.context({
  entryPoints: [resolve(__dirname, "src/main.ts")],
  bundle: true,
  outfile: resolve(__dirname, "main.js"),
  platform: "node",
  format: "cjs",
  target: "es2022",
  external: [
    "obsidian",
    "electron",
    "@codemirror/autocomplete",
    "@codemirror/collab",
    "@codemirror/commands",
    "@codemirror/language",
    "@codemirror/lint",
    "@codemirror/search",
    "@codemirror/state",
    "@codemirror/view",
    "@lezer/common",
    "@lezer/highlight",
    "@lezer/lr",
    // node-pty is loaded at runtime via window.require
    "node-pty",
  ],
  // Keep data: URLs intact (ghostty-web inlines WASM as base64 data URL)
  loader: { ".wasm": "file" },
  plugins: [wasmInlinePlugin],
  logLevel: "info",
  sourcemap: false,
  treeShaking: true,
  minify: false,
});

if (watch) {
  await context.watch();
  console.log("Watching for changes...");
} else {
  await context.rebuild();
  await context.dispose();
}
