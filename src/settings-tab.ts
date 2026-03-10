import { PluginSettingTab, Setting, App } from "obsidian";
import type GhosttyTerminalPlugin from "./main";
import {
  GHOSTTY_CONFIG_PATHS,
  DEFAULT_SHELL,
  DEFAULT_FONT_FAMILY,
  DEFAULT_FONT_SIZE,
  DEFAULT_CURSOR_STYLE,
  DEFAULT_SCROLLBACK,
} from "./constants";

export class GhosttySettingsTab extends PluginSettingTab {
  plugin: GhosttyTerminalPlugin;

  constructor(app: App, plugin: GhosttyTerminalPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    new Setting(containerEl)
      .setName("Ghostty config path")
      .setDesc("Path to your Ghostty configuration file (leave empty for auto-detect)")
      .addText((text) =>
        text
          .setPlaceholder(GHOSTTY_CONFIG_PATHS[0])
          .setValue(this.plugin.settings.ghosttyConfigPath)
          .onChange(async (value) => {
            this.plugin.settings.ghosttyConfigPath = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Shell")
      .setDesc("Shell program to launch (leave empty to use Ghostty config or system default)")
      .addText((text) =>
        text
          .setPlaceholder(DEFAULT_SHELL)
          .setValue(this.plugin.settings.shellPath)
          .onChange(async (value) => {
            this.plugin.settings.shellPath = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Font family")
      .setDesc("Override font family (leave empty to use Ghostty config)")
      .addText((text) =>
        text
          .setPlaceholder(DEFAULT_FONT_FAMILY)
          .setValue(this.plugin.settings.fontFamily)
          .onChange(async (value) => {
            this.plugin.settings.fontFamily = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Font size")
      .setDesc("Override font size in pixels (0 = use Ghostty config)")
      .addText((text) =>
        text
          .setPlaceholder(String(DEFAULT_FONT_SIZE))
          .setValue(String(this.plugin.settings.fontSize || ""))
          .onChange(async (value) => {
            this.plugin.settings.fontSize = parseInt(value, 10) || 0;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Cursor style")
      .setDesc("Terminal cursor style")
      .addDropdown((drop) =>
        drop
          .addOptions({
            "": "Use Ghostty config",
            block: "Block",
            underline: "Underline",
            bar: "Bar",
          })
          .setValue(this.plugin.settings.cursorStyle)
          .onChange(async (value) => {
            this.plugin.settings.cursorStyle = value as typeof this.plugin.settings.cursorStyle;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Cursor blink")
      .setDesc("Enable cursor blinking")
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.cursorBlink)
          .onChange(async (value) => {
            this.plugin.settings.cursorBlink = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Scrollback lines")
      .setDesc("Number of scrollback lines to keep")
      .addText((text) =>
        text
          .setPlaceholder(String(DEFAULT_SCROLLBACK))
          .setValue(String(this.plugin.settings.scrollback || ""))
          .onChange(async (value) => {
            this.plugin.settings.scrollback = parseInt(value, 10) || DEFAULT_SCROLLBACK;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Default working directory")
      .setDesc("Starting directory for new terminal sessions")
      .addDropdown((drop) =>
        drop
          .addOptions({
            vault: "Vault root",
            home: "Home directory",
            "active-file": "Active file's directory",
          })
          .setValue(this.plugin.settings.defaultCwd)
          .onChange(async (value) => {
            this.plugin.settings.defaultCwd = value as "vault" | "home" | "active-file";
            await this.plugin.saveSettings();
          })
      );
  }
}
