import { resolve } from "node:path";
import type { ToolDefinition } from "../core/types.ts";

export const editTool: ToolDefinition = {
  name: "edit",
  description: "Replace exact text inside an existing file.",
  parameters: {
    type: "object",
    properties: {
      path: { type: "string", description: "File path relative to workspace or absolute." },
      target: { type: "string", description: "Exact substring to find." },
      replacement: { type: "string", description: "Replacement text." },
      replaceAll: {
        type: "boolean",
        description: "Replace all occurrences instead of requiring a unique match.",
      },
    },
    required: ["path", "target", "replacement"],
  },
  async execute(args, ctx) {
    const rawPath = args.path;
    const target = args.target;
    const replacement = args.replacement;
    const replaceAll = args.replaceAll === true;

    if (typeof rawPath !== "string" || rawPath.length === 0) {
      return { output: 'Parameter "path" must be a non-empty string.', isError: true };
    }
    if (typeof target !== "string" || target.length === 0) {
      return { output: 'Parameter "target" must be a non-empty string.', isError: true };
    }
    if (typeof replacement !== "string") {
      return { output: 'Parameter "replacement" must be a string.', isError: true };
    }

    const filePath = resolve(ctx.cwd, rawPath);
    const file = Bun.file(filePath);
    if (!(await file.exists())) {
      return { output: `File not found: ${filePath}`, isError: true };
    }

    const content = await file.text();
    const parts = content.split(target);
    const occurrences = parts.length - 1;

    if (occurrences === 0) {
      return { output: `Target text not found in ${filePath}.`, isError: true };
    }
    if (!replaceAll && occurrences > 1) {
      return {
        output: `Target text matched ${occurrences} times in ${filePath}. Provide more context or set replaceAll=true.`,
        isError: true,
      };
    }

    const updated = replaceAll ? parts.join(replacement) : content.replace(target, replacement);
    await Bun.write(filePath, updated);

    return {
      output: `Updated ${filePath} (${replaceAll ? occurrences : 1} replacement${occurrences > 1 && replaceAll ? "s" : ""}).`,
    };
  },
};
