import { Plugin } from "obsidian";
import type { ITheme } from "ghostty-web";
import { VIEW_TYPE_TERMINAL } from "./constants";
import {
  DEFAULT_SHELL,
  DEFAULT_FONT_SIZE,
  DEFAULT_FONT_FAMILY,
  DEFAULT_CURSOR_STYLE,
  DEFAULT_SCROLLBACK,
} from "./constants";
import type { GhosttyTerminalSettings } from "./types";
import { parseGhosttyConfig } from "./ghostty-config";
import { GhosttyTerminalView, type TerminalViewState } from "./terminal-view";
import { GhosttySettingsTab } from "./settings-tab";
import { dirname } from "path";

const DEFAULT_SETTINGS: GhosttyTerminalSettings = {
  ghosttyConfigPath: "",
  shellPath: "",
  fontFamily: "",
  fontSize: 0,
  cursorStyle: "" as "block",
  cursorBlink: true,
  scrollback: DEFAULT_SCROLLBACK,
  defaultCwd: "vault",
};

// Sensible fallback when no Ghostty config exists
const FALLBACK_THEME: ITheme = {
  background: "#282c34",
  foreground: "#abb2bf",
  cursor: "#528bff",
  cursorAccent: "#282c34",
  selectionBackground: "#3e4451",
  black: "#282c34", red: "#e06c75", green: "#98c379", yellow: "#e5c07b",
  blue: "#61afef", magenta: "#c678dd", cyan: "#56b6c2", white: "#abb2bf",
  brightBlack: "#545862", brightRed: "#e06c75", brightGreen: "#98c379", brightYellow: "#e5c07b",
  brightBlue: "#61afef", brightMagenta: "#c678dd", brightCyan: "#56b6c2", brightWhite: "#c8ccd4",
};

export default class GhosttyTerminalPlugin extends Plugin {
  settings: GhosttyTerminalSettings = DEFAULT_SETTINGS;
  private pendingCwd: string | null = null;

  private get pluginDir(): string {
    return (this.app.vault.adapter as { getBasePath(): string }).getBasePath() +
      "/.obsidian/plugins/onyx-shell";
  }

  async onload(): Promise<void> {
    await this.loadSettings();

    this.registerView(VIEW_TYPE_TERMINAL, (leaf) => {
      const state = this.buildViewState(this.pendingCwd ?? undefined);
      this.pendingCwd = null;
      return new GhosttyTerminalView(leaf, state);
    });

    this.addCommand({
      id: "open-terminal",
      name: "Open terminal",
      callback: () => this.openTerminal(),
    });

    this.addCommand({
      id: "open-terminal-here",
      name: "Open terminal in current file's directory",
      callback: () => this.openTerminal("active-file"),
    });

    this.addCommand({
      id: "open-terminal-sidebar",
      name: "Open terminal in right sidebar",
      callback: () => this.openTerminal(undefined, "right"),
    });

    this.addRibbonIcon("square-terminal", "Open terminal", () => {
      this.openTerminal();
    });

    this.addSettingTab(new GhosttySettingsTab(this.app, this));
  }

  async onunload(): Promise<void> {
    // Detach all terminal leaves so PTY processes are cleaned up
    this.app.workspace.detachLeavesOfType(VIEW_TYPE_TERMINAL);
  }

  async loadSettings(): Promise<void> {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }

  private buildViewState(cwdOverride?: string): TerminalViewState {
    const ghosttyConfig = parseGhosttyConfig(
      this.settings.ghosttyConfigPath || undefined
    );

    // Resolve shell: plugin setting > Ghostty config > system default
    const shell = this.settings.shellPath || ghosttyConfig.shell || DEFAULT_SHELL;

    // Resolve font
    const fontFamily = this.settings.fontFamily || ghosttyConfig.fontFamily || DEFAULT_FONT_FAMILY;
    const fontSize = this.settings.fontSize || ghosttyConfig.fontSize || DEFAULT_FONT_SIZE;

    // Resolve cursor
    const cursorStyle = (this.settings.cursorStyle || ghosttyConfig.cursorStyle || DEFAULT_CURSOR_STYLE) as "block" | "underline" | "bar";
    const cursorBlink = ghosttyConfig.cursorBlink ?? this.settings.cursorBlink;

    // Ghostty config is the source of truth; fallback only when no config exists
    const theme: ITheme = { ...FALLBACK_THEME, ...ghosttyConfig.theme };

    // Resolve CWD
    const cwd = cwdOverride ?? this.resolveCwd(this.settings.defaultCwd);

    return {
      pluginDir: this.pluginDir,
      shell,
      cwd,
      theme,
      fontSize,
      fontFamily,
      cursorStyle,
      cursorBlink,
      scrollback: this.settings.scrollback || DEFAULT_SCROLLBACK,
    };
  }

  private resolveCwd(mode: "vault" | "home" | "active-file"): string {
    if (mode === "active-file") {
      const file = this.app.workspace.getActiveFile();
      if (file) {
        const vaultPath = (this.app.vault.adapter as { getBasePath(): string }).getBasePath();
        return dirname(`${vaultPath}/${file.path}`);
      }
    }
    if (mode === "home") {
      return process.env.HOME || "/";
    }
    // Default: vault root
    return (this.app.vault.adapter as { getBasePath(): string }).getBasePath();
  }

  private async openTerminal(
    cwdMode?: "active-file",
    placement: "tab" | "right" = "tab",
  ): Promise<void> {
    if (cwdMode === "active-file") {
      this.pendingCwd = this.resolveCwd("active-file");
    }

    const leaf = placement === "right"
      ? this.app.workspace.getRightLeaf(false)!
      : this.app.workspace.getLeaf("tab");

    await leaf.setViewState({
      type: VIEW_TYPE_TERMINAL,
      active: true,
    });
    this.app.workspace.revealLeaf(leaf);
  }
}
