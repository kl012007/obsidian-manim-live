import { unzipSync } from "fflate";
import { normalizePath, requestUrl } from "obsidian";

/** Addons are ordinary Python packages or single files, kept in a folder of the vault. */
export class AddonFolder {
  constructor(app, path) {
    this.adapter = app.vault.adapter;
    this.root = normalizePath(path || "Manim Addons");
  }

  /** Top-level names: package folders and single .py files. */
  async list() {
    if (!(await this.adapter.exists(this.root))) return [];
    const { files, folders } = await this.adapter.list(this.root);
    return [...folders, ...files.filter((f) => f.endsWith(".py"))].map((p) => p.split("/").pop()).sort();
  }

  /** Sources of the addons a scene reaches, as a Map of "pkg/mod.py" to text. */
  async read(source) {
    const available = new Map((await this.list()).map((n) => [n.replace(/\.py$/, ""), n]));
    const found = new Map();
    const visit = async (text) => {
      for (const name of topImports(text)) {
        const entry = available.get(name);
        if (!entry) continue;
        available.delete(name);
        const paths = entry.endsWith(".py") ? [`${this.root}/${entry}`] : await this.walk(`${this.root}/${entry}`);
        const texts = await Promise.all(paths.map((p) => this.adapter.read(p)));
        paths.forEach((p, i) => found.set(p.slice(this.root.length + 1), texts[i]));
        for (const t of texts) await visit(t);
      }
    };
    await visit(source);
    return found;
  }

  async walk(dir) {
    const { files, folders } = await this.adapter.list(dir);
    const nested = await Promise.all(folders.map((f) => this.walk(f)));
    return [...files.filter((f) => f.endsWith(".py")), ...nested.flat()];
  }

  /** Download a pure-Python wheel from PyPI and unpack its modules. */
  async install(name) {
    const id = name.trim().replace(/^pip3?\s+install\s+/, "");
    if (!/^[A-Za-z0-9][\w.-]*$/.test(id)) throw new Error("Enter a PyPI package name, such as manim-circuit.");
    const info = await requestUrl({ url: `https://pypi.org/pypi/${id}/json`, throw: false });
    if (info.status === 404) throw new Error(`PyPI has no package called ${id}.`);
    if (info.status !== 200) throw new Error(`PyPI answered with status ${info.status}.`);
    const wheel = info.json.urls.find((u) => u.filename.endsWith("-none-any.whl"));
    if (!wheel) throw new Error(`${id} has no pure-Python wheel, so it cannot run here.`);
    const file = (await requestUrl({ url: wheel.url })).arrayBuffer;
    const digest = [...new Uint8Array(await crypto.subtle.digest("SHA-256", file))].map((b) => b.toString(16).padStart(2, "0")).join("");
    if (digest !== wheel.digests.sha256) throw new Error("The download does not match PyPI's checksum.");

    const entries = Object.entries(unzipSync(new Uint8Array(file), {
      filter: (f) => f.name.endsWith(".py") && isSafe(f.name) && !/^(tests?|docs?|examples?)\/|\.data\//.test(f.name),
    }));
    if (!entries.length) throw new Error(`${id} contains no Python modules.`);
    const text = new TextDecoder();
    for (const [path, bytes] of entries) {
      const target = `${this.root}/${path}`;
      await this.mkdirs(target.slice(0, target.lastIndexOf("/")));
      await this.adapter.write(target, text.decode(bytes));
    }
    return { version: info.json.info.version, modules: [...new Set(entries.map(([p]) => p.split("/")[0].replace(/\.py$/, "")))] };
  }

  async mkdirs(dir) {
    let path = "";
    for (const part of dir.split("/")) {
      path = path ? `${path}/${part}` : part;
      if (!(await this.adapter.exists(path))) await this.adapter.mkdir(path);
    }
  }

  async remove(entry) {
    const path = `${this.root}/${entry}`;
    if (!(await this.adapter.trashSystem(path).catch(() => false))) await this.adapter.trashLocal(path);
  }
}

/** Never write outside the addons folder, whatever the archive says. */
const isSafe = (name) => !/^[/\\]|\\|:/.test(name) && !name.split("/").includes("..");

/** Top-level names of the modules some Python code imports. */
export function topImports(text) {
  const names = new Set();
  for (const [, from, list] of text.matchAll(/^[ \t]*(?:from[ \t]+([A-Za-z_]\w*)[.\w]*[ \t]+import\b|import[ \t]+([^#\n;]+))/gm)) {
    for (const m of from ? [from] : list.split(",")) names.add(m.trim().split(/[.\s]/)[0]);
  }
  return names;
}
