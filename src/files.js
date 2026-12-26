// Files a scene names, read from the vault before it runs: Python's open() cannot wait.
const PICTURE = /\.(?:png|jpe?g|gif|webp|bmp)$/i;
const NAMED = /(["'])((?:(?!\1)[^\\\n])+\.(?:jff|xml|json|txt|csv|tsv|md|svg|png|jpe?g|gif|webp|bmp))\1/gi;
/** Pixels are handled one by one in a scene, so photos are read at a workable size. */
const LONGEST = 1024;

/** Collapse "." and ".."; null when the path leaves the vault. */
function resolve(path) {
  const out = [];
  for (const part of path.split(/[\\/]+/)) {
    if (part === "..") {
      if (!out.length) return null;
      out.pop();
    } else if (part && part !== ".") out.push(part);
  }
  return out.join("/");
}

/** Where scenes look for their files; see fixes/scene.txt. */
export const STORE = Symbol.for("manim-live.files");

/** What a scene can open: files read beforehand, and any it writes itself. Writes stay in memory. */
export class FileStore {
  constructor(files = new Map()) {
    this.files = files;
  }

  find(name) {
    const path = resolve(String(name)) ?? String(name);
    const last = path.split("/").pop();
    for (const same of [(k) => k === name, (k) => resolve(k) === path, (k) => k.split("/").pop() === last]) {
      for (const [key, file] of this.files) if (same(key)) return file;
    }
    return null;
  }

  text(name) {
    const file = this.find(name);
    return file && (file.text ?? new TextDecoder().decode(file.bytes));
  }

  picture(name) {
    return this.find(name)?.picture ?? null;
  }

  write(name, text) {
    this.files.set(String(name), { text });
  }
}

/** Every file the source names in quotes, as a Map from the name used to its contents. */
export async function readFiles(app, source, notePath = "") {
  const files = new Map();
  const names = new Set([...source.matchAll(NAMED)].map((m) => m[2]));
  const folder = notePath.split("/").slice(0, -1).join("/");
  for (const name of names) {
    // Next to the note, then from the top of the vault, then by name like a [[link]].
    const guesses = [resolve(`${folder}/${name}`), resolve(name)].filter(Boolean);
    guesses.push(app.metadataCache.getFirstLinkpathDest(name.split("/").pop(), notePath)?.path);
    for (const path of guesses) {
      if (!path || !(await app.vault.adapter.exists(path))) continue;
      files.set(name, await readFile(path, await app.vault.adapter.readBinary(path)));
      break;
    }
  }
  return files;
}

export async function readFile(path, buffer) {
  const bytes = new Uint8Array(buffer);
  return { bytes, picture: PICTURE.test(path) ? await decode(bytes) : null };
}

/** Pixels plus the colour mode Pillow would report. */
async function decode(bytes) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(new Blob([bytes]));
  } catch {
    return null;
  }
  const scale = Math.min(1, LONGEST / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  Object.assign(canvas, { width, height });
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return { width, height, mode: colourMode(bytes), data: ctx.getImageData(0, 0, width, height).data };
}

function colourMode(b) {
  if (b[0] === 0x89 && b[1] === 0x50) return { 0: "L", 2: "RGB", 4: "LA", 6: "RGBA" }[b[25]] ?? "RGBA";
  if (b[0] !== 0xff || b[1] !== 0xd8) return "RGB";
  // JPEG: the frame header says how many components there are.
  for (let i = 2; i + 9 < b.length && b[i] === 0xff; i += 2 + (b[i + 2] << 8 | b[i + 3])) {
    const marker = b[i + 1];
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return b[i + 9] === 1 ? "L" : "RGB";
  }
  return "RGB";
}
