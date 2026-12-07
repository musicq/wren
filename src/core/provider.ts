import type {
  CompletionOptions,
  Message,
  Provider,
  ProviderResponse,
  ToolCall,
  ToolDefinition,
} from "./types.ts";

export interface OpenAICompatibleConfig {
  apiKey: string;
  baseUrl?: string;
  model?: string;
}

interface ChatCompletionToolCall {
  id: string;
  type: "function";
  function: {
    name: string;
    arguments: string;
  };
}

interface ChatCompletionResponse {
  choices?: Array<{
    finish_reason?: string;
    message?: {
      content?: string | null;
      tool_calls?: ChatCompletionToolCall[];
    };
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
  error?: {
    message?: string;
  };
}

export class OpenAICompatibleProvider implements Provider {
  readonly name = "openai-compatible";
  readonly model: string;
  private readonly apiKey: string;
  private readonly baseUrl: string;

  constructor(config: OpenAICompatibleConfig) {
    this.apiKey = config.apiKey;
    this.baseUrl = (config.baseUrl ?? "https://api.openai.com/v1").replace(/\/+$/, "");
    this.model = config.model ?? "gpt-5-mini";
  }

  async complete(
    messages: readonly Message[],
    tools: readonly ToolDefinition[],
    options?: CompletionOptions,
  ): Promise<ProviderResponse> {
    const payload: Record<string, unknown> = {
      model: this.model,
      messages: messages.map((msg) => toApiMessage(msg)),
    };

    if (tools.length > 0) {
      payload.tools = tools.map((tool) => ({
        type: "function",
        function: {
          name: tool.name,
          description: tool.description,
          parameters: tool.parameters,
        },
      }));
    }

    const res = await fetch(`${this.baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify(payload),
      signal: options?.signal,
    });

    const data = (await res.json()) as ChatCompletionResponse;
    if (!res.ok) {
      const detail = data.error?.message ?? res.statusText;
      throw new Error(`Provider request failed (${res.status}): ${detail}`);
    }

    const choice = data.choices?.[0];
    const message = choice?.message;
    if (!message) {
      throw new Error("Provider returned no completion choices.");
    }

    const toolCalls: ToolCall[] = (message.tool_calls ?? []).map((call) => ({
      id: call.id,
      name: call.function.name,
      arguments: call.function.arguments,
    }));

    return {
      content: message.content ?? "",
      toolCalls,
      finishReason: choice.finish_reason,
      usage: data.usage
        ? {
            inputTokens: data.usage.prompt_tokens,
            outputTokens: data.usage.completion_tokens,
            totalTokens: data.usage.total_tokens,
          }
        : undefined,
    };
  }
}

function toApiMessage(message: Message): Record<string, unknown> {
  if (message.role === "tool") {
    return {
      role: "tool",
      tool_call_id: message.toolCallId,
      content: message.content,
    };
  }

  if (message.role === "assistant" && message.toolCalls && message.toolCalls.length > 0) {
    return {
      role: "assistant",
      content: message.content || null,
      tool_calls: message.toolCalls.map((call) => ({
        id: call.id,
        type: "function",
        function: {
          name: call.name,
          arguments: call.arguments,
        },
      })),
    };
  }

  return {
    role: message.role,
    content: message.content,
  };
}

export function createProviderFromEnv(overrides?: {
  model?: string;
  baseUrl?: string;
}): OpenAICompatibleProvider {
  const apiKey = process.env.WREN_API_KEY ?? process.env.OPENAI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "Missing API key. Set WREN_API_KEY (or OPENAI_API_KEY) in your environment.",
    );
  }

  return new OpenAICompatibleProvider({
    apiKey,
    baseUrl: overrides?.baseUrl ?? process.env.WREN_BASE_URL,
    model: overrides?.model ?? process.env.WREN_MODEL,
  });
}
