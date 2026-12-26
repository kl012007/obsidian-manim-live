import prelude from "./prelude.txt";
import pylib from "pylib:all";
import { compileModules, touchUp, Program } from "./link.js";
import { repair } from "./repairs.js";

const BUILTIN = new Set(["manim", "numpy", "math", "random", "itertools", "__future__"]);

/** Modules that come with the plugin. */
export const isProvided = (name) => BUILTIN.has(name) || Object.prototype.hasOwnProperty.call(pylib, name);

/** True when a scene imports anything Wanim does not provide by itself. */
export function needsAddons(source) {
  const imports = source.matchAll(/^[ \t]*(?:from[ \t]+([.\w]+)[ \t]+import\b|import[ \t]+([^#\n]+))/gm);
  for (const [, from, list] of imports) {
    const mods = from ? [from] : list.split(",");
    if (mods.some((m) => !BUILTIN.has(m.trim().split(/[.\s]/)[0]))) return true;
    if (list && /\bmanim\s+as\b/.test(list)) return true;
  }
  return false;
}

/**
 * Compile a scene together with the addons it imports.
 * `files` maps module paths ("pkg/mod.py", "pkg/__init__.py") to source.
 * Returns the scene to run plus the JS that must follow the compiler's base library.
 */
export async function buildScene(compiler, source, files, nativeNames) {
  files = new Map([...files].map(([path, text]) => [path, repair(path, text)]));
  const find = (name) => {
    const path = name.replace(/\./g, "/");
    if (files.has(`${path}/__init__.py`)) return { source: files.get(`${path}/__init__.py`), isPackage: true };
    if (files.has(`${path}.py`)) return { source: files.get(`${path}.py`), isPackage: false };
    if (Object.prototype.hasOwnProperty.call(pylib, name)) return { source: pylib[name], isPackage: !name.includes(".") };
    // A folder without __init__.py is a namespace package.
    for (const key of files.keys()) if (key.startsWith(`${path}/`)) return { source: "\n", isPackage: true };
    return null;
  };
  const program = new Program(find, nativeNames).link(source);
  const modules = await compileModules(compiler, program.modules);
  // Wanim plays every Scene class it can see, so hide the ones that were only imported.
  const hide = `\n;${JSON.stringify(program.imported)}.forEach(function (n) { var d = Object.getOwnPropertyDescriptor(window, n); if (d && d.configurable) Object.defineProperty(window, n, {enumerable: false}); });`;
  const accessors = new Set([source, ...files.values()].flatMap((text) => [...text.matchAll(/\.([gs]et_\w+)\(/g)].map((m) => m[1])));
  return { source: program.main, js: `var __wan_accessors = ${JSON.stringify([...accessors])};\n${prelude}\n${modules}`, tail: hide };
}

/** Splice fixes, and addon code if any, between the base library and the scene in compiler output. */
export function attach(js, fixes, built) {
  const marker = '\nvar __name__ = "__main__";';
  const at = js.lastIndexOf(marker);
  if (at < 0) throw new Error("Unexpected compiler output");
  if (!built) return `${js.slice(0, at)}\n${fixes}\n${js.slice(at)}`;
  // list(d), enumerate(d), iter(d) and set(d) give a dictionary's own keys back.
  const base = js.slice(0, at).replace(/((?:return [^\s(]+\(|ans = |keys = (?=Object\.keys\(iterable\);\s*for[^\n]*\s*s\.add))Object\.keys\(iterable\))/g, "$1.map(__wan_unk)");
  return `${base}\n${fixes}\n${built.js}\n${touchUp(js.slice(at))}${built.tail}`;
}
