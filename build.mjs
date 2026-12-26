import { build } from "esbuild";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { gzipSync } from "node:zlib";
import path from "node:path";

const root = import.meta.dirname;
const wanim = path.join(root, "node_modules/@wanimjs/wanim/browser");

/** Fixes for Wanim itself. Each must match exactly once, so an upgrade cannot drop one unnoticed. */
const patches = [
  // A scene with its own __init__ lost the renderer and drew nothing: hand it over out of band.
  ["function construct_scene(sceneClass,renderer){return ",
    `var pendingRenderer=null;function construct_scene(sceneClass,renderer){
      pendingRenderer=renderer;
      try{return Object.prototype.hasOwnProperty.call(sceneClass.prototype,"__bases__")?new sceneClass:construct_native_scene(sceneClass,renderer)}
      finally{pendingRenderer=null}
    }function construct_native_scene(sceneClass,renderer){return `],
  ["this.renderer=resolvedRenderer", "this.renderer=pendingRenderer??resolvedRenderer"],
  // Exclusion filled the overlap: A xor B is the two differences side by side.
  ['let union=booleanRings(subject,clipRings,"union"),inter=booleanRings(subject,clipRings,"intersection");emitRingsToPen(booleanRings(union,inter,"difference"),pen)',
    'emitRingsToPen(booleanRings(subject,clipRings,"difference"),pen);emitRingsToPen(booleanRings(clipRings,subject,"difference"),pen)'],
];
const patched = new Set();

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
      b.onLoad({ filter: /[\\/]wanim[\\/]browser[\\/].*\.js$/ }, (args) => {
        let contents = readFileSync(args.path, "utf8")
          .replace(/^if \(typeof globalThis\.process === 'undefined'\).*$/m, "");
        for (const [from, to] of patches) {
          const parts = contents.split(from);
          if (parts.length === 1) continue;
          if (parts.length > 2 || patched.has(from)) throw new Error(`Wanim patch matches twice: ${from}`);
          contents = parts.join(to);
          patched.add(from);
        }
        return { contents, loader: "js" };
      });
    },
  }],
});

if (patched.size !== patches.length) throw new Error("A Wanim patch no longer applies");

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
