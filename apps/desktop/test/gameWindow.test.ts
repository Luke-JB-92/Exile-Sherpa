import { describe, expect, it } from "vitest";
import { GameWindow } from "../src/main/gameWindow";

describe.runIf(process.platform === "win32")("GameWindow helper", () => {
  it("asking a helper that has died answers undefined instead of crashing (EPIPE on close)", async () => {
    const g = new GameWindow(() => undefined);
    g.start();
    const ps = (g as unknown as { ps: import("node:child_process").ChildProcess }).ps;
    ps.removeAllListeners("exit"); // GameWindow never hears that the helper is gone, as during app close
    ps.kill();
    await new Promise((r) => ps.once("exit", r));
    expect(await g.ask()).toBeUndefined();
    g.stop();
    expect(await g.ask()).toBeUndefined();
  }, 10_000);
});
