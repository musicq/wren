import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { bashTool, editTool, readTool, writeTool } from "../src/tools/index.ts";

describe("built-in tools", () => {
  let cwd: string;

  beforeEach(async () => {
    cwd = await mkdtemp(join(tmpdir(), "wren-tools-"));
  });

  afterEach(async () => {
    await rm(cwd, { recursive: true, force: true });
  });

  test("write and read file with line numbers", async () => {
    const writeRes = await writeTool.execute(
      { path: "nested/hello.txt", content: "alpha\nbeta\ngamma" },
      { cwd },
    );
    expect(writeRes.isError).toBeUndefined();

    const readRes = await readTool.execute(
      { path: "nested/hello.txt", startLine: 2, endLine: 3 },
      { cwd },
    );
    expect(readRes.isError).toBeUndefined();
    expect(readRes.output).toBe("2 | beta\n3 | gamma");
  });

  test("edit replaces unique match and guards ambiguous matches", async () => {
    await writeTool.execute({ path: "app.ts", content: "const x = 1;\nconst y = 1;\n" }, { cwd });

    const ambiguous = await editTool.execute(
      { path: "app.ts", target: "1", replacement: "2" },
      { cwd },
    );
    expect(ambiguous.isError).toBe(true);

    const unique = await editTool.execute(
      { path: "app.ts", target: "const x = 1;", replacement: "const x = 42;" },
      { cwd },
    );
    expect(unique.isError).toBeUndefined();

    const after = await readTool.execute({ path: "app.ts" }, { cwd });
    expect(after.output).toContain("1 | const x = 42;");
    expect(after.output).toContain("2 | const y = 1;");
  });

  test("bash runs command in cwd and captures exit status", async () => {
    const ok = await bashTool.execute({ command: "printf 'hi-wren'" }, { cwd });
    expect(ok.isError).toBe(false);
    expect(ok.output).toBe("hi-wren");

    const fail = await bashTool.execute({ command: "echo boom >&2 && exit 2" }, { cwd });
    expect(fail.isError).toBe(true);
    expect(fail.output).toContain("boom");
  });
});
