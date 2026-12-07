import type { ToolDefinition } from "../core/types.ts";
import { bashTool } from "./bash.ts";
import { editTool } from "./edit.ts";
import { readTool } from "./read.ts";
import { writeTool } from "./write.ts";

export { bashTool, editTool, readTool, writeTool };

export function createDefaultTools(): ToolDefinition[] {
  return [readTool, writeTool, editTool, bashTool];
}
