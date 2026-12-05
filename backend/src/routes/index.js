import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const dir = path.dirname(fileURLToPath(import.meta.url));
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.js') && f !== 'index.js').sort();

export const routers = [];
for (const f of files) {
  const mod = await import(pathToFileURL(path.join(dir, f)).href);
  if (typeof mod.path !== 'string' || !mod.default) {
    throw new Error(`routes/${f}: \`export const path\` ба \`export default router\` шаардлагатай`);
  }
  routers.push({ file: f, path: mod.path, router: mod.default });
}
