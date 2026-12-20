import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { promptViaLocalBrowser } from './cliFallback.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
export const APP_URI = 'ui://visual-reply/app.html';
export const APP_MIME = 'text/html;profile=mcp-app';

const RESOURCE_META = {
  ui: { prefersBorder: false },
  'com.google.antigravity/ui': { scrollable: false },
};

const TOOL_UI_META = {
  ui: { resourceUri: APP_URI },
  'ui/resourceUri': APP_URI,
};

export function loadAppHtml() {
  const customPath = process.env.VISUAL_REPLY_APP_HTML;
  const target = customPath || path.join(ROOT_DIR, 'dist/app.html');
  return fs.readFileSync(target, 'utf8');
}

export const TOOLS = [
  {
    name: 'ask_choice',
    title: 'Visual A/B/C Choice Cards',
    description:
      'Render an interactive visual A/B/C decision card with clickable tabs, code/diagram previews, pros/cons/risks, and 1-click selection instead of a long wall of text. Use whenever presenting 2–4 architectural options, product decisions, or clarifying questions.',
    _meta: TOOL_UI_META,
    inputSchema: {
      type: 'object',
      properties: {
        question: { type: 'string', description: 'Main decision question shown at the top.' },
        context: { type: 'string', description: 'Short 1-sentence background context.' },
        recommendation: { type: 'string', description: 'Short badge, e.g. "Recommend A: lowest risk".' },
        wait_in_cli: {
          type: 'boolean',
          description: 'If running in a pure CLI agent without MCP Apps UI, open a 127.0.0.1 browser card and wait for user click (default: true).',
        },
        options: {
          type: 'array',
          description: '2 to 4 visual options (A, B, C...).',
          items: {
            type: 'object',
            properties: {
              id: { type: 'string', description: 'Short label like "A", "B", "C".' },
              title: { type: 'string', description: 'Concise option title.' },
              summary: { type: 'string', description: 'What we get if we pick this option.' },
              preview: { type: 'string', description: 'Concrete mini-example: ASCII flow, config snippet, SQL/API payload, or UI layout.' },
              pros: { type: 'array', items: { type: 'string' } },
              cons: { type: 'array', items: { type: 'string' } },
              risk: { type: 'string', description: 'Key risk or rollback cost.' },
              recommended: { type: 'boolean', description: 'Mark true on the recommended option.' },
            },
          },
        },
      },
    },
  },
  {
    name: 'explain_flow',
    title: 'Interactive Step-by-Step Flow',
    description:
      'Render an interactive step-by-step architecture, request lifecycle, or data-flow explorer. Users click through steps (1 → 2 → 3) to inspect Input, Action, Output, and code snippets instead of reading a long paragraph.',
    _meta: TOOL_UI_META,
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Flow or architecture title.' },
        summary: { type: 'string', description: '1-sentence overview of the pipeline.' },
        steps: {
          type: 'array',
          description: 'Ordered steps of the flow (2 to 8 steps).',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string', description: 'Short step name (2–4 words).' },
              tag: { type: 'string', description: 'Component/layer badge, e.g. "Worker", "MySQL", "Queue".' },
              description: { type: 'string', description: 'Plain-language explanation of this step.' },
              input: { type: 'string', description: 'What enters this step.' },
              action: { type: 'string', description: 'Key transformation or check.' },
              output: { type: 'string', description: 'What leaves this step.' },
              code: { type: 'string', description: 'Optional short snippet or example payload.' },
            },
          },
        },
      },
    },
  },
  {
    name: 'compare_diff',
    title: 'Visual Side-by-Side Comparison',
    description:
      'Render a clean side-by-side visual card comparing Before vs After or Approach A vs Approach B with bullet points, code/config examples, and optional 1-click selection.',
    _meta: TOOL_UI_META,
    inputSchema: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Comparison title.' },
        summary: { type: 'string', description: 'Short context.' },
        verdict: { type: 'string', description: 'Short takeaway badge.' },
        selectable: { type: 'boolean', description: 'Show Choose buttons on each side (default: true).' },
        left: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            badge: { type: 'string' },
            summary: { type: 'string' },
            points: { type: 'array', items: { type: 'string' } },
            code: { type: 'string' },
          },
        },
        right: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            badge: { type: 'string' },
            summary: { type: 'string' },
            points: { type: 'array', items: { type: 'string' } },
            code: { type: 'string' },
          },
        },
      },
    },
  },
];

function defaultChoiceData() {
  return {
    question: 'Visual Reply is active — pick an option to test',
    context: 'Click between tabs A / B to inspect trade-offs and send your choice in 1 click.',
    recommendation: 'Recommend A',
    options: [
      {
        id: 'A',
        title: 'Visual Cards',
        summary: 'Interactive tabs with concrete previews and 1-click response.',
        preview: '[Agent] -> ask_choice() -> [Interactive Card] -> 1-click reply',
        pros: ['Fast to scan', 'Zero wall of text'],
        cons: ['Best for 2–4 options'],
        recommended: true,
      },
      {
        id: 'B',
        title: 'Plain Text Wall',
        summary: 'Traditional 40-line markdown prose.',
        preview: 'Paragraph 1...\nParagraph 2...\nParagraph 3...',
        pros: ['Works everywhere'],
        cons: ['Hard to compare trade-offs quickly'],
      },
    ],
  };
}

