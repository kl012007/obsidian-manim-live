import { MarkdownRenderChild, setIcon } from "obsidian";
import { readFiles } from "./files.js";
import { loadEngine, needsAddons, runScene, useFonts } from "./runtime.js";

const SIZES = { "-ql": [854, 480], "-qm": [1280, 720], "-qh": [1920, 1080] };

/** One scene plays at a time: Wanim's quality config is global, and phones are phones. */
export class PlayerQueue {
  active = null;
  players = new Set();
  // Nothing tells a scene that the modal covering it closed, so watch the page while one waits for that.
  covers = new MutationObserver(() => this.autoplayNext());

  async start(player) {
    const previous = this.active;
    this.active = player; // claim the slot first, so nothing autoplays into the gap
    if (previous && previous !== player) await previous.stop();
  }

  finished(player) {
    if (this.active !== player) return;
    this.active = null;
    this.autoplayNext();
  }

  autoplayNext() {
    this.covers.disconnect();
    // A scene that autoplay started behind a modal makes way for one inside that modal, and may autoplay again later.
    const cover = this.active?.auto && this.active.coveredBy();
    if (this.active && !cover) return;
    for (const p of this.players) {
      if (!p.wantsAutoplay()) continue;
      const over = p.coveredBy();
      if (over) this.covers.observe(over.parentElement, { childList: true });
      else if (!cover || cover.contains(p.containerEl)) {
        if (this.active) this.active.hasRun = false;
        return void p.run(true);
      }
    }
  }
}

export class ManimPlayer extends MarkdownRenderChild {
  constructor(el, source, plugin, notePath) {
    super(el);
    this.notePath = notePath;
    this.source = source;
    this.plugin = plugin;
    this.visible = false;
    this.hasRun = false;
    this.auto = false; // started by autoplay, not by a press on the button
    this.abort = null;
    this.running = null;
  }

  onload() {
    const root = this.containerEl;
    root.addClass("manim-live");
    this.stage = root.createDiv({ cls: "manim-live-stage" });
    this.canvas = this.stage.createEl("canvas");
    this.resetCanvas();
    this.overlay = this.stage.createEl("button", {
      cls: "manim-live-play",
      attr: { "aria-label": "Play animation" },
    });
    setIcon(this.overlay, "play");
    this.registerDomEvent(this.overlay, "click", () => this.run());

    const bar = root.createDiv({ cls: "manim-live-bar" });
    this.button = bar.createEl("button", { cls: "manim-live-button" });
    this.registerDomEvent(this.button, "click", () => (this.abort ? this.stop() : this.run()));
    this.status = bar.createSpan({ cls: "manim-live-status" });
    this.error = root.createEl("pre", { cls: "manim-live-error" });
    this.error.hide();
    this.setRunning(false);

    this.plugin.queue.players.add(this);
    this.observer = new IntersectionObserver(([entry]) => {
      this.visible = entry.isIntersecting;
      // Off screen: stop burning battery.
      if (!this.visible && this.abort) this.stop();
      else if (this.visible) this.plugin.queue.autoplayNext();
    }, { threshold: 0.01 });
    this.observer.observe(this.stage);
  }

  onunload() {
    this.dispose();
    this.stop();
  }

  dispose() {
    this.observer?.disconnect();
    this.plugin.queue.players.delete(this);
    this.overlay.disabled = this.button.disabled = true;
  }

  wantsAutoplay() {
    return this.plugin.settings.autoplay && this.visible && !this.hasRun && !this.abort;
  }

  /** The open modal in front of this scene, if any. The observer still counts a covered scene as visible. */
  coveredBy() {
    const top = [...this.containerEl.ownerDocument.querySelectorAll(".modal-container")].pop();
    return top && !top.contains(this.containerEl) ? top : null;
  }

  resetCanvas() {
    const [w, h] = SIZES[this.plugin.quality()];
    this.canvas.width = w;
    this.canvas.height = h;
  }

  setRunning(on) {
    this.overlay.toggle(!on && !this.hasRun);
    this.button.empty();
    setIcon(this.button.createSpan(), on ? "square" : this.hasRun ? "rotate-ccw" : "play");
    this.button.createSpan({ text: on ? "Stop" : this.hasRun ? "Replay" : "Play" });
  }

  async stop() {
    this.abort?.abort();
    await this.running;
  }

  run(auto = false) {
    if (this.abort) return this.running;
    this.auto = auto;
    const abort = (this.abort = new AbortController());
    this.running = this.execute(abort.signal).finally(() => {
      this.abort = null;
      this.running = null;
      this.setRunning(false);
      this.status.setText("");
      this.plugin.queue.finished(this);
    });
    return this.running;
  }

  async execute(signal) {
    this.hasRun = true;
    this.error.hide();
    this.setRunning(true);
    this.status.setText("Loading…");
    try {
      await this.plugin.queue.start(this);
      const engine = await loadEngine();
      if (signal.aborted) return;
      useFonts(engine, this.source);
      this.status.setText("Preparing…");
      const addons = needsAddons(this.source) ? await this.plugin.addons().read(this.source) : new Map();
      const files = await readFiles(this.plugin.app, this.source, this.notePath);
      if (signal.aborted) return;
      await runScene(engine, this.source, addons, this.canvas, {
        files,
        quality: this.plugin.quality(),
        fps: this.plugin.settings.fps,
        theme: document.body.hasClass("theme-dark") ? "dark" : "light",
        signal,
        onScene: (name) => this.status.setText(name),
        onSceneReady: (scene) => {
          // Interactive scenes own touches; others must let the note scroll.
          const interactive = scene instanceof engine.wanim.InteractiveScene;
          this.stage.toggleClass("is-interactive", interactive);
          if (interactive) this.stage.setAttr("data-ignore-swipe", "true");
          else this.stage.removeAttribute("data-ignore-swipe");
        },
      });
    } catch (e) {
      if (signal.aborted || e?.name === "AbortError") return;
      console.error("[manim-live]", e);
      this.error.setText(`${e?.__wan_where ? `In addon ${e.__wan_where}: ` : ""}${e?.message || e}`);
      this.error.show();
    }
  }
}
