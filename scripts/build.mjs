import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const root = new URL('../', import.meta.url);
const dest = new URL('../dist/', import.meta.url);
const workerTemplate = new URL('./service-worker.js', import.meta.url);
const siteEntries = ['index.html', 'manifest.webmanifest', 'styles.css', 'app', 'audio', 'fonts', 'icons', '.nojekyll'];

await rm(dest, { force: true, recursive: true });
await mkdir(dest, { recursive: true });
for (const entry of siteEntries) {
  await cp(new URL(entry, root), new URL(entry, dest), { recursive: true });
}

const files = (await readdir(dest, { recursive: true, withFileTypes: true }))
  .filter((entry) => entry.isFile() && entry.name !== '.nojekyll')
  .map((entry) => join(entry.parentPath, entry.name).slice(dest.pathname.length))
  .sort();

const hash = createHash('sha256');
for (const file of files) {
  hash.update(file);
  hash.update(await readFile(new URL(file, dest)));
}
const template = await readFile(workerTemplate, 'utf8');
hash.update(template);
const revision = hash.digest('hex').slice(0, 16);
const precache = files.map((file) => './' + file);
const worker = template
  .replace('__REVISION__', revision).replace('__FILES__', JSON.stringify(precache));

await writeFile(new URL('sw.js', root), worker);
await writeFile(new URL('sw.js', dest), worker);
console.log(`Built ${files.length} offline assets for release ${revision}.`);
