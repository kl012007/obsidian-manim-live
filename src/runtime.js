import { gunzipSync, strFromU8 } from "fflate";
import compilerGz from "asset:compiler";
import engineGz from "asset:engine";
import fontGz from "asset:font";

const CJK_FONT = "https://cdn.jsdelivr.net/npm/@fontsource/noto-serif-sc@4.5.12/files/noto-serif-sc-chinese-simplified-400-normal.woff";
const CJK = /[\u3040-\u30ff\u3400-\u9fff\uf900-\ufaff]/;

function unpack(base64) {
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return gunzipSync(bytes);
}

const nextFrame = () => new Promise((r) => setTimeout(r, 0));

// DOM names the engine must take from Obsidian's window, because it draws on a
// canvas there. Everything else (Array, Object, ...) comes from its own realm.
const HOST_CLASSES = ["HTMLElement", "SVGPathElement", "ShadowRoot", "Event", "ResizeObserver"];
const HOST_FUNCTIONS = ["getComputedStyle", "matchMedia", "requestAnimationFrame", "cancelAnimationFrame"];

let pending = null;
let fontUrl = null;
let frame = null;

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
