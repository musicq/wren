import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import type { ToolDefinition } from "../core/types.ts";

export const writeTool: ToolDefinition = {
  name: "write",
  description: "Create or overwrite a file with the given UTF-8 content.",
  parameters: {
    type: "object",
    properties: {
      path: { type: "string", description: "File path relative to workspace or absolute." },
      content: { type: "string", description: "Full content to write to the file." },
    },
    required: ["path", "content"],
  },
  async execute(args, ctx) {
    const rawPath = args.path;
    const content = args.content;

    if (typeof rawPath !== "string" || rawPath.length === 0) {
      return { output: 'Parameter "path" must be a non-empty string.', isError: true };
    }
    if (typeof content !== "string") {
      return { output: 'Parameter "content" must be a string.', isError: true };
    }

    const filePath = resolve(ctx.cwd, rawPath);
    await mkdir(dirname(filePath), { recursive: true });
    await Bun.write(filePath, content);

    return { output: `Wrote ${content.length} bytes to ${filePath}` };
  },
};
