import { createInterface } from "node:readline/promises";
import type { Agent } from "../core/agent.ts";
import type { AgentEvent } from "../core/types.ts";

const DIM = "\x1b[2m";
const CYAN = "\x1b[36m";
const RED = "\x1b[31m";
const GREEN = "\x1b[32m";
const RESET = "\x1b[0m";

function formatEvent(event: AgentEvent): void {
  switch (event.type) {
    case "assistant_text":
      process.stdout.write(`\n${event.text}\n`);
      break;
    case "tool_call":
      process.stderr.write(
        `${DIM}${CYAN}[tool] ${event.call.name}(${truncate(event.call.arguments, 120)})${RESET}\n`,
      );
      break;
    case "tool_result": {
      const color = event.result.isError ? RED : GREEN;
      const status = event.result.isError ? "err" : "ok";
      process.stderr.write(
        `${DIM}${color}[${status}] ${event.call.name}: ${truncate(event.result.output.replace(/\n/g, " "), 120)}${RESET}\n`,
      );
      break;
    }
    case "turn_end":
      break;
  }
}

function truncate(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}...` : text;
}

export async function runSinglePrompt(agent: Agent, prompt: string): Promise<void> {
  await agent.run(prompt, formatEvent);
}

export async function runRepl(agent: Agent, meta: { model: string; cwd: string }): Promise<void> {
  process.stdout.write(
    `${CYAN}wren${RESET} ${DIM}(model: ${meta.model}, cwd: ${meta.cwd})${RESET}\n` +
      `${DIM}Type a prompt, or /clear, /help, /exit.${RESET}\n\n`,
  );

  const rl = createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  try {
    while (true) {
      let line: string;
      try {
        line = await rl.question(`${CYAN}wren>${RESET} `);
      } catch {
        break;
      }

      const input = line.trim();
      if (!input) continue;

      if (input === "/exit" || input === "/quit") {
        break;
      }
      if (input === "/clear") {
        agent.reset();
        process.stdout.write(`${DIM}Conversation cleared.${RESET}\n`);
        continue;
      }
      if (input === "/help") {
        process.stdout.write(`${DIM}Commands: /clear, /help, /exit${RESET}\n`);
        continue;
      }

      try {
        await agent.run(input, formatEvent);
        process.stdout.write("\n");
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        process.stderr.write(`${RED}Error: ${message}${RESET}\n`);
      }
    }
  } finally {
    rl.close();
  }
}
