import { spawn, type ChildProcessWithoutNullStreams } from "node:child_process";

/**
 * Asks Windows (never the game) two things: which program's window is in front, and the clipboard's change
 * counter (GetClipboardSequenceNumber: a number, not the clipboard's content). One PowerShell process
 * answers a line per question. "pob" brings Path of Building's window to the front, without any simulated input.
 */
const SCRIPT = `
Add-Type -Namespace SherpaW -Name U -MemberDefinition @'
[DllImport("user32.dll")] public static extern System.IntPtr GetForegroundWindow();
[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(System.IntPtr h, out uint pid);
[DllImport("user32.dll")] public static extern uint GetClipboardSequenceNumber();
[DllImport("user32.dll")] public static extern bool SetForegroundWindow(System.IntPtr h);
[DllImport("user32.dll")] public static extern bool ShowWindowAsync(System.IntPtr h, int cmd);
[DllImport("user32.dll")] public static extern bool IsIconic(System.IntPtr h);
'@
$lastPid = -1; $name = ''
while ($null -ne ($l = [Console]::In.ReadLine())) {
  if ($l -eq 'pob') {
    $h = (Get-Process -Name 'Path of Building-PoE2*' -ErrorAction SilentlyContinue | Where-Object { $_.MainWindowHandle -ne 0 } | Select-Object -First 1).MainWindowHandle
    if ($h) {
      if ([SherpaW.U]::IsIconic($h)) { [void][SherpaW.U]::ShowWindowAsync($h, 9) }
      [void][SherpaW.U]::SetForegroundWindow($h)
      Start-Sleep -Milliseconds 150
      # Windows may refuse that to a program in the background; a window that is restored still comes to the front.
      if ([SherpaW.U]::GetForegroundWindow() -ne $h) { [void][SherpaW.U]::ShowWindowAsync($h, 6); [void][SherpaW.U]::ShowWindowAsync($h, 9) }
    }
    [Console]::Out.WriteLine("pob|$([int][bool]$h)")
    continue
  }
  $p = [uint32]0
  [void][SherpaW.U]::GetWindowThreadProcessId([SherpaW.U]::GetForegroundWindow(), [ref]$p)
  if ($p -ne $lastPid) { $lastPid = $p; $name = try { (Get-Process -Id $p -ErrorAction Stop).ProcessName } catch { '' } }
  [Console]::Out.WriteLine("$([SherpaW.U]::GetClipboardSequenceNumber())|$name")
}
`;

/** PoE2's process: PathOfExile.exe, PathOfExileSteam.exe, PathOfExile_x64*.exe. */
export const isGameProcess = (name: string) => /^PathOfExile/i.test(name);

export interface WindowInfo {
  clipSeq: number;
  gameInFront: boolean;
}

export class GameWindow {
  private ps?: ChildProcessWithoutNullStreams;
  private waiting: ((i: WindowInfo) => void)[] = [];
  private pobWaiting?: (found: boolean) => void;
  private buf = "";
  /** Last answer; undefined until the helper runs (then callers behave as before: game assumed in front). */
  last?: WindowInfo;

  private onChange: (i: WindowInfo, before?: WindowInfo) => void;
  constructor(onChange: (i: WindowInfo, before?: WindowInfo) => void) {
    this.onChange = onChange;
  }

  start() {
    if (process.platform !== "win32") return;
    const encoded = Buffer.from(SCRIPT, "utf16le").toString("base64");
    this.ps = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-EncodedCommand", encoded], { windowsHide: true });
    this.ps.stdout.on("data", (d: Buffer) => {
      this.buf += d.toString();
      let i;
      while ((i = this.buf.indexOf("\n")) >= 0) {
        const line = this.buf.slice(0, i).trim();
        this.buf = this.buf.slice(i + 1);
        const [seq, name = ""] = line.split("|");
        if (seq === "pob") this.pobWaiting?.(name === "1");
        if (!/^\d+$/.test(seq)) continue;
        const info = { clipSeq: Number(seq), gameInFront: isGameProcess(name) };
        const before = this.last;
        this.last = info;
        if (!before || before.gameInFront !== info.gameInFront) this.onChange(info, before);
        this.waiting.shift()?.(info);
      }
    });
    this.ps.on("exit", () => {
      this.ps = undefined;
      this.last = undefined; // unknown again: behave as before
      this.waiting.splice(0).forEach((r) => r(undefined as unknown as WindowInfo));
    });
    this.ps.on("error", () => undefined);
    // Writing to a helper that is exiting (app closing, PowerShell gone) fails with EPIPE: ask() then times out.
    this.ps.stdin.on("error", () => undefined);
  }

  /** A fresh answer, or undefined when the helper doesn't run or takes longer than 300 ms. */
  ask(): Promise<WindowInfo | undefined> {
    if (!this.ps) return Promise.resolve(undefined);
    return new Promise((resolve) => {
      const t = setTimeout(() => resolve(undefined), 300);
      this.waiting.push((i) => {
        clearTimeout(t);
        resolve(i);
      });
      this.ps!.stdin.write("?\n");
    });
  }

  /** Brings Path of Building to the front; false when it isn't open, undefined when the helper doesn't answer. */
  showPob(): Promise<boolean | undefined> {
    if (!this.ps) return Promise.resolve(undefined);
    return new Promise((resolve) => {
      setTimeout(() => resolve(undefined), 3000);
      this.pobWaiting = resolve;
      this.ps!.stdin.write("pob\n");
    });
  }

  stop() {
    const ps = this.ps;
    this.ps = undefined; // no more questions while it exits
    ps?.kill();
  }
}
