// Copy the public presentation sources into the independent Next.js website checkout.
import { cpSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../', import.meta.url));
const website = resolve(
  process.argv[2] || '../SchoolIMSWebsite/apps/SchoolIMS'
);
if (!existsSync(resolve(website, 'src/app/product/page.tsx')))
  throw new Error('Pass the SchoolIMS Next.js app directory.');
for (const folder of ['src/school-pitch', 'public/school-pitch']) {
  cpSync(resolve(root, folder), resolve(website, folder), { recursive: true });
}
