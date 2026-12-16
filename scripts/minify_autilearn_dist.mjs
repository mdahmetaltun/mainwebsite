import fs from 'node:fs/promises';
import path from 'node:path';
import { transform } from 'esbuild';

const STATIC_DIR = path.resolve('dist/projeler/autilearn/static');

async function main() {
  const entries = await fs.readdir(STATIC_DIR, { withFileTypes: true });
  let totalBefore = 0;
  let totalAfter = 0;
  let count = 0;

  for (const ent of entries) {
    if (!ent.isFile()) continue;
    const ext = path.extname(ent.name).toLowerCase();
    if (ext !== '.js' && ext !== '.css') continue;

    const full = path.join(STATIC_DIR, ent.name);
    const src = await fs.readFile(full, 'utf8');
    const before = Buffer.byteLength(src, 'utf8');
    totalBefore += before;

    const res = await transform(src, {
      loader: ext === '.css' ? 'css' : 'js',
      minify: true,
      target: ['es2020'],
      legalComments: 'none',
    });

    const out = res.code;
    const after = Buffer.byteLength(out, 'utf8');
    totalAfter += after;
    count++;
    await fs.writeFile(full, out, 'utf8');
  }

  const pct = totalBefore ? ((1 - totalAfter / totalBefore) * 100).toFixed(1) : '0.0';
  console.log(
    `AutiLearn minify: ${count} JS/CSS files · ${(totalBefore / 1024).toFixed(1)} KB -> ${(totalAfter / 1024).toFixed(1)} KB (-${pct}%)`
  );
}

main().catch((err) => {
  console.error('AutiLearn minify failed:', err);
  process.exit(1);
});
