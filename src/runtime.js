import { gunzipSync, strFromU8 } from "fflate";
import compilerGz from "asset:compiler";
import engineGz from "asset:engine";
import fontGz from "asset:font";
import { useBackground } from "./colors.js";
import { attach, buildScene, needsAddons } from "./addons/index.js";
import { FileStore, STORE } from "./files.js";
import sceneFixes from "./fixes/scene.txt";

const CJK_FONT = "https://cdn.jsdelivr.net/npm/@fontsource/noto-serif-sc@4.5.12/files/noto-serif-sc-chinese-simplified-400-normal.woff";
const CJK = /[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]/;

function unpack(base64) {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return gunzipSync(bytes);
}

// These draw their labels with MathTex, which Wanim only loads when it sees a name it knows.
const NEEDS_MATH = /\b(?:BarChart|SampleSpace|add_coordinates|get_T_label|get_secant_slope_group|show_coordinates|InputDecimalMatrix|InputDecimalTable)\b/;

const nextFrame = () => new Promise((r) => setTimeout(r, 0));

// DOM names the engine must take from Obsidian's window, because it draws on a
// canvas there. Everything else (Array, Object, ...) comes from its own realm.
const HOST_CLASSES = ["HTMLElement", "SVGPathElement", "ShadowRoot", "Event", "ResizeObserver"];
const HOST_FUNCTIONS = ["getComputedStyle", "matchMedia", "requestAnimationFrame", "cancelAnimationFrame"];

let pending = null;
let fontUrl = null;
let frame = null;
let linked = null;

/**
 * Unpack the engine once; later calls reuse it.
 *
 * Wanim patches Array.prototype to behave like Python lists, including replacing
 * the `remove` that Obsidian itself relies on. Running it in the page breaks the
 * app, so it lives in a hidden iframe with separate built-ins.
 */
export function loadEngine() {
  pending ??= (async () => {
    frame = document.body.createEl("iframe", { attr: { "aria-hidden": "true" } });
    frame.style.display = "none";
    const realm = frame.contentWindow;

    // exports/module are shadowed so the script does not pick up Electron's.
    new realm.Function("exports", "module", strFromU8(unpack(compilerGz))).call(realm);
    await nextFrame();

    const host = {
      process: { cwd: () => "/", env: {}, argv: [], platform: "browser", stdout: { write() {} } },
      window,
      document,
      console,
    };
    for (const name of HOST_CLASSES) host[name] = window[name];
    for (const name of HOST_FUNCTIONS) host[name] = window[name].bind(window);
    const engine = new realm.Function(
      ...Object.keys(host),
      `${strFromU8(unpack(engineGz))}\nreturn ManimEngine;`,
    )(...Object.values(host));
    await nextFrame();

    // Fixes and addon code have to land between the compiler's base library and the scene.
    const compiler = realm.RapydScript;
    const compile = compiler.compile;
    compiler.compile = async (code, file, options) => {
      const js = await compile(code, file, options);
      return file === "scene.py" ? attach(js, sceneFixes, linked) : js;
    };

    fontUrl = URL.createObjectURL(new Blob([unpack(fontGz)], { type: "font/ttf" }));
    return engine;
  })().catch((e) => {
    releaseEngine();
    throw e;
  });
  return pending;
}

export function releaseEngine() {
  if (fontUrl) URL.revokeObjectURL(fontUrl);
  frame?.remove();
  document.getElementById("wanim-interactive-styles")?.remove();
  fontUrl = frame = pending = null;
}

/** The bundled font covers Latin/Greek/Cyrillic; CJK needs one download. */
export function useFonts(engine, source) {
  engine.wanim.configure_fonts(CJK.test(source) ? [fontUrl, CJK_FONT] : [fontUrl]);
}

export { needsAddons };

/** Run a scene, linking in addon sources (Map of path to Python) when it imports any. */
export async function runScene(engine, source, addons, canvas, { files, background, ...options }) {
  useBackground(engine.wanim, background);
  linked = null;
  // Wanim only knows one module per import statement.
  source = source.replace(/^([ \t]*)import[ \t]+([\w. \t]+(?:,[\w. \t]+)+)(?=\r?$|#)/gm, (_, indent, list) => list.split(",").map((m) => `${indent}import ${m.trim()}`).join("\n"));
  if (needsAddons(source)) {
    linked = await buildScene(frame.contentWindow.RapydScript, source, addons, {
      math: engine.MATH_PUBLIC, random: engine.RANDOM_PUBLIC, itertools: engine.ITERTOOLS_PUBLIC,
    });
    source = linked.source;
    // Wanim guesses these from the scene's own text, which says nothing about its addons.
    options = { ...options, preload: { mathjax: true, fonts: true } };
  } else if (NEEDS_MATH.test(source)) {
    source += "\n# MathTex\n";
  }
  const store = (window[STORE] = new FileStore(files));
  try {
    return await engine.runPythonOnCanvas(source, canvas, options);
  } finally {
    if (window[STORE] === store) delete window[STORE];
  }
}
