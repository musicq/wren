import { resolve } from "node:path";
import type { ToolDefinition } from "../core/types.ts";

const MAX_READ_LINES = 400;

export const readTool: ToolDefinition = {
  name: "read",
  description: "Read a UTF-8 text file with 1-based line numbers.",
  parameters: {
    type: "object",
    properties: {
      path: { type: "string", description: "File path relative to workspace or absolute." },
      startLine: { type: "integer", description: "1-based starting line (optional)." },
      endLine: { type: "integer", description: "1-based ending line inclusive (optional)." },
    },
    required: ["path"],
  },
  async execute(args, ctx) {
    const rawPath = args.path;
    if (typeof rawPath !== "string" || rawPath.length === 0) {
      return { output: 'Parameter "path" must be a non-empty string.', isError: true };
    }

    const filePath = resolve(ctx.cwd, rawPath);
    const file = Bun.file(filePath);
    if (!(await file.exists())) {
      return { output: `File not found: ${filePath}`, isError: true };
    }

    const text = await file.text();
    const lines = text.split("\n");

    const start =
      typeof args.startLine === "number" && Number.isInteger(args.startLine)
        ? Math.max(1, args.startLine)
        : 1;
    const requestedEnd =
      typeof args.endLine === "number" && Number.isInteger(args.endLine)
        ? Math.min(lines.length, args.endLine)
        : Math.min(lines.length, start + MAX_READ_LINES - 1);

    const end = Math.min(requestedEnd, start + MAX_READ_LINES - 1);
    const slice = lines.slice(start - 1, end);
    const numbered = slice.map((line, i) => `${start + i} | ${line}`).join("\n");
    const truncated = end < lines.length ? `\n... (${lines.length - end} more lines)` : "";

    return { output: `${numbered}${truncated}` };
  },
};
