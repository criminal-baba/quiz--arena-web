import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const dist = 'dist';
const manifest = JSON.parse(readFileSync(join(dist, '.vite', 'manifest.json'), 'utf8'));
const zipped = (file) => gzipSync(readFileSync(join(dist, file))).length;
const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;

function collect(key, scripts, styles) {
  const chunk = manifest[key];
  if (!chunk || scripts.has(chunk.file)) {
    return;
  }
  scripts.add(chunk.file);
  for (const style of chunk.css ?? []) {
    styles.add(style);
  }
  for (const imported of chunk.imports ?? []) {
    collect(imported, scripts, styles);
  }
}

const pages = {
  'Lobby, first screen': 'src/pages/lobby/Lobby.tsx',
  'Log in, first screen': 'src/pages/auth/pages.tsx',
};

const fontFiles = readdirSync(join(dist, 'assets')).filter((file) => file.endsWith('.woff2'));
const fontSize = (pattern) =>
  fontFiles
    .filter((file) => pattern.test(file))
    .reduce((total, file) => total + statSync(join(dist, 'assets', file)).size, 0);

console.log(`Fonts, all ${fontFiles.length} files: ${kb(fontSize(/./))}`);
console.log(`Fonts, English only: ${kb(fontSize(/latin/))}`);

for (const [name, entry] of Object.entries(pages)) {
  const scripts = new Set();
  const styles = new Set();
  collect('index.html', scripts, styles);
  collect(entry, scripts, styles);
  const sum = (files) => [...files].reduce((total, file) => total + zipped(file), 0);
  const script = sum(scripts);
  const style = sum(styles);
  const page = zipped('index.html');
  console.log(`\n${name} (gzip)`);
  console.log(`  JavaScript: ${kb(script)} (limit 170 KB)`);
  console.log(`  CSS: ${kb(style)} (limit 30 KB)`);
  console.log(`  Total, English: ${kb(page + script + style + fontSize(/latin/))} (limit 400 KB)`);
  console.log(`  Total, all fonts: ${kb(page + script + style + fontSize(/./))} (limit 400 KB)`);
}
