import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const template = fs.readFileSync(path.join(root, 'src/ui/template.html'), 'utf8');

const bundle = await esbuild.build({
  entryPoints: [path.join(root, 'src/ui/app.js')],
  bundle: true,
  format: 'esm',
  minify: true,
  write: false,
  target: ['es2022'],
});

const jsCode = bundle.outputFiles[0].text;
// Escape closing </script> inside bundled JS so HTML parser never terminates the script block early
const safeJs = jsCode.replace(/<\/script>/gi, '<\\/script>');
const html = template.replace('/*__INLINE_BUNDLE__*/', () => safeJs);

fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
const outPath = path.join(root, 'dist/app.html');
fs.writeFileSync(outPath, html, 'utf8');
console.log(`Built ${outPath} (${Buffer.byteLength(html)} bytes)`);
