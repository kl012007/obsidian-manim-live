// Turns a scene plus addon source files into one program.
import { applyEdits, findTop, splitCommas } from "./tokenize.js";
import { isCall, isName, lowerRest, lowerSyntax, nameIndex, parse, primaryStart, text } from "./lower.js";

const NATIVE = new Set(["manim", "numpy", "math", "random", "itertools"]);
const native = (mod) => NATIVE.has(mod.split(".")[0]);
const SKIP = new Set(["__future__"]);

/** Parse an import statement into {module, names: [[name, alias]] | null, alias}[]. */
function readImport(p, st, pkg) {
  const t = p.tokens;
  if (isName(t[st.first], "import")) {
    return splitCommas(t, st.first, st.last + 1).map(([a, b]) => {
      const as = b > a + 1 && isName(t[b - 1], "as") ? t[b].s : null;
      return { module: text(p, a, as ? b - 2 : b).replace(/\s/g, ""), names: null, alias: as };
    });
  }
  if (!isName(t[st.first], "from")) return null;
  let k = st.first + 1;
  let raw = "";
  while (k <= st.last && !isName(t[k], "import")) raw += t[k++].s;
  if (k > st.last) return null;
  const dots = raw.match(/^\.*/)[0].length;
  let module = raw.slice(dots);
  if (dots) {
    const base = pkg.split(".").slice(0, pkg.split(".").length - (dots - 1)).join(".");
    module = [base, module].filter(Boolean).join(".");
  }
  const wrapped = t[k + 1].s === "(";
  const names = splitCommas(t, wrapped ? k + 1 : k, wrapped ? t[k + 1].close : st.last + 1)
    .map(([a, b]) => [t[a].s, b > a ? t[b].s : t[a].s]);
  return [{ module, names }];
}

export class Program {
  /** `find(name)` returns {source, isPackage} or null; `nativeNames` lists star exports. */
  constructor(find, nativeNames = {}) {
    this.find = find;
    this.nativeNames = nativeNames;
    this.modules = new Map();
    this.order = [];
    this.exportsCache = new Map();
  }

  load(name) {
    if (this.modules.has(name)) return this.modules.get(name);
    const file = this.find(name);
    if (!file) return null;
    const mod = { name, pkg: file.isPackage ? name : name.split(".").slice(0, -1).join(".") };
    this.modules.set(name, mod);
    try {
      mod.p = parse(lowerSyntax(file.source));
    } catch (e) {
      throw new Error(`Addon ${name}: ${e.message}`);
    }
    mod.imports = this.collect(mod);
    this.order.push(mod);
    return mod;
  }

  /** Imports of a module, loading whatever they reach. */
  collect(mod) {
    const found = new Map();
    for (const st of mod.p.all) {
      const imports = readImport(mod.p, st, mod.pkg);
      if (!imports) continue;
      found.set(st, imports);
      for (const im of imports) {
        if (native(im.module) || SKIP.has(im.module)) continue;
        const parts = im.module.split(".");
        parts.forEach((_, k) => this.load(parts.slice(0, k + 1).join(".")));
        for (const [n] of im.names ?? []) if (n !== "*") this.load(`${im.module}.${n}`);
      }
    }
    return found;
  }

