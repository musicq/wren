#!/usr/bin/env bun
import pkg from "../package.json" with { type: "json" };
import { HELP_TEXT, parseCliArgs } from "./cli/args.ts";
import { runRepl, runSinglePrompt } from "./cli/repl.ts";
import { Agent } from "./core/agent.ts";
import { createProviderFromEnv } from "./core/provider.ts";
import { createDefaultTools } from "./tools/index.ts";

async function main(): Promise<void> {
  const options = parseCliArgs(Bun.argv.slice(2));

  if (options.help) {
    process.stdout.write(HELP_TEXT);
    return;
  }

  if (options.version) {
    process.stdout.write(`wren ${pkg.version}\n`);
    return;
  }

  const provider = createProviderFromEnv({
    model: options.model,
    baseUrl: options.baseUrl,
  });

  const agent = new Agent({
    provider,
    tools: createDefaultTools(),
    cwd: options.cwd,
    maxTurns: options.maxTurns,
  });

  if (options.prompt) {
    await runSinglePrompt(agent, options.prompt);
  } else {
    await runRepl(agent, { model: provider.model, cwd: options.cwd });
  }
}

main().catch((error) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`wren: ${message}\n`);
  process.exit(1);
});
