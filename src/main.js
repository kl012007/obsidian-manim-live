import { MarkdownView, Notice, Platform, Plugin, PluginSettingTab, Setting } from "obsidian";
import { installMissing } from "./addons/missing.js";
import { AddonFolder } from "./addons/vault.js";
import { ManimPlayer, PlayerQueue } from "./player.js";
import { releaseEngine } from "./runtime.js";

const DEFAULTS = { autoplay: false, quality: "auto", fps: 30, addons: "Manim Addons" };

export default class ManimLivePlugin extends Plugin {
  async onload() {
    this.settings = Object.assign({}, DEFAULTS, await this.loadData());
    this.queue = new PlayerQueue();
    this.addSettingTab(new ManimLiveSettings(this.app, this));
    this.registerMarkdownCodeBlockProcessor("manim", (source, el, ctx) => {
      ctx.addChild(new ManimPlayer(el, source, this, ctx.sourcePath));
    });
    this.addCommand({
      id: "install-missing-addons",
      name: "Install missing addons for this note",
      checkCallback: (checking) => {
        const view = this.app.workspace.getActiveViewOfType(MarkdownView);
        if (!view || this.installing) return false;
        if (!checking) {
          this.installing = true;
          installMissing(this.app, this.addons(), view.getViewData()).finally(() => (this.installing = false));
        }
        return true;
      },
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

  addons() {
    return new AddonFolder(this.app, this.settings.addons);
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

    new Setting(containerEl).setName("Addons").setHeading()
      .setDesc("Extra Python packages your scenes can import, such as manim-circuit. They run with access to your vault, so only add ones you trust.");
    new Setting(containerEl)
      .setName("Addons folder")
      .setDesc("Where packages and .py files are kept in this vault.")
      .addText((t) => {
        t.setValue(plugin.settings.addons);
        t.inputEl.addEventListener("change", async () => {
          await plugin.set("addons", t.getValue().trim() || DEFAULTS.addons);
          this.display();
        });
      });
    let name = "";
    new Setting(containerEl)
      .setName("Install from PyPI")
      .setDesc("Downloads the package from pypi.org. Installing it again updates it and overwrites its files.")
      .addText((t) => t.setPlaceholder("manim-circuit").onChange((v) => (name = v)))
      .addButton((b) => b.setButtonText("Install").setCta().onClick(async () => {
        b.setDisabled(true).setButtonText("Installing…");
        try {
          const { version, modules } = await plugin.addons().install(name);
          new Notice(`Installed ${name.trim()} ${version}. Import it as ${modules.join(", ")}.`, 8000);
          this.display();
        } catch (e) {
          new Notice(e.message || String(e), 8000);
          b.setDisabled(false).setButtonText("Install");
        }
      }));
    const list = containerEl.createDiv();
    plugin.addons().list().then((entries) => entries.forEach((entry) => new Setting(list)
      .setName(entry.replace(/\.py$/, ""))
      .addExtraButton((b) => b.setIcon("trash").setTooltip("Move to trash").onClick(async () => {
        await plugin.addons().remove(entry);
        this.display();
      }))));
  }
}
