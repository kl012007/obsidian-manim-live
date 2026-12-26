import { build } from "esbuild";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import path from "node:path";

const root = import.meta.dirname;
const wanim = path.join(root, "node_modules/@wanimjs/wanim/browser");

const engine = await build({
  entryPoints: [path.join(root, "src/engine.js")],
  bundle: true,
  write: false,
  format: "iife",
  globalName: "ManimEngine",
  platform: "browser",
  target: "es2020",
  minifyWhitespace: true,
  minifySyntax: true,
  external: ["node:*"],
  legalComments: "none",
  // Only used by Wanim to derive asset paths this plugin never reads.
  define: { "globalThis.process": "process", "import.meta.url": '"https://localhost/wanim.js"' },
  alias: { "numpy-ts": path.join(root, "node_modules/numpy-ts/dist/numpy-ts.browser.js") },
  plugins: [{
    name: "no-global-process",
    setup(b) {
      // Wanim's bundles define a global `process`, which would make other mobile
      // plugins think they are on desktop. The engine gets a private one instead.
      b.onLoad({ filter: /[\\/]wanim[\\/]browser[\\/].*\.js$/ }, (args) => ({
        contents: readFileSync(args.path, "utf8")
          .replace(/^if \(typeof globalThis\.process === 'undefined'\).*$/m, ""),
        loader: "js",
      }));
    },
  }],
});

const compiler = readFileSync(path.join(wanim, "rapydscript.js"), "utf8");
const assets = {
  "asset:compiler": compiler,
  "asset:engine": engine.outputFiles[0].text,
  "asset:font": readFileSync(path.join(root, "assets/Tinos-Regular.ttf")),
};

await build({
  entryPoints: [process.argv[2] ?? path.join(root, "src/main.js")],
  outfile: process.argv[3] ?? path.join(root, "main.js"),
  bundle: true,
  format: "cjs",
  platform: "browser",
  target: "es2020",
  external: ["obsidian"],
  minify: true,
  loader: { ".txt": "text" },
  plugins: [{
    name: "pylib",
    setup(b) {
      const dir = path.join(root, "src/addons/pylib");
      b.onResolve({ filter: /^pylib:/ }, () => ({ path: "all", namespace: "pylib" }));
      b.onLoad({ filter: /.*/, namespace: "pylib" }, () => ({
        contents: JSON.stringify(Object.fromEntries(readdirSync(dir).map((f) => [f.slice(0, -3), readFileSync(path.join(dir, f), "utf8")]))),
        loader: "json",
      }));
    },
  }, {
    name: "gz-assets",
    setup(b) {
      b.onResolve({ filter: /^asset:/ }, (a) => ({ path: a.path, namespace: "asset" }));
      b.onLoad({ filter: /.*/, namespace: "asset" }, (a) => ({
        contents: `export default "${gzipSync(assets[a.path], { level: 9 }).toString("base64")}"`,
        loader: "js",
      }));
    },
  }],
});
console.log(`main.js ${(statSync(process.argv[3] ?? path.join(root, "main.js")).size / 1e6).toFixed(2)} MB`);