export function formatMarkdownSummary(mode, data) {
  if (mode === 'ask_choice') {
    const opts = (data.options || [])
      .map((o, i) => {
        const id = o.id || String.fromCharCode(65 + i);
        const rec = o.recommended ? ' (Recommended)' : '';
        return `- **${id}: ${o.title || id}${rec}** — ${o.summary || ''}`;
      })
      .join('\n');
    return `Rendered visual choice card: **${data.question || 'Decision'}**\n${opts}`;
  }
  if (mode === 'explain_flow') {
    const steps = (data.steps || [])
      .map((s, i) => `${i + 1}. **${s.title || `Step ${i + 1}`}** — ${s.description || s.action || ''}`)
      .join('\n');
    return `Rendered interactive flow: **${data.title || 'Flow'}**\n${steps}`;
  }
  if (mode === 'compare_diff') {
    return `Rendered visual comparison: **${data.title || 'Comparison'}** (${data.left?.title || 'Left'} vs ${data.right?.title || 'Right'})`;
  }
  return 'Rendered visual widget.';
}

export function detectInlineUiSupport(initParams) {
  if (!initParams || typeof initParams !== 'object') return false;
  const caps = initParams.capabilities || {};
  if (caps.extensions?.['io.modelcontextprotocol/ui']) return true;
  if (caps.experimental?.mcpApps || caps.ui) return true;
  const clientName = String(initParams.clientInfo?.name || '').toLowerCase();
  if (
    clientName.includes('antigravity') ||
    clientName.includes('claude-ai') ||
    clientName.includes('claude desktop') ||
    clientName.includes('vscode') ||
    clientName.includes('visual studio')
  ) {
    return true;
  }
  return false;
}

export function createServerSession({ enableCliBrowser = process.env.VISUAL_REPLY_NO_BROWSER !== '1' } = {}) {
  let hostSupportsInlineUi = false;

  async function handleRequest(msg) {
    const { id, method, params } = msg;

    if (method === 'initialize') {
      hostSupportsInlineUi = detectInlineUiSupport(params);
      return {
        jsonrpc: '2.0',
        id,
        result: {
          protocolVersion: params?.protocolVersion || '2025-03-26',
          capabilities: {
            tools: {},
            resources: {},
          },
          serverInfo: {
            name: 'mcp-visual-reply',
            version: '0.1.0',
          },
        },
      };
    }

    if (method === 'ping') {
      return { jsonrpc: '2.0', id, result: {} };
    }

    if (method === 'tools/list') {
      return { jsonrpc: '2.0', id, result: { tools: TOOLS } };
    }

    if (method === 'resources/list') {
      return {
        jsonrpc: '2.0',
        id,
        result: {
          resources: [
            {
              uri: APP_URI,
              name: 'Visual Reply Interactive UI',
              description: 'Self-contained MCP App HTML view for ask_choice, explain_flow, and compare_diff.',
              mimeType: APP_MIME,
              _meta: RESOURCE_META,
            },
          ],
        },
      };
    }

    if (method === 'resources/read') {
      hostSupportsInlineUi = true;
      if (params?.uri !== APP_URI) {
        return {
          jsonrpc: '2.0',
          id,
          error: { code: -32602, message: `Unknown resource URI: ${params?.uri}` },
        };
      }
      return {
        jsonrpc: '2.0',
        id,
        result: {
          contents: [
            {
              uri: APP_URI,
              mimeType: APP_MIME,
              text: loadAppHtml(),
              _meta: RESOURCE_META,
            },
          ],
        },
      };
    }

    if (method === 'tools/call') {
      const name = params?.name;
      const rawArgs = params?.arguments && typeof params.arguments === 'object' ? params.arguments : {};

      if (!['ask_choice', 'explain_flow', 'compare_diff'].includes(name)) {
        return {
          jsonrpc: '2.0',
          id,
          error: { code: -32602, message: `Unknown tool: ${name}` },
        };
      }

      const data =
        name === 'ask_choice' && (!Array.isArray(rawArgs.options) || rawArgs.options.length === 0)
          ? defaultChoiceData()
          : rawArgs;

      const structuredContent = { mode: name, data };
      let summaryText = formatMarkdownSummary(name, data);

      // CLI Web Fallback when host has no inline MCP App iframe support
      if (
        !hostSupportsInlineUi &&
        enableCliBrowser &&
        name === 'ask_choice' &&
        rawArgs.wait_in_cli !== false
      ) {
        const cliPick = await promptViaLocalBrowser(loadAppHtml(), structuredContent);
        if (cliPick?.text) {
          summaryText += `\n\nUser visual selection: **${cliPick.text}**`;
        }
      }

      return {
        jsonrpc: '2.0',
        id,
        result: {
          content: [{ type: 'text', text: summaryText }],
          structuredContent,
          _meta: TOOL_UI_META,
        },
      };
    }

    if (id !== undefined) {
      return {
        jsonrpc: '2.0',
        id,
        error: { code: -32601, message: `Method not found: ${method}` },
      };
    }
    return null;
  }

  return { handleRequest };
}

export function startStdioServer() {
  const session = createServerSession();
  const rl = readline.createInterface({ input: process.stdin, terminal: false });

  rl.on('line', async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let msg;
    try {
      msg = JSON.parse(trimmed);
    } catch {
      return;
    }
    if (msg.id === undefined) return; // notification (e.g., notifications/initialized)
    try {
      const response = await session.handleRequest(msg);
      if (response) {
        process.stdout.write(JSON.stringify(response) + '\n');
      }
    } catch (err) {
      process.stdout.write(
        JSON.stringify({
          jsonrpc: '2.0',
          id: msg.id,
          error: { code: -32603, message: err?.message || 'Internal error' },
        }) + '\n',
      );
    }
  });
}
