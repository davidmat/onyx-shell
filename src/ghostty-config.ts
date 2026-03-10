import { readFileSync, existsSync } from "fs";
import { join } from "path";
import type { ITheme } from "ghostty-web";
import type { GhosttyConfig } from "./types";
import { GHOSTTY_CONFIG_PATHS, GHOSTTY_THEME_DIRS } from "./constants";

const PALETTE_KEYS: (keyof ITheme)[] = [
  "black", "red", "green", "yellow", "blue", "magenta", "cyan", "white",
  "brightBlack", "brightRed", "brightGreen", "brightYellow",
  "brightBlue", "brightMagenta", "brightCyan", "brightWhite",
];

function parseCursorStyle(value: string): "block" | "underline" | "bar" | undefined {
  const v = value.trim().toLowerCase();
  if (v === "block") return "block";
  if (v === "underline") return "underline";
  if (v === "bar") return "bar";
  return undefined;
}

function normalizeColor(value: string): string | undefined {
  const v = value.trim();
  if (!v) return undefined;
  if (/^[0-9a-fA-F]{6}$/.test(v)) return `#${v}`;
  if (/^#[0-9a-fA-F]{3,8}$/.test(v)) return v;
  return v;
}

function readFile(path: string): string | null {
  try {
    return existsSync(path) ? readFileSync(path, "utf-8") : null;
  } catch {
    return null;
  }
}

/**
 * Find a Ghostty theme file by name across known theme directories.
 */
function findThemeFile(name: string): string | null {
  for (const dir of GHOSTTY_THEME_DIRS) {
    const p = join(dir, name);
    if (existsSync(p)) return p;
  }
  return null;
}

/**
 * Parse a Ghostty key=value file (config or theme) and extract color/palette entries
 * into an ITheme. Returns all non-color config entries via the optional `config` param.
 */
function parseGhosttyKeyValues(
  raw: string,
  config?: GhosttyConfig,
): { theme: ITheme; themeName?: string } {
  const theme: ITheme = {};
  const palette = new Map<number, string>();
  let themeName: string | undefined;

  for (const line of raw.split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;

    const key = trimmed.slice(0, eqIdx).trim();
    const value = trimmed.slice(eqIdx + 1).trim();

    switch (key) {
      // Theme file reference
      case "theme":
        themeName = value;
        break;
      // Config-only keys (skipped when parsing a theme file)
      case "command":
        if (config) config.shell = value;
        break;
      case "font-family":
        if (config) config.fontFamily = value;
        break;
      case "font-size":
        if (config) config.fontSize = parseFloat(value) || undefined;
        break;
      case "cursor-style":
        if (config) config.cursorStyle = parseCursorStyle(value);
        break;
      case "cursor-style-blink":
        if (config) config.cursorBlink = value.toLowerCase() === "true";
        break;
      // Color keys (used in both config and theme files)
      case "foreground":
        theme.foreground = normalizeColor(value);
        break;
      case "background":
        theme.background = normalizeColor(value);
        break;
      case "cursor-color":
        theme.cursor = normalizeColor(value);
        break;
      case "cursor-text":
        theme.cursorAccent = normalizeColor(value);
        break;
      case "selection-background":
        theme.selectionBackground = normalizeColor(value);
        break;
      case "selection-foreground":
        theme.selectionForeground = normalizeColor(value);
        break;
      case "palette": {
        const pEq = value.indexOf("=");
        if (pEq !== -1) {
          const idx = parseInt(value.slice(0, pEq), 10);
          const color = normalizeColor(value.slice(pEq + 1));
          if (!isNaN(idx) && idx >= 0 && idx <= 15 && color) {
            palette.set(idx, color);
          }
        }
        break;
      }
    }
  }

  for (const [idx, color] of palette) {
    const k = PALETTE_KEYS[idx];
    if (k) (theme as Record<string, string>)[k] = color;
  }

  return { theme, themeName };
}

/**
 * Resolve a `theme` value which may be:
 *  - a simple name:         "Catppuccin Frappe"
 *  - a dark/light pair:     "dark:Catppuccin Frappe,light:Catppuccin Latte"
 *
 * Returns the ITheme for the currently-active appearance.
 */
function resolveThemeName(themeName: string): ITheme {
  const isDark = document.body.classList.contains("theme-dark");

  let name = themeName;

  // Handle "dark:X,light:Y" syntax
  if (themeName.includes(":")) {
    const parts = themeName.split(",").map((s) => s.trim());
    for (const part of parts) {
      const [prefix, ...rest] = part.split(":");
      const val = rest.join(":").trim();
      if (isDark && prefix.trim() === "dark") { name = val; break; }
      if (!isDark && prefix.trim() === "light") { name = val; break; }
    }
    // If no match found, fall back to the first part's value
    if (name === themeName) {
      const first = parts[0];
      const colonIdx = first.indexOf(":");
      name = colonIdx !== -1 ? first.slice(colonIdx + 1).trim() : first.trim();
    }
  }

  const themeFile = findThemeFile(name);
  if (!themeFile) return {};

  const raw = readFile(themeFile);
  if (!raw) return {};

  return parseGhosttyKeyValues(raw).theme;
}

/**
 * Parse the user's Ghostty config. Searches known config paths unless
 * an explicit path is provided.
 */
export function parseGhosttyConfig(explicitPath?: string): GhosttyConfig {
  let raw: string | null = null;

  if (explicitPath) {
    raw = readFile(explicitPath);
  } else {
    for (const p of GHOSTTY_CONFIG_PATHS) {
      raw = readFile(p);
      if (raw) break;
    }
  }

  if (!raw) return {};

  const config: GhosttyConfig = {};
  const { theme: inlineTheme, themeName } = parseGhosttyKeyValues(raw, config);

  // Start with colors from a theme file (if referenced), then overlay
  // any inline color overrides from the config itself.
  let resolvedTheme: ITheme = {};
  if (themeName) {
    resolvedTheme = resolveThemeName(themeName);
  }

  const merged: ITheme = { ...resolvedTheme, ...stripUndefined(inlineTheme) };
  if (Object.keys(merged).length > 0) {
    config.theme = merged;
  }

  return config;
}

function stripUndefined(obj: ITheme): ITheme {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out as ITheme;
}
