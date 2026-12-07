import type {
  AgentEvent,
  Message,
  Provider,
  ToolCall,
  ToolDefinition,
  ToolResult,
} from "./types.ts";

export interface AgentOptions {
  provider: Provider;
  tools?: ToolDefinition[];
  systemPrompt?: string;
  cwd?: string;
  maxTurns?: number;
}

const DEFAULT_SYSTEM_PROMPT = `You are wren, a tiny, fast, pragmatic coding agent.
You have tools to read, write, edit files, and run shell commands in the user's workspace.
- Inspect relevant files before editing.
- Make minimal, accurate edits and verify changes with tests or commands when appropriate.
- Keep responses concise and direct.`;

export class Agent {
  private readonly provider: Provider;
  private readonly tools: Map<string, ToolDefinition>;
  private readonly cwd: string;
  private readonly maxTurns: number;
  private readonly systemPrompt: string;
  private messages: Message[];

  constructor(options: AgentOptions) {
    this.provider = options.provider;
    this.tools = new Map((options.tools ?? []).map((tool) => [tool.name, tool]));
    this.cwd = options.cwd ?? process.cwd();
    this.maxTurns = options.maxTurns ?? 20;
    this.systemPrompt = options.systemPrompt ?? DEFAULT_SYSTEM_PROMPT;
    this.messages = [{ role: "system", content: this.systemPrompt }];
  }

  getMessages(): readonly Message[] {
    return this.messages;
  }

  reset(): void {
    this.messages = [{ role: "system", content: this.systemPrompt }];
  }

  async run(
    userInput: string,
    onEvent?: (event: AgentEvent) => void,
    signal?: AbortSignal,
  ): Promise<string> {
    this.messages.push({ role: "user", content: userInput });

    const toolList = Array.from(this.tools.values());
    let lastContent = "";

    for (let turn = 1; turn <= this.maxTurns; turn++) {
      const response = await this.provider.complete(this.messages, toolList, { signal });
      lastContent = response.content;

      this.messages.push({
        role: "assistant",
        content: response.content,
        toolCalls: response.toolCalls.length > 0 ? response.toolCalls : undefined,
      });

      if (response.content.length > 0) {
        onEvent?.({ type: "assistant_text", text: response.content });
      }

      if (response.toolCalls.length === 0) {
        onEvent?.({ type: "turn_end", turn, usage: response.usage });
        return lastContent;
      }

      for (const call of response.toolCalls) {
        onEvent?.({ type: "tool_call", call });
        const result = await this.executeToolCall(call, signal);
        onEvent?.({ type: "tool_result", call, result });

        this.messages.push({
          role: "tool",
          toolCallId: call.id,
          name: call.name,
          content: result.output,
          isError: result.isError,
        });
      }

      onEvent?.({ type: "turn_end", turn, usage: response.usage });
    }

    throw new Error(`Agent exceeded maxTurns (${this.maxTurns}) without finishing.`);
  }

  private async executeToolCall(call: ToolCall, signal?: AbortSignal): Promise<ToolResult> {
    const tool = this.tools.get(call.name);
    if (!tool) {
      return {
        output: `Unknown tool: ${call.name}`,
        isError: true,
      };
    }

    let parsedArgs: unknown;
    try {
      parsedArgs = call.arguments.trim() ? JSON.parse(call.arguments) : {};
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return {
        output: `Invalid JSON arguments for tool "${call.name}": ${message}`,
        isError: true,
      };
    }

    if (typeof parsedArgs !== "object" || parsedArgs === null || Array.isArray(parsedArgs)) {
      return {
        output: `Tool "${call.name}" arguments must be a JSON object.`,
        isError: true,
      };
    }

    try {
      return await tool.execute(parsedArgs as Record<string, unknown>, {
        cwd: this.cwd,
        signal,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      return {
        output: `Tool "${call.name}" failed: ${message}`,
        isError: true,
      };
    }
  }
}
