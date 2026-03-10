import { ItemView, WorkspaceLeaf } from "obsidian";
import { init, Terminal, FitAddon } from "ghostty-web";
import type { ITheme } from "ghostty-web";
import { VIEW_TYPE_TERMINAL } from "./constants";
import { spawnPty, type PtyProcess } from "./pty-bridge";

let wasmReady: Promise<void> | null = null;

function ensureWasmInit(): Promise<void> {
  if (!wasmReady) {
    wasmReady = init().catch((err) => {
      wasmReady = null;
      throw err;
    });
  }
  return wasmReady;
}

export interface TerminalViewState {
  pluginDir: string;
  shell: string;
  cwd: string;
  theme: ITheme;
  fontSize: number;
  fontFamily: string;
  cursorStyle: "block" | "underline" | "bar";
  cursorBlink: boolean;
  scrollback: number;
}

export class GhosttyTerminalView extends ItemView {
  private terminal: Terminal | null = null;
  private fitAddon: FitAddon | null = null;
  private pty: PtyProcess | null = null;
  private state: TerminalViewState;
  private exited = false;

  constructor(leaf: WorkspaceLeaf, state: TerminalViewState) {
    super(leaf);
    this.state = state;
  }

  getViewType(): string {
    return VIEW_TYPE_TERMINAL;
  }

  getDisplayText(): string {
    return "Terminal";
  }

  getIcon(): string {
    return "square-terminal";
  }

  async onOpen(): Promise<void> {
    const container = this.containerEl.children[1] as HTMLElement;
    container.empty();
    container.addClass("onyx-terminal-container");

    // Prevent Obsidian from capturing keyboard events inside the terminal
    container.addEventListener("keydown", (e) => {
      // Allow Cmd/Ctrl+Shift+P (command palette) to pass through
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key === "p") return;
      // Allow Cmd/Ctrl+, (settings) to pass through
      if ((e.metaKey || e.ctrlKey) && e.key === ",") return;
      // Stop all other keys from bubbling to Obsidian
      e.stopPropagation();
    });

    try {
      await ensureWasmInit();
    } catch (err) {
      container.createEl("div", {
        cls: "onyx-terminal-error",
        text: `Failed to initialize ghostty-web WASM: ${err}`,
      });
      return;
    }

    const { theme, fontSize, fontFamily, cursorStyle, cursorBlink, scrollback } = this.state;

    const termOpts = {
      theme,
      fontSize,
      fontFamily,
      cursorStyle,
      cursorBlink,
      scrollback,
    };

    // Inner wrapper clips the canvas with border-radius.
    // Must have NO padding — FitAddon reads clientWidth/Height which
    // includes padding, causing a column-count mismatch with the PTY.
    const terminalEl = container.createDiv({ cls: "onyx-terminal-inner" });

    this.terminal = new Terminal(termOpts);
    this.fitAddon = new FitAddon();
    this.terminal.loadAddon(this.fitAddon);
    this.terminal.open(terminalEl);

    // Initial fit
    this.fitAddon.fit();

    // Spawn PTY
    try {
      this.pty = spawnPty({
        pluginDir: this.state.pluginDir,
        shell: this.state.shell,
        cols: this.terminal.cols,
        rows: this.terminal.rows,
        cwd: this.state.cwd,
      });
    } catch (err) {
      this.terminal.write(`\r\n\x1b[1;31mFailed to spawn shell: ${err}\x1b[0m\r\n`);
      return;
    }

    // Wire PTY → Terminal
    this.pty.onData((data) => {
      this.terminal?.write(data);
    });

    // Wire Terminal → PTY
    this.terminal.onData((data) => {
      if (!this.exited) {
        this.pty?.write(data);
      }
    });

    // Handle terminal resize → PTY resize
    this.terminal.onResize(({ cols, rows }) => {
      if (!this.exited) {
        this.pty?.resize(cols, rows);
      }
    });

    // Handle PTY exit
    this.pty.onExit(({ exitCode }) => {
      this.exited = true;
      this.terminal?.write(
        `\r\n\x1b[2m[Process exited with code ${exitCode}]\x1b[0m\r\n`
      );
    });

    // Observe container resizes for auto-fit
    this.fitAddon.observeResize();

    // Focus the terminal
    this.terminal.focus();
  }

  async onClose(): Promise<void> {
    this.fitAddon?.dispose();
    this.fitAddon = null;

    if (this.pty && !this.exited) {
      this.pty.destroy();
    }
    this.pty = null;

    this.terminal?.dispose();
    this.terminal = null;
  }

  focus(): void {
    this.terminal?.focus();
  }
}
