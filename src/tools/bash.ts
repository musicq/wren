import type { ToolDefinition } from "../core/types.ts";

const DEFAULT_TIMEOUT_MS = 30_000;
const MAX_OUTPUT_CHARS = 16_000;

export const bashTool: ToolDefinition = {
  name: "bash",
  description: "Run a shell command in the workspace directory.",
  parameters: {
    type: "object",
    properties: {
      command: { type: "string", description: "Shell command to execute." },
      timeoutMs: {
        type: "integer",
        description: "Timeout in milliseconds (default 30000).",
      },
    },
    required: ["command"],
  },
  async execute(args, ctx) {
    const command = args.command;
    if (typeof command !== "string" || command.trim().length === 0) {
      return { output: 'Parameter "command" must be a non-empty string.', isError: true };
    }

    const timeoutMs =
      typeof args.timeoutMs === "number" && args.timeoutMs > 0
        ? args.timeoutMs
        : DEFAULT_TIMEOUT_MS;

    const proc = Bun.spawn(["sh", "-c", command], {
      cwd: ctx.cwd,
      stdout: "pipe",
      stderr: "pipe",
    });

    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      proc.kill();
    }, timeoutMs);

    const onAbort = () => proc.kill();
    ctx.signal?.addEventListener("abort", onAbort, { once: true });

    try {
      const [stdout, stderr, exitCode] = await Promise.all([
        new Response(proc.stdout).text(),
        new Response(proc.stderr).text(),
        proc.exited,
      ]);

      const combined = [stdout, stderr].filter(Boolean).join("\n").trim();
      const output =
        combined.length > MAX_OUTPUT_CHARS
          ? `${combined.slice(0, MAX_OUTPUT_CHARS)}\n... (truncated ${combined.length - MAX_OUTPUT_CHARS} chars)`
          : combined;

      if (timedOut) {
        return {
          output: `Command timed out after ${timeoutMs}ms.\n${output}`.trim(),
          isError: true,
        };
      }

      return {
        output: output || `(exit code ${exitCode})`,
        isError: exitCode !== 0,
      };
    } finally {
      clearTimeout(timer);
      ctx.signal?.removeEventListener("abort", onAbort);
    }
  },
};
