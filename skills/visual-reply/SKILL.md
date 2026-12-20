---
name: visual-reply
description: Communicate visually instead of writing long walls of text. Use MCP visual tools (`ask_choice`, `explain_flow`, `compare_diff`) or inline visual cards whenever presenting A/B/C options, architectural trade-offs, step-by-step data flows, or before/after comparisons. Triggers on complex decisions, architecture explanations, "покажи визуально", "объясни на схеме", "варианты A/B/C", or multi-option trade-offs.
metadata:
  author: ecomdev-uz
  version: "0.1.0"
  category: productivity
---

# Visual Reply Skill

Humans process visual cards, interactive steps, and side-by-side trade-offs much faster than 40-line walls of markdown prose. Whenever an explanation or decision has structure, **show it visually** and keep surrounding chat prose to 2–4 concise sentences.

## When to Activate

1. **Multi-option Decisions (`A / B / C`):** Choosing an architecture, database schema, library, rollout plan, or product scope with 2–4 options.
2. **System & Data Flows:** Explaining request lifecycles, webhook/payment pipelines, auth flows, background queues, or multi-step debugging causes.
3. **Trade-off / Refactor Comparisons:** Showing `Before vs After`, `Fast MVP vs Scalable`, or `Current vs Proposed` code/architecture.

## Tool Selection Priority

### 1. Prefer `visual-reply` MCP App Tools (Lowest Token Cost, 1-Click Reply)
If the `visual-reply` MCP server is connected (check for `ask_choice`, `explain_flow`, or `compare_diff` tools, including plugin-namespaced names like `visual-reply_visual-reply:ask_choice`):

- **`ask_choice`** — Pass `question`, `recommendation`, and `options` (`id`, `title`, `summary`, `preview`, `pros`, `cons`, `risk`, `recommended`). Always include a concrete `preview` snippet (3–6 lines of example payload, ASCII data path, SQL, or UI sketch) so the user sees what each choice actually looks like.
- **`explain_flow`** — Pass `title`, `summary`, and 3–7 `steps` (`title`, `tag`, `description`, `input`, `action`, `output`, `code`).
- **`compare_diff`** — Pass `title`, `verdict`, `left`, and `right` (`title`, `badge`, `summary`, `points`, `code`).

### 2. Built-in Fallback (When MCP Server Is Not Connected)
- If the host provides inline HTML widgets (e.g. `generative_ui` `<agent-embed>`), render a compact (`< 420px`), flush (`bg-transparent`) interactive switcher card.
- Otherwise, use a compact Mermaid flowchart (`flowchart LR`) paired with a 3-column Markdown comparison table instead of long paragraphs.

## Guardrails

- **Do not duplicate the widget in prose:** When rendering a visual card, do not repeat every bullet point below it in plain text — just state the 1-line recommendation and wait for the user's click or short reply.
- **Concrete previews over abstract buzzwords:** Show real paths, JSON shapes, or UI states inside `preview` / `code` fields.
- **Skip for trivial 1-liners:** Simple yes/no questions, single typo fixes, or 3-line factual answers do not need a visual widget.
