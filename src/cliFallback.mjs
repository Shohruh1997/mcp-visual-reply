import http from 'node:http';
import { execFile } from 'node:child_process';

function openUrlInOsBrowser(url) {
  if (process.env.VISUAL_REPLY_NO_BROWSER === '1') return;
  if (process.platform === 'win32') {
    execFile('cmd.exe', ['/c', 'start', '', url], { windowsHide: true }, () => {});
  } else if (process.platform === 'darwin') {
    execFile('open', [url], () => {});
  } else {
    execFile('xdg-open', [url], () => {});
  }
}

export function injectCliPayload(baseHtml, structuredPayload) {
  const safeJson = JSON.stringify(structuredPayload).replace(/<\/script>/gi, '<\\/script>');
  const bootGlobals = `<script>window.__VISUAL_REPLY_CLI__=true;window.__VISUAL_REPLY_PAYLOAD__=${safeJson};</script>`;
  return baseHtml.replace('</head>', () => `${bootGlobals}\n</head>`);
}

export function promptViaLocalBrowser(baseHtml, structuredPayload, timeoutMs = 120_000) {
  return new Promise((resolve) => {
    let settled = false;
    const html = injectCliPayload(baseHtml, structuredPayload);

    const finish = (val, server) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try { server.close(); } catch {}
      resolve(val);
    };

    const server = http.createServer((req, res) => {
      if (req.method === 'GET' && (req.url === '/' || req.url?.startsWith('/?'))) {
        res.writeHead(200, {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store',
        });
        res.end(html);
        return;
      }

      if (req.method === 'POST' && req.url === '/api/respond') {
        let body = '';
        req.on('data', (chunk) => {
          if (body.length < 64_000) body += chunk;
        });
        req.on('end', () => {
          let parsed = null;
          try { parsed = JSON.parse(body); } catch {}
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true }));
          finish(parsed, server);
        });
        return;
      }

      res.writeHead(404);
      res.end('Not found');
    });

    const timer = setTimeout(() => finish(null, server), timeoutMs);
    if (typeof timer.unref === 'function') timer.unref();

    server.on('error', () => finish(null, server));
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (!addr || typeof addr === 'string') {
        finish(null, server);
        return;
      }
      openUrlInOsBrowser(`http://127.0.0.1:${addr.port}/`);
    });
  });
}
