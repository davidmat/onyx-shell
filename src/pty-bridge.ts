import { Platform } from "obsidian";

// node-pty types
interface IPty {
  onData: (callback: (data: string) => void) => { dispose(): void };
  onExit: (callback: (e: { exitCode: number; signal?: number }) => void) => { dispose(): void };
  write(data: string): void;
  resize(cols: number, rows: number): void;
  kill(signal?: string): void;
  pid: number;
  process: string;
}

interface NodePtyModule {
  spawn(
    shell: string,
    args: string[],
    options: {
      name?: string;
      cols?: number;
      rows?: number;
      cwd?: string;
      env?: Record<string, string>;
    }
  ): IPty;
}

let nodePty: NodePtyModule | null = null;

function loadNodePty(pluginDir: string): NodePtyModule {
  if (nodePty) return nodePty;

  // In Obsidian (Electron), native modules must be loaded via the Node.js require
  // that's exposed on `window`. We load from the plugin's own node_modules.
  const nodeRequire: NodeRequire =
    (window as unknown as Record<string, NodeRequire>).require ??
    (globalThis as unknown as Record<string, NodeRequire>).require;

  const path = nodeRequire("path");
  const ptyPath = path.join(pluginDir, "node_modules", "node-pty");

  try {
    nodePty = nodeRequire(ptyPath) as NodePtyModule;
  } catch (err) {
    throw new Error(
      `Failed to load node-pty from ${ptyPath}. ` +
      `Run 'npm run rebuild:electron' in the plugin directory. ` +
      `Original error: ${err}`
    );
  }

  return nodePty;
}

export interface PtyProcess {
  onData(callback: (data: string) => void): void;
  onExit(callback: (e: { exitCode: number; signal?: number }) => void): void;
  write(data: string): void;
  resize(cols: number, rows: number): void;
  destroy(): void;
  pid: number;
}

export function spawnPty(opts: {
  pluginDir: string;
  shell: string;
  args?: string[];
  cols: number;
  rows: number;
  cwd: string;
  env?: Record<string, string>;
}): PtyProcess {
  const pty = loadNodePty(opts.pluginDir);

  const env: Record<string, string> = {
    ...process.env as Record<string, string>,
    TERM: "xterm-256color",
    COLORTERM: "truecolor",
    TERM_PROGRAM: "onyx-shell",
    ...opts.env,
  };

  // On macOS, ensure PATH includes common locations
  if (Platform.isMacOS && env.PATH && !env.PATH.includes("/usr/local/bin")) {
    env.PATH = `/usr/local/bin:/opt/homebrew/bin:${env.PATH}`;
  }

  const proc = pty.spawn(opts.shell, opts.args ?? [], {
    name: "xterm-256color",
    cols: opts.cols,
    rows: opts.rows,
    cwd: opts.cwd,
    env,
  });

  const disposables: Array<{ dispose(): void }> = [];

  return {
    onData(callback: (data: string) => void) {
      disposables.push(proc.onData(callback));
    },
    onExit(callback: (e: { exitCode: number; signal?: number }) => void) {
      disposables.push(proc.onExit(callback));
    },
    write(data: string) {
      proc.write(data);
    },
    resize(cols: number, rows: number) {
      try {
        proc.resize(cols, rows);
      } catch {
        // Ignore resize errors on dead process
      }
    },
    destroy() {
      for (const d of disposables) d.dispose();
      disposables.length = 0;
      try {
        proc.kill();
      } catch {
        // already dead
      }
    },
    get pid() {
      return proc.pid;
    },
  };
}
