export type JsonSchema = {
  type: "object" | "string" | "number" | "integer" | "boolean" | "array";
  description?: string;
  properties?: Record<string, JsonSchema>;
  required?: string[];
  items?: JsonSchema;
  enum?: string[];
};

export interface ToolCall {
  id: string;
  name: string;
  arguments: string;
}

export type Message =
  | { role: "system"; content: string }
  | { role: "user"; content: string }
  | { role: "assistant"; content: string; toolCalls?: ToolCall[] }
  | { role: "tool"; toolCallId: string; name: string; content: string; isError?: boolean };

export interface ToolContext {
  cwd: string;
  signal?: AbortSignal;
}

export interface ToolResult {
  output: string;
  isError?: boolean;
}

export interface ToolDefinition {
  name: string;
  description: string;
  parameters: JsonSchema;
  execute: (args: Record<string, unknown>, ctx: ToolContext) => Promise<ToolResult>;
}

export interface TokenUsage {
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
}

export interface ProviderResponse {
  content: string;
  toolCalls: ToolCall[];
  usage?: TokenUsage;
  finishReason?: string;
}

export interface CompletionOptions {
  signal?: AbortSignal;
}

export interface Provider {
  readonly name: string;
  readonly model: string;
  complete: (
    messages: readonly Message[],
    tools: readonly ToolDefinition[],
    options?: CompletionOptions,
  ) => Promise<ProviderResponse>;
}

export type AgentEvent =
  | { type: "assistant_text"; text: string }
  | { type: "tool_call"; call: ToolCall }
  | { type: "tool_result"; call: ToolCall; result: ToolResult }
  | { type: "turn_end"; turn: number; usage?: TokenUsage };
