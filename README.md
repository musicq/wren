# wren

A tiny, fast, extensible coding agent built with **Bun** and **TypeScript**.

## Architecture

```
src/
├── index.ts            # CLI entrypoint
├── cli/
│   ├── args.ts         # CLI flags & prompt parsing
│   └── repl.ts         # Interactive REPL + single-shot (-p) runner
├── core/
│   ├── types.ts        # Core message, tool, and provider abstractions
│   ├── agent.ts        # Decoupled agent loop (model -> tools -> repeat)
│   └── provider.ts     # OpenAI-compatible HTTP provider (zero runtime deps)
└── tools/
    ├── index.ts        # Tool registry & default toolset
    ├── read.ts         # Read file contents with line numbers
    ├── write.ts        # Write / create files
    ├── edit.ts         # Exact search-and-replace edits
    └── bash.ts         # Run shell commands via Bun.spawn
```

## Quick Start

```bash
bun install
bun test
bun run typecheck
```

### Run wren

Set an OpenAI-compatible API key (works with OpenAI, OpenRouter, DeepSeek, local Ollama/vLLM, etc.):

```bash
export WREN_API_KEY="your-api-key"
# Optional:
# export WREN_BASE_URL="https://api.openai.com/v1"
# export WREN_MODEL="gpt-5-mini"

# Interactive mode
bun run start

# Single-shot headless mode
bun run start -- -p "List the files in this repo and explain the structure"
```

### Compile standalone binary

```bash
bun run build
./dist/wren --help
```
