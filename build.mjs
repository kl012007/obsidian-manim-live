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
  // A shape shrunk to a single point was drawn with the outline of the shape before it.
  ["function setCanvasPath(ctx,camera,vmobject){let projectedFlat", "function setCanvasPath(ctx,camera,vmobject){ctx.beginPath();let projectedFlat"],
  // VGroup(a, b, color=RED) took the keywords for a third member.
  ["constructor(...vmobjects){super(),this.add(...vmobjects)}get_type_error_message",
    `constructor(...args){
      let last=args[args.length-1],keywords=last!=null&&typeof last=="object"&&!(last instanceof Mobject)&&!Array.isArray(last)&&typeof last[Symbol.iterator]!="function";
      super(keywords?last:{}),this.add(...(keywords?args.slice(0,-1):args))
    }get_type_error_message`],
  // ImageMobject("photo.png"): take the pixels from the files read beforehand.
  ['let path=get_full_raster_image_path(source);throw this.path=path,new Error(`TODO: ImageMobject file loading not ported yet (resolved path: ${path}); pass a pixel array instead`)',
    `this.path=source;let picture=window[Symbol.for("manim-live.files")]?.picture(source);
     if(!picture)throw new Error("No such picture in this vault: "+source+". Put it next to the note, and write its name in quotes in this code block.");
     source=array19(new Uint8Array(picture.data)).reshape(picture.height,picture.width,4)`],
  // Fading a picture went through nested lists of every pixel, each frame. Work on the bytes when they are there.
  ["this.stroke_opacity=interpolate(mobject1.stroke_opacity,mobject2.stroke_opacity,alpha);let first=mobject1.pixel_array.toArray()",
    `this.stroke_opacity=interpolate(mobject1.stroke_opacity,mobject2.stroke_opacity,alpha);let result=mobject1.pixel_array.astype("uint8"),from=contiguousPixelData(mobject1.pixel_array),to=contiguousPixelData(mobject2.pixel_array),into=contiguousPixelData(result);
     if(from&&to&&into?.BYTES_PER_ELEMENT===1&&this.pixel_array_dtype==="uint8"){
       for(let i=0;i<into.length;i+=1)into[i]=(1-alpha)*Number(from[i])+alpha*Number(to[i]);
       return this.pixel_array=result,this
     }
     let first=mobject1.pixel_array.toArray()`],
  ["set_opacity(alpha){let voxels=this.pixel_array.toArray()",
    `set_opacity(alpha){
     let result=this.pixel_array.astype("uint8"),into=contiguousPixelData(result),width=result.shape[1];
     if(into?.BYTES_PER_ELEMENT===1&&this.pixel_array_dtype==="uint8"&&result.shape[2]===4){
       for(let i=3,at=0;i<into.length;i+=4,at+=1)into[i]=(this.orig_alpha_pixel_array[Math.floor(at/width)]?.[at%width]??0)*alpha;
       return this.pixel_array=result,this.stroke_opacity=alpha,this
     }
     let voxels=this.pixel_array.toArray()`],
  // LaTeX without a colour comes out of MathJax in real black, whatever BLACK is in this note.
  ["mob.get_color().to_hex()===BLACK.to_hex()", 'mob.get_color().to_hex()==="#000000"'],
  // Colours given by name follow the note as well.
  ["let named=NAMED_COLORS[name.toUpperCase()]", "let named=this.neutrals?.[name.toUpperCase()]??NAMED_COLORS[name.toUpperCase()]"],
  // Finished formulas are kept between scenes, which may not share a background.
  ['let parts=["MathTex"]', 'let parts=["MathTex",WHITE.to_hex(),BLACK.to_hex()]'],
  // Create(group) has to look for an override before it insists on a VMobject.
  ['if(typeof pointwise!="function"){let constructorName','if(typeof pointwise!="function"&&!(mobject&&animationOverrideForMobject(mobject,new.target))){let constructorName'],
  // Older Manim let a group without animations pass, and addons written for it build plenty.
  ['begin(){if(this.animations.length===0){let error=new Error(`Trying to play ${this.toString()} without animations, this is not supported. Please add at least one subanimation.`);throw error.name="ValueError",error}this.anim_group_time=0',
    "begin(){this.anim_group_time=0"],
  ['begin(){if(!this.animations||this.animations.length===0){let error=new Error(`Trying to play ${this.toString()} without animations, this is not supported. Please add at least one subanimation.`);throw error.name="ValueError",error}this.update_active_animation(0)}',
    "begin(){this.update_active_animation(0)}"],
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
