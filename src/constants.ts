import { Platform } from "obsidian";

export const VIEW_TYPE_TERMINAL = "onyx-terminal-view";

// XDG path takes priority; macOS Application Support as fallback
export const GHOSTTY_CONFIG_PATHS: string[] = Platform.isMacOS
  ? [
      `${process.env.HOME}/.config/ghostty/config`,
      `${process.env.HOME}/Library/Application Support/com.mitchellh.ghostty/config`,
    ]
  : [`${process.env.HOME}/.config/ghostty/config`];

// Directories where Ghostty looks for theme files (in priority order)
export const GHOSTTY_THEME_DIRS: string[] = [
  // User custom themes
  ...(Platform.isMacOS
    ? [`${process.env.HOME}/Library/Application Support/com.mitchellh.ghostty/themes`]
    : []),
  `${process.env.HOME}/.config/ghostty/themes`,
  // Bundled themes inside the app
  ...(Platform.isMacOS
    ? [
        `${process.env.HOME}/Applications/Ghostty.app/Contents/Resources/ghostty/themes`,
        "/Applications/Ghostty.app/Contents/Resources/ghostty/themes",
      ]
    : ["/usr/share/ghostty/themes"]),
];

export const DEFAULT_SHELL =
  Platform.isMacOS
    ? process.env.SHELL || "/bin/zsh"
    : Platform.isWin
      ? "powershell.exe"
      : process.env.SHELL || "/bin/bash";

export const DEFAULT_FONT_SIZE = 14;
export const DEFAULT_FONT_FAMILY = "monospace";
export const DEFAULT_CURSOR_STYLE: "block" | "underline" | "bar" = "block";
export const DEFAULT_SCROLLBACK = 10000;
