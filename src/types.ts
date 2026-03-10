import type { ITheme } from "ghostty-web";

export interface GhosttyTerminalSettings {
  ghosttyConfigPath: string;
  shellPath: string;
  fontFamily: string;
  fontSize: number;
  cursorStyle: "block" | "underline" | "bar";
  cursorBlink: boolean;
  scrollback: number;
  defaultCwd: "vault" | "home" | "active-file";
}

export interface GhosttyConfig {
  shell?: string;
  fontFamily?: string;
  fontSize?: number;
  cursorStyle?: "block" | "underline" | "bar";
  cursorBlink?: boolean;
  theme?: ITheme;
}