  /** Names `from mod import *` would bind. */
  exports(name) {
    if (this.exportsCache.has(name)) return this.exportsCache.get(name);
    const names = new Set();
    this.exportsCache.set(name, names);
    const top = name.split(".")[0];
    if (NATIVE.has(top)) {
      (this.nativeNames[name] ?? []).forEach((n) => names.add(n));
      return names;
    }
    const mod = this.load(name);
    if (!mod) return names;
    const all = this.topNames(mod);
    const literal = mod.p.top.find((st) => isName(mod.p.tokens[st.first], "__all__") && mod.p.tokens[st.first + 1].s === "=");
    const listed = literal && [...text(mod.p, literal.first + 2, literal.last).matchAll(/["'](\w+)["']/g)].map((m) => m[1]);
    for (const n of listed ?? all) if (listed || !n.startsWith("_")) names.add(n);
    return names;
  }

  topNames(mod) {
    if (mod.topNames) return mod.topNames;
    const names = (mod.topNames = new Set());
    const { tokens: t } = mod.p;
    const targets = (from, to) => {
      for (let j = from; j < to; j++) {
        if (t[j].s === "(" || t[j].s === "[") {
          if (j === from || t[j - 1].t === "op") continue;
          j = t[j].close;
        } else if (t[j].t === "name" && t[j - 1]?.s !== "." && ![".", "[", "("].includes(t[j + 1]?.s)) names.add(t[j].s);
      }
    };
    const visit = (body) => {
      for (const st of body) {
        if (st.kw === "def") names.add(t[nameIndex(mod.p, st)].s);
        else if (st.kw === "class") names.add(t[st.first + 1].s);
        else if (mod.imports.has(st)) {
          for (const im of mod.imports.get(st)) {
            if (SKIP.has(im.module) || (im.module.split(".")[0] === "manim" && im.names)) continue;
            if (!im.names) names.add(im.alias ?? im.module.split(".")[0]);
            else for (const [n, as] of im.names) n === "*" ? this.exports(im.module).forEach((x) => names.add(x)) : names.add(as);
          }
        } else if (st.kw === "") {
          let from = st.first;
          for (let eq; (eq = findTop(t, from, st.last, "=")) > 0; from = eq + 1) targets(from, eq);
          const colon = findTop(t, st.first, st.last, ":");
          if (colon === st.first + 1) names.add(t[st.first].s);
        } else if (st.kw !== "@") {
          if (st.kw === "for") targets(st.first + 1, t.findIndex((x, j) => j > st.first && isName(x, "in")));
          visit(st.body);
        }
      }
    };
    visit(mod.p.top);
    return names;
  }

  importCode(mod, im, isMain, lazy) {
    if (SKIP.has(im.module)) return [];
    const isManim = im.module.split(".")[0] === "manim";
    if (!im.names) {
      const bound = im.alias ?? im.module.split(".")[0];
      if (bound === im.module.split(".")[0] && native(im.module)) return [];
      if (im.alias === "np" && im.module === "numpy") return [];
      return [`${bound} = ${im.alias ? "__wan_mod" : "__wan_top"}("${im.module}"${lazy})`];
    }
    return im.names.flatMap(([n, as]) => {
      if (n === "*") {
        if (isManim) return [];
        const names = [...this.exports(im.module)];
        return names.length ? names.map((x) => `${x} = __wan_from("${im.module}", "${x}")`) : [`__wan_mod("${im.module}")`];
      }
      // Everything in manim is already global.
      if (isManim && n === as) return [];
      return [`${as} = __wan_from("${im.module}", "${n}"${lazy})`];
    });
  }

  /** Replace imports and make helpers that play animations awaitable. */
  rewrite(mod, asyncNames, isMain = false) {
    const { p } = mod;
    const t = p.tokens;
    const edits = [];
    for (const [st, imports] of mod.imports) {
      if (isMain && imports.every((im) => native(im.module) && !(im.module === "manim" && im.alias))) continue;
      // An addon may import a library it only needs for one feature: complain on use, not on
      // import, unless the author handles the failure or this is the user's own scene.
      let guarded = isMain;
      for (let s = st.parent; s; s = s.parent) if (s.kw === "try") guarded = true;
      const lazy = guarded ? "" : ", True";
      const lines = imports.flatMap((im) => this.importCode(mod, im, isMain, lazy));
      const code = lines.length ? lines.join("; ") : "pass";
      edits.push([t[st.first].a, t[st.last].b, code]);
    }
    for (const { st, awaits } of mod.asyncDefs ?? []) {
      const own = awaits.filter((k) => !isMain || !isSceneCall(p, k, st));
      if (!isMain || own.length) {
        if (t[st.first].s !== "async") edits.push([t[st.first].a, t[st.first].a, "async "]);
        for (const k of isMain ? awaits : own) {
          const start = primaryStart(t, k);
          if (isName(t[start - 1], "await")) continue;
          edits.push([t[start].a, t[start].a, "(await "], [t[t[k].close].b, t[t[k].close].b, ")"]);
        }
      }
    }
    return applyEdits(p.src, edits);
  }

  link(source) {
    const main = { name: "__main__", pkg: "", p: parse(lowerSyntax(source)) };
    main.imports = this.collect(main);
    propagateAsync([...this.order, main]);
    const names = new Set();
    for (const [st, imports] of main.imports) {
      if (st.parent) continue;
      for (const im of imports) {
        if (native(im.module) || SKIP.has(im.module)) continue;
        if (!im.names) names.add(im.alias ?? im.module.split(".")[0]);
        else for (const [n, as] of im.names) n === "*" ? this.exports(im.module).forEach((x) => names.add(x)) : names.add(as);
      }
    }
    return {
      main: lowerRest(this.rewrite(main, null, true), { isMain: true }),
      imported: [...names],
      modules: this.order.map((mod) => ({
        name: mod.name,
        names: [...this.topNames(mod)],
        children: this.order.filter((m) => m.name.startsWith(`${mod.name}.`) && !m.name.slice(mod.name.length + 1).includes(".")).map((m) => m.name),
        code: lowerRest(this.rewrite(mod, null), { isMain: false }),
      })),
    };
  }
}

const SCENE_WAITS = new Set(["play", "wait", "pause", "wait_until", "next_section"]);
// Names shared with lists, dicts and mobjects; awaiting those everywhere would do harm.
const COMMON = new Set("add append clear copy count extend get index insert items keys pop remove reverse set sort update values".split(" "));

function enclosingDef(st) {
  for (let s = st; s; s = s.parent) if (s.kw === "def") return s;
  return null;
}

function isSceneCall(p, k, def) {
  const t = p.tokens;
  if (!SCENE_WAITS.has(t[k - 1].s) || t[k - 2]?.s !== ".") return false;
  const owner = t[k - 3];
  if (/scene$/i.test(owner?.s ?? "")) return true;
  if (!isName(owner, "self") || t[k - 4]?.s === ".") return false;
  const cls = def.parent;
  return cls?.kw === "class" && /Scene|Slide/.test(text(p, cls.first, cls.colon - 1));
}

/**
 * scene.play() is asynchronous here. Any function that reaches it has to become async, and
 * so do its callers, across every module.
 */
function propagateAsync(mods) {
  const calls = [];
  const names = new Set();
  for (const mod of mods) {
    const t = mod.p.tokens;
    mod.asyncDefs = [];
    for (const st of mod.p.all) {
      const def = enclosingDef(st.kw === "def" ? st.parent : st);
      if (!def || st.kw === "def" || st.kw === "class") continue;
      const defName = t[nameIndex(mod.p, def)].s;
      const around = def.parent ? def.parent.body : mod.p.top;
      const before = around[around.indexOf(def) - 1];
      const property = before?.kw === "@" && /property|setter/.test(text(mod.p, before.first, before.last));
      if (/^__\w+__$/.test(defName) || property) continue;
      const deferred = [];
      for (let k = st.first; k <= st.last; k++) {
        if (isName(t[k], "lambda") || isName(t[k], "for") && k > st.first) deferred.push(k);
        if (!isCall(t, k) || t[k - 1].t !== "name") continue;
        // Lambdas and comprehensions cannot await.
        if (deferred.some((d) => d < k) || insideComprehension(t, k)) continue;
        calls.push({ mod, def, defName, k, callee: t[k - 1].s, seed: isSceneCall(mod.p, k, def) });
      }
    }
  }
  for (let changed = true; changed; ) {
    changed = false;
    for (const c of calls) {
      if ((c.seed || names.has(c.callee)) && !names.has(c.defName) && !COMMON.has(c.defName) && c.defName !== "construct") {
        names.add(c.defName);
        changed = true;
      }
    }
  }
  const defs = new Map();
  for (const c of calls) {
    if (!c.seed && !names.has(c.callee)) continue;
    if (COMMON.has(c.defName)) continue;
    if (!defs.has(c.def)) {
      const entry = { st: c.def, awaits: [] };
      defs.set(c.def, entry);
      c.mod.asyncDefs.push(entry);
    }
    defs.get(c.def).awaits.push(c.k);
  }
}

function insideComprehension(t, k) {
  for (let j = k - 1; j >= 0; j--) {
    if (t[j].open !== undefined) {
      j = t[j].open;
      continue;
    }
    if (t[j].close === undefined) {
      if (t[j].t === "nl") return false;
      continue;
    }
    for (let q = j + 1; q < t[j].close; q++) {
      if (t[q].close !== undefined) q = t[q].close;
      else if (isName(t[q], "for")) return true;
    }
  }
  return false;
}

const COMPILE = {
  operator_overloading: true, await_scene_methods: false, python_extensions: true,
  python_truthiness: true, bare: true, beautify: true, omit_baselib: true,
};

const compiled = new Map();

/** Corrections to compiled code, mostly routing dictionary keys through the prelude. */
export function touchUp(js) {
  return js
    // The compiler takes PIL's Image for the browser's.
    .replace(/\bImage\.prototype\.(?!__)(\w+)\.call\(/g, "Image.$1(")
    .replace(/\[\(typeof ([^\n]+?) === "number" && \1 < 0\) \? ([^\n]+?)\.length \+ \1 : \1\] = /g,
      '[(typeof $1 === "number" && $1 < 0) ? $2.length + $1 : __wan_k($1)] = ')
    .replace(/^(\s*\u03c1\u03c3_(?:d|Result))\[(?!["'\d])([^\n]+?)\] = /gm, "$1[__wan_k($2)] = ")
    .replace(/: Object\.keys\((\u03c1\u03c3_Iter\d*)\)\)/g, ": __wan_dictkeys($1))")
    .replace(/(^|[^\w.$])dict\(/gm, "$1__wan_dict(");
}

/** Compile addon modules to JS that registers them with the prelude. */
export async function compileModules(compiler, modules) {
  let out = "";
  for (const m of modules) {
    // Replaying a scene recompiles only what changed.
    let js = compiled.get(m.code);
    if (js === undefined) try {
      js = touchUp(await compiler.compile(m.code, `${m.name}.py`, COMPILE));
      compiled.set(m.code, js);
    } catch (e) {
      const at = e?.line ? `\n    ${m.code.split("\n")[e.line - 1]?.trim()}` : "";
      throw new Error(`Addon ${m.name} uses Python this engine cannot compile: ${e?.message ?? e}${at}`);
    }
    const getters = m.names.map((n) => `${JSON.stringify(n)}: {enumerable: true, configurable: true, get: function () { return typeof ${n} === "undefined" ? undefined : ${n}; }, set: function (v) { ${n} = v; }}`);
    const subs = m.children.map((c) => `${JSON.stringify(c.split(".").pop())}: {configurable: true, get: function () { return __wan_mod(${JSON.stringify(c)}); }}`);
    out += `__wan_modules[${JSON.stringify(m.name)}] = {ns: {}, run: function (__wan_ns) {
Object.defineProperties(__wan_ns, {${[...subs.filter((s) => !m.names.includes(JSON.parse(s.split(":")[0]))), ...getters].join(",\n")}});
${js.replace(/^\s*var __name__ = "__main__";/, `var __name__ = ${JSON.stringify(m.name)}, __file__ = "/addons/${m.name.replace(/\./g, "/")}.py";`)}
}};\n`;
  }
  return out;
}
