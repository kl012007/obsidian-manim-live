import { Platform, Plugin, PluginSettingTab, Setting } from "obsidian";
import { ManimPlayer, PlayerQueue } from "./player.js";
import { releaseEngine } from "./runtime.js";

const DEFAULTS = { autoplay: false, quality: "auto", fps: 30 };

export default class ManimLivePlugin extends Plugin {
  async onload() {
    this.settings = Object.assign({}, DEFAULTS, await this.loadData());
    this.queue = new PlayerQueue();
    this.addSettingTab(new ManimLiveSettings(this.app, this));
    this.registerMarkdownCodeBlockProcessor("manim", (source, el, ctx) => {
      ctx.addChild(new ManimPlayer(el, source, this));
    });
    this.register(async () => {
      const players = [...this.queue.players];
      players.forEach((p) => p.dispose());
      await Promise.all(players.map((p) => p.stop()));
      releaseEngine();
    });
  }

  quality() {
    if (this.settings.quality !== "auto") return this.settings.quality;
    return Platform.isMobile ? "-ql" : "-qm";
  }

  async set(key, value) {
    this.settings[key] = value;
    await this.saveData(this.settings);
  }
}

class ManimLiveSettings extends PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display() {
    const { containerEl, plugin } = this;
    containerEl.empty();
    new Setting(containerEl)
      .setName("Autoplay")
      .setDesc("Play animations when they scroll into view. Code blocks run with access to your vault, so leave this off if you open notes from other people.")
      .addToggle((t) => t.setValue(plugin.settings.autoplay).onChange((v) => plugin.set("autoplay", v)));
    new Setting(containerEl)
      .setName("Quality")
      .setDesc("Auto uses 480p on mobile and 720p on desktop.")
      .addDropdown((d) => d
        .addOptions({ auto: "Auto", "-ql": "480p", "-qm": "720p", "-qh": "1080p" })
        .setValue(plugin.settings.quality)
        .onChange((v) => plugin.set("quality", v)));
    new Setting(containerEl)
      .setName("Frame rate")
      .addDropdown((d) => d
        .addOptions({ 15: "15 fps", 30: "30 fps", 60: "60 fps" })
        .setValue(String(plugin.settings.fps))
        .onChange((v) => plugin.set("fps", Number(v))));
  }
}
