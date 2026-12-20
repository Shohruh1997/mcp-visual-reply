# mcp-visual-reply

[![CI](https://github.com/Shohruh1997/mcp-visual-reply/actions/workflows/ci.yml/badge.svg)](https://github.com/Shohruh1997/mcp-visual-reply/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-sky.svg)](LICENSE)

**Stop reading 50-line walls of AI text.**  
`mcp-visual-reply` gives AI coding agents (`Antigravity`, `Claude Desktop`, `Claude Code`, `Codex`, `Cursor`, `VS Code`) interactive visual cards for **A/B/C decisions**, **step-by-step architecture flows**, and **side-by-side trade-off comparisons** — with **1-click replies** straight back to the agent.

Built on the official **MCP Apps (`@modelcontextprotocol/ext-apps` / SEP-1865)** standard + **Agent Skills (`SKILL.md`)**, with **zero runtime npm dependencies** and an automatic `127.0.0.1` browser fallback for pure CLI agents.

---

## Features (3 Visual Modes)

1. **`ask_choice` — Interactive A/B/C Decision Cards**
   - Switch between options (`A`, `B`, `C` or keyboard `1`–`4`), inspect concrete code/flow previews, pros, cons, and risks, add an optional note, and send your pick to the agent in **1 click**.
2. **`explain_flow` — Step-by-Step Architecture Explorer**
   - Click through pipeline stages (`Step 1 → Step 2 → Step 3` or `← / →` keys) to inspect `Input`, `Action`, `Output`, and payload snippets without drowning in prose.
3. **`compare_diff` — Side-by-Side Visual Trade-offs**
   - Compare `Current vs Proposed` or `Option A vs Option B` side by side on desktop (stacked cleanly on `360px` mobile viewports).

## Cross-Platform Support

| Host / Agent | Rendering Mode | 1-Click Reply Back to Agent |
|---|---|---|
| **Antigravity** | Inline MCP App (`ui://visual-reply/app.html`) | `app.sendMessage()` directly in chat |
| **Claude Desktop / VS Code** | Inline MCP App (`SEP-1865`) | `app.sendMessage()` / `updateModelContext()` |
| **Claude Code CLI / Codex CLI** | Local ephemeral `http://127.0.0.1:<port>` tab | HTTP callback resolves MCP tool result directly |

---

## Quick Install

### 1. MCP Server (`npx` — Claude Code, Codex, Cursor, Claude Desktop)

Run directly from GitHub via `npx` (zero runtime dependencies, prebuilt UI bundle included):

```json
{
  "mcpServers": {
    "visual-reply": {
      "command": "npx",
      "args": ["-y", "github:Shohruh1997/mcp-visual-reply"]
    }
  }
}
```

Or add in one command with **Claude Code CLI**:
```bash
claude mcp add --scope user visual-reply -- npx -y github:Shohruh1997/mcp-visual-reply
```

### 2. Antigravity Plugin (Full Bundle: MCP App + Skill + Rule)

```bash
git clone https://github.com/Shohruh1997/mcp-visual-reply.git ~/.gemini/config/plugins/visual-reply
```

### 3. Global Agent Skill (`skills.sh`)

```bash
npx skills add Shohruh1997/mcp-visual-reply
```

---

## Environment Variables

- `VISUAL_REPLY_NO_BROWSER=1` — Disable opening a local browser window when running inside headless/SSH CLI sessions (returns clean Markdown summary immediately).
- `VISUAL_REPLY_APP_HTML=/path/to/app.html` — Override the bundled UI HTML path during local UI development.

## Development & Verification

```bash
npm install
npm run build   # bundles @modelcontextprotocol/ext-apps + UI into dist/app.html
npm test        # runs node:test suite (MCP protocol, CSP check, 127.0.0.1 CLI round-trip)
```

## License

MIT © [Ecomdev](https://ecomdev.uz)
