import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { defineConfig } from 'vite';

/** Writes dist/sw.js: src/sw.js with the list of built files to keep for offline play, and a version made from their contents. */
function offline() {
  return {
    name: 'offline',
    apply: 'build',
    writeBundle({ dir }) {
      const files = readdirSync(dir, { recursive: true, withFileTypes: true })
        .filter((f) => f.isFile() && f.name !== 'sw.js' && !f.name.endsWith('.woff')) // every browser with service workers uses the .woff2 fonts
        .map((f) => join(f.parentPath, f.name).slice(dir.length + 1).split(sep).join('/')).sort();
      const source = readFileSync(new URL('./src/sw.js', import.meta.url), 'utf8');
      const hash = createHash('sha256').update(source);
      for (const f of files) hash.update(f).update(readFileSync(join(dir, f)));
      writeFileSync(join(dir, 'sw.js'), source
        .replace("'__VERSION__'", () => JSON.stringify(hash.digest('hex').slice(0, 12)))
        .replace("['__FILES__']", () => JSON.stringify(files)));
    },
  };
}

export default defineConfig({
  root: 'src',
  publicDir: 'public',
  base: './',
  plugins: [offline()],
  build: { outDir: '../dist', emptyOutDir: true, chunkSizeWarningLimit: 1700 },
  server: { host: true },
});
