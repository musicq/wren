import { resolve } from "node:path";
import { parseArgs } from "node:util";

export interface CliOptions {
  prompt?: string;
  model?: string;
  baseUrl?: string;
  cwd: string;
  maxTurns: number;
  help: boolean;
  version: boolean;
}

export const HELP_TEXT = `wren - a tiny, fast coding agent

Usage:
  wren [options] [prompt]

Options:
  -p, --prompt <text>    Run a single prompt in headless mode and exit
  -m, --model <name>     Model name (default: WREN_MODEL or gpt-5-mini)
      --base-url <url>   OpenAI-compatible API base URL (default: WREN_BASE_URL)
  -C, --cwd <dir>        Working directory (default: current directory)
      --max-turns <n>    Max agent turns per request (default: 20)
  -v, --version          Print version
  -h, --help             Show help

Environment:
  WREN_API_KEY           API key (falls back to OPENAI_API_KEY)
  WREN_BASE_URL          API base URL (default: https://api.openai.com/v1)
  WREN_MODEL             Model name (default: gpt-5-mini)
`;

export function parseCliArgs(argv: readonly string[]): CliOptions {
  const { values, positionals } = parseArgs({
    args: [...argv],
    allowPositionals: true,
    options: {
      prompt: { type: "string", short: "p" },
      model: { type: "string", short: "m" },
      "base-url": { type: "string" },
      cwd: { type: "string", short: "C" },
      "max-turns": { type: "string" },
      help: { type: "boolean", short: "h", default: false },
      version: { type: "boolean", short: "v", default: false },
    },
  });

  const maxTurnsRaw = values["max-turns"];
  let maxTurns = 20;
  if (maxTurnsRaw !== undefined) {
    const parsed = Number.parseInt(maxTurnsRaw, 10);
    if (!Number.isInteger(parsed) || parsed <= 0) {
      throw new Error(`Invalid --max-turns value: ${maxTurnsRaw}`);
    }
    maxTurns = parsed;
  }

  const positionalPrompt = positionals.join(" ").trim();
  const prompt = values.prompt ?? (positionalPrompt.length > 0 ? positionalPrompt : undefined);

  return {
    prompt,
    model: values.model,
    baseUrl: values["base-url"],
    cwd: resolve(values.cwd ?? process.cwd()),
    maxTurns,
    help: values.help ?? false,
    version: values.version ?? false,
  };
}
