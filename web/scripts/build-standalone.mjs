/**
 * Builds the whole storefront + admin as ONE self-contained HTML file that runs
 * on in-browser demo data (VITE_API_MODE=local, hash routing). Useful for design
 * reviews and sharing a clickable prototype without a server.
 *
 *   node scripts/build-standalone.mjs [outFile]
 *
 * Requires esbuild and tailwindcss to be resolvable (both are devDependencies).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const here = path.dirname(fileURLToPath(import.meta.url));
const webRoot = path.resolve(here, '..');
const repoRoot = path.resolve(webRoot, '..');
const out = path.resolve(process.argv[2] ?? path.join(webRoot, 'dist-standalone/index.html'));
const nodePaths = (process.env.NODE_PATH ?? '').split(path.delimiter).filter(Boolean);
const require = createRequire(path.join(webRoot, 'package.json'));

function resolvePkg(name) {
  for (const base of [webRoot, ...nodePaths]) {
    try {
      return require.resolve(name, { paths: [base] });
    } catch {
      /* try next */
    }
  }
  throw new Error(`Cannot resolve ${name}. Run npm install first.`);
}

const esbuild = await import(resolvePkg('esbuild'));
const twEntry = resolvePkg('tailwindcss');
const twDir = twEntry.slice(0, twEntry.lastIndexOf(`${path.sep}tailwindcss${path.sep}`) + `${path.sep}tailwindcss`.length);
const { compile } = await import(path.join(twDir, 'dist/lib.mjs'));

// 1. Bundle JS
const result = await esbuild.build({
  entryPoints: [path.join(webRoot, 'src/main.tsx')],
  bundle: true,
  write: false,
  format: 'iife',
  minify: true,
  target: ['es2020'],
  jsx: 'automatic',
  legalComments: 'none',
  nodePaths,
  alias: { '@shared': path.join(repoRoot, 'shared') },
  define: {
    'import.meta.env.VITE_API_MODE': '"local"',
    'import.meta.env.VITE_ROUTER': '"hash"',
    'import.meta.env.VITE_API_URL': 'undefined',
    'process.env.NODE_ENV': '"production"',
  },
  plugins: [
    {
      name: 'skip-css',
      setup(b) {
        b.onResolve({ filter: /\.css$/ }, (a) => ({ path: a.path, namespace: 'skip-css' }));
        b.onLoad({ filter: /.*/, namespace: 'skip-css' }, () => ({ contents: '', loader: 'js' }));
      },
    },
  ],
  logLevel: 'warning',
});
const js = result.outputFiles[0].text;

// 2. Compile Tailwind from class candidates found in the sources
function walk(dir, acc = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, acc);
    else if (/\.(tsx?|jsx?)$/.test(e.name)) acc.push(p);
  }
  return acc;
}
const candidates = new Set();
for (const file of [...walk(path.join(webRoot, 'src')), ...walk(path.join(repoRoot, 'shared'))]) {
  for (const tok of fs.readFileSync(file, 'utf8').split(/[\s"'`]+/)) if (tok && tok.length < 120) candidates.add(tok.replace(/^[{(]+|[,;})]+$/g, ''));
}
const cssSource = fs.readFileSync(path.join(webRoot, 'src/index.css'), 'utf8');
const compiler = await compile(cssSource, {
  base: path.join(webRoot, 'src'),
  loadStylesheet: async (id) => {
    const p = id === 'tailwindcss' ? path.join(twDir, 'index.css') : path.join(twDir, id.replace(/^tailwindcss\//, ''));
    return { content: fs.readFileSync(p, 'utf8'), base: twDir, path: p };
  },
});
const css = compiler.build([...candidates]);

// 3. Inline into one HTML document
const html = `<!DOCTYPE html>
<html lang="en-IN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Kosha Living Store</title>
<meta name="description" content="Kosha Living: handmade home goods from Indian artisan studios.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&family=Jost:wght@300;400;500;600&display=swap" rel="stylesheet">
<style>${css}</style>
</head>
<body>
<div id="root"></div>
<noscript>Kosha Living needs JavaScript to run.</noscript>
<script>${js.replace(/<\/script/gi, '<\\/script')}</script>
</body>
</html>
`;
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log(`Wrote ${out} (${(html.length / 1024).toFixed(0)} KB; js ${(js.length / 1024).toFixed(0)} KB, css ${(css.length / 1024).toFixed(0)} KB)`);
