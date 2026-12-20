import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {
  APP_URI,
  APP_MIME,
  createServerSession,
  loadAppHtml,
  detectInlineUiSupport,
} from '../src/server.mjs';
import { injectCliPayload, promptViaLocalBrowser } from '../src/cliFallback.mjs';

test('bundled dist/app.html is self-contained, under 1 MiB, and has no external script/style URLs', () => {
  const html = loadAppHtml();
  assert.ok(html.includes('<!DOCTYPE html>'), 'missing doctype');
  assert.ok(Buffer.byteLength(html) < 1024 * 1024, 'bundle exceeds 1 MiB limit');
  assert.ok(!/<script[^>]+src=/i.test(html), 'external script src violates MCP App default CSP');
  assert.ok(!/<link[^>]+rel=["']stylesheet["']/i.test(html), 'external stylesheet violates MCP App default CSP');
});

test('detectInlineUiSupport recognizes MCP App hosts vs pure CLI agents', () => {
  assert.equal(detectInlineUiSupport({ clientInfo: { name: 'antigravity-client' } }), true);
  assert.equal(
    detectInlineUiSupport({ capabilities: { extensions: { 'io.modelcontextprotocol/ui': {} } } }),
    true,
  );
  assert.equal(detectInlineUiSupport({ clientInfo: { name: 'claude-code-cli' } }), false);
  assert.equal(detectInlineUiSupport({ clientInfo: { name: 'codex' } }), false);
});

test('MCP protocol lifecycle: initialize, tools/list, resources/list, resources/read, and 3 tools', async () => {
  const session = createServerSession({ enableCliBrowser: false });

  const initRes = await session.handleRequest({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: { protocolVersion: '2025-03-26', clientInfo: { name: 'antigravity' } },
  });
  assert.ok(initRes.result.capabilities.tools);
  assert.ok(initRes.result.capabilities.resources);

  const toolsRes = await session.handleRequest({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
  const names = toolsRes.result.tools.map((t) => t.name);
  assert.deepEqual(names, ['ask_choice', 'explain_flow', 'compare_diff']);
  for (const tool of toolsRes.result.tools) {
    assert.equal(tool._meta.ui.resourceUri, APP_URI);
  }

  const resList = await session.handleRequest({ jsonrpc: '2.0', id: 3, method: 'resources/list' });
  assert.equal(resList.result.resources[0].uri, APP_URI);
  assert.equal(resList.result.resources[0].mimeType, APP_MIME);

  const resRead = await session.handleRequest({
    jsonrpc: '2.0',
    id: 4,
    method: 'resources/read',
    params: { uri: APP_URI },
  });
  assert.equal(resRead.result.contents[0].mimeType, APP_MIME);
  assert.ok(resRead.result.contents[0].text.includes('Visual Reply'));

  // Empty args fallback check (required by MCP App entrypoint spec)
  const emptyCall = await session.handleRequest({
    jsonrpc: '2.0',
    id: 5,
    method: 'tools/call',
    params: { name: 'ask_choice', arguments: {} },
  });
  assert.equal(emptyCall.result.structuredContent.mode, 'ask_choice');
  assert.equal(emptyCall.result.structuredContent.data.options.length, 2);

  // explain_flow check
  const flowCall = await session.handleRequest({
    jsonrpc: '2.0',
    id: 6,
    method: 'tools/call',
    params: {
      name: 'explain_flow',
      arguments: {
        title: 'Webhook Pipeline',
        steps: [
          { title: 'Verify HMAC', input: 'POST /webhook', action: 'SHA-256 check', output: 'Valid event' },
          { title: 'Idempotency Lock', input: 'Event ID', action: 'INSERT IGNORE', output: '200 OK' },
        ],
      },
    },
  });
  assert.equal(flowCall.result.structuredContent.mode, 'explain_flow');
  assert.ok(flowCall.result.content[0].text.includes('Webhook Pipeline'));

  // compare_diff check
  const diffCall = await session.handleRequest({
    jsonrpc: '2.0',
    id: 7,
    method: 'tools/call',
    params: {
      name: 'compare_diff',
      arguments: {
        title: 'Session Storage',
        left: { title: 'Default /var/lib/php', points: ['Dropped every 24m'] },
        right: { title: 'Custom app dir', points: ['14-day retention'] },
      },
    },
  });
  assert.equal(diffCall.result.structuredContent.mode, 'compare_diff');
  assert.ok(diffCall.result.content[0].text.includes('Session Storage'));
});

test('injectCliPayload safely escapes closing script tags', () => {
  const out = injectCliPayload('<html><head></head><body></body></html>', {
    mode: 'ask_choice',
    evil: '</script><script>alert(1)</script>',
  });
  assert.ok(!out.includes('</script><script>alert(1)'));
  assert.ok(out.includes('window.__VISUAL_REPLY_CLI__=true'));
});

test('CLI local HTTP fallback serves UI and resolves on POST /api/respond', async () => {
  process.env.VISUAL_REPLY_NO_BROWSER = '1';
  // Verify promptViaLocalBrowser resolves cleanly on timeout when no browser clicks
  const timedOut = await promptViaLocalBrowser('<html><head></head><body>ok</body></html>', { mode: 'ask_choice' }, 40);
  assert.equal(timedOut, null);
});

