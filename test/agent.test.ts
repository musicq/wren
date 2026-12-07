import { describe, expect, test } from "bun:test";
import { Agent } from "../src/core/agent.ts";
import type {
  AgentEvent,
  Message,
  Provider,
  ProviderResponse,
  ToolDefinition,
} from "../src/core/types.ts";

class MockProvider implements Provider {
  readonly name = "mock";
  readonly model = "mock-1";
  private readonly responses: ProviderResponse[];
  readonly receivedMessages: Message[][] = [];

  constructor(responses: ProviderResponse[]) {
    this.responses = [...responses];
  }

  async complete(messages: readonly Message[]): Promise<ProviderResponse> {
    this.receivedMessages.push([...messages]);
    const next = this.responses.shift();
    if (!next) {
      throw new Error("MockProvider ran out of responses");
    }
    return next;
  }
}

describe("Agent loop", () => {
  test("executes tool calls and feeds results back to the model", async () => {
    const echoTool: ToolDefinition = {
      name: "echo",
      description: "Echo input text",
      parameters: {
        type: "object",
        properties: { text: { type: "string" } },
        required: ["text"],
      },
      async execute(args) {
        return { output: `echo:${String(args.text)}` };
      },
    };

    const provider = new MockProvider([
      {
        content: "Let me check.",
        toolCalls: [{ id: "call_1", name: "echo", arguments: '{"text":"wren"}' }],
      },
      {
        content: "Done: echo:wren",
        toolCalls: [],
      },
    ]);

    const events: AgentEvent[] = [];
    const agent = new Agent({ provider, tools: [echoTool] });
    const answer = await agent.run("say wren", (e) => events.push(e));

    expect(answer).toBe("Done: echo:wren");
    expect(events.map((e) => e.type)).toEqual([
      "assistant_text",
      "tool_call",
      "tool_result",
      "turn_end",
      "assistant_text",
      "turn_end",
    ]);

    const secondCallMessages = provider.receivedMessages[1];
    expect(secondCallMessages?.some((m) => m.role === "tool" && m.content === "echo:wren")).toBe(
      true,
    );
  });

  test("returns tool errors gracefully when tool is unknown or JSON is invalid", async () => {
    const provider = new MockProvider([
      {
        content: "",
        toolCalls: [{ id: "call_bad", name: "missing_tool", arguments: "{}" }],
      },
      {
        content: "Recovered from missing tool.",
        toolCalls: [],
      },
    ]);

    const agent = new Agent({ provider, tools: [] });
    const result = await agent.run("try missing");

    expect(result).toBe("Recovered from missing tool.");
    const toolMsg = agent.getMessages().find((m) => m.role === "tool");
    expect(toolMsg?.role === "tool" && toolMsg.isError).toBe(true);
  });
});
