import { MarkdownRenderChild, setIcon } from "obsidian";
import { backgroundOf, isDark, picksBackground } from "./colors.js";
import { readFiles } from "./files.js";
import { loadEngine, needsAddons, runScene, useFonts } from "./runtime.js";

const SIZES = { "-ql": [854, 480], "-qm": [1280, 720], "-qh": [1920, 1080] };

/** One scene plays at a time: Wanim's quality config is global, and phones are phones. */
export class PlayerQueue {
  active = null;
  players = new Set();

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
    if (this.active) return;
    for (const p of this.players) if (p.wantsAutoplay()) return void p.run();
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
      else if (this.visible) {
        this.followTheme();
        this.plugin.queue.autoplayNext();
      }
    }, { threshold: 0.01 });
    this.observer.observe(this.stage);
    this.registerEvent(this.plugin.app.workspace.on("css-change", () => this.followTheme()));
  }

  /** A frame drawn for the old theme would stand out, so offer to play it again. */
  async followTheme() {
    // Obsidian takes notes apart while scrolling; what comes back into view is checked again.
    if (!this.background || !this.containerEl.isConnected || String(backgroundOf(this.containerEl)) === String(this.background)) return;
    await this.stop();
    this.background = null;
    this.hasRun = false;
    this.resetCanvas();
    this.setRunning(false);
    this.plugin.queue.autoplayNext();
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

  run() {
    if (this.abort) return this.running;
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
      this.background = picksBackground(this.source, addons) ? null : backgroundOf(this.containerEl);
      await runScene(engine, this.source, addons, this.canvas, {
        files,
        background: this.background,
        quality: this.plugin.quality(),
        fps: this.plugin.settings.fps,
        theme: isDark(this.background ?? [0, 0, 0]) ? "dark" : "light",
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
