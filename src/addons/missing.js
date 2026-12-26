import { Modal, Notice, Setting } from "obsidian";
import { isProvided } from "./index.js";
import { topImports } from "./vault.js";

/** Import name to PyPI name, for the packages the README lists as working. */
const KNOWN = new Map([
  "manim-automata", "manim-cad-drawing-utils", "manim-circuit", "manim-data-structures", "manim-dsa", "manim-eng", "manim-gearbox", "manim-ml",
  "manim-neural-network", "manim-physics", "manim-play-timeline", "manim-rubikscube", "manim-sequence-diagram",
].map((id) => [id.replace(/-/g, "_"), id]).concat([["ManimExtras", "manim-extras"]]));

/** Packages that install but cannot run on Wanim. */
const UNSUPPORTED = new Set(["manimlib", "manimpango", "manim_chemistry", "manim_slides", "manim_tikz", "manim_voiceover"]);

/** The code of every manim block in a note, also inside quotes, callouts and lists. */
export function manimBlocks(markdown) {
  const blocks = [];
  let fence = null, lines = [];
  for (const raw of markdown.split(/\r?\n/)) {
    const line = raw.replace(/^(?:\s*>)+ ?/, "");
    if (!fence) {
      const open = line.match(/^\s*(?:(?:[-*+]|\d+[.)])\s+)*(`{3,}|~{3,})\s*([^\s`]*)/);
      if (open) [fence, lines] = [{ mark: open[1], manim: open[2] === "manim" }, []];
    } else if (new RegExp(`^\\s*${fence.mark[0]}{${fence.mark.length},}\\s*$`).test(line)) {
      if (fence.manim) blocks.push(lines.join("\n"));
      fence = null;
    } else lines.push(line);
  }
  if (fence?.manim) blocks.push(lines.join("\n"));
  return blocks;
}

/** Sort the imports a note cannot resolve into what to install, what to ask about and what to leave. */
export async function findMissing(folder, blocks) {
  const installed = new Set((await folder.list()).map((n) => n.replace(/\.py$/, "")));
  const missing = { install: new Map(), ask: new Map(), unsupported: [], other: [] };
  const own = new Set(blocks.flatMap((text) => [...topImports(text)]));
  // Addons can need other addons. Their remaining imports are often optional, so those are not reported.
  const reached = [...(await folder.read(blocks.join("\n"))).values()].flatMap((text) => [...topImports(text)]);
  for (const name of new Set([...own, ...reached])) {
    if (installed.has(name) || isProvided(name)) continue;
    if (KNOWN.has(name)) missing.install.set(name, KNOWN.get(name));
    else if (!own.has(name)) continue;
    else if (UNSUPPORTED.has(name)) missing.unsupported.push(name);
    else if (/^manim/i.test(name)) missing.ask.set(name, name.replace(/_/g, "-"));
    else missing.other.push(name);
  }
  return missing;
}

/** Install every addon the note's scenes import and the vault does not have yet. */
export async function installMissing(app, folder, markdown) {
  const blocks = manimBlocks(markdown);
  if (!blocks.length) return void new Notice("This note has no manim code blocks.");
  const progress = new Notice("Checking addons…", 0);
  const done = [], failed = [], tried = new Set();
  let missing;
  try {
    for (;;) {
      missing = await findMissing(folder, blocks);
      let next = [...missing.install].filter(([name]) => !tried.has(name));
      const ask = [...missing.ask].filter(([name]) => !tried.has(name));
      ask.forEach(([name]) => tried.add(name));
      if (ask.length && await confirm(app, ask.map(([, id]) => id))) next = next.concat(ask);
      if (!next.length) break;
      for (const [name, id] of next) {
        tried.add(name);
        progress.setMessage(`Installing ${id}…`);
        try {
          const { version, modules } = await folder.install(id);
          if (modules.includes(name)) done.push(`${id} ${version}`);
          else failed.push(`${id}: it does not contain ${name}.`);
        } catch (e) {
          failed.push(`${id}: ${e.message || e}`);
        }
      }
    }
  } catch (e) {
    failed.push(e.message || String(e));
  } finally {
    progress.hide();
  }
  const skipped = missing ? [...missing.ask.values()].filter((id) => !failed.some((f) => f.startsWith(`${id}:`))) : [];
  const report = [
    done.length && `Installed ${done.join(", ")}. Press Play to run the scenes.`,
    failed.length && `Could not install ${failed.join("\n")}`,
    skipped.length && `Not installed: ${skipped.join(", ")}.`,
    missing?.unsupported.length && `Does not work in Manim Live: ${missing.unsupported.join(", ")}.`,
    missing?.other.length && `Not Manim addons, so left alone: ${missing.other.join(", ")}.`,
  ].filter(Boolean);
  new Notice(report.join("\n\n") || "Every addon this note uses is already installed.", report.length ? 12000 : 5000);
}

/** Anyone can publish a package under any name, so unfamiliar ones are confirmed first. */
function confirm(app, ids) {
  return new Promise((resolve) => {
    const modal = new Modal(app);
    let answer = false;
    modal.titleEl.setText("Install unfamiliar addons?");
    modal.contentEl.createEl("p", { text: "This note imports packages that have not been tried with Manim Live. Addons run with access to your vault, so only install ones you trust." });
    const list = modal.contentEl.createEl("ul");
    ids.forEach((id) => list.createEl("li", { text: `${id} (pypi.org/project/${id})` }));
    new Setting(modal.contentEl)
      .addButton((b) => b.setButtonText("Install").setCta().onClick(() => { answer = true; modal.close(); }))
      .addButton((b) => b.setButtonText("Skip").onClick(() => modal.close()));
    modal.onClose = () => resolve(answer);
    modal.open();
  });
}
