import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

const maximumLines = 150;

async function components(directory: string): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const paths = await Promise.all(
    entries.map(async (entry) => {
      const path = join(directory, entry.name);
      if (entry.isDirectory()) return components(path);
      return entry.isFile() && path.endsWith('.svelte') ? [path] : [];
    }),
  );
  return paths.flat();
}

const paths = (await components('src')).sort();
const violations = await Promise.all(
  paths.map(async (path) => {
    const source = await readFile(path, 'utf8');
    const lines = source === '' ? 0 : source.replace(/(?:\r\n|\n|\r)$/, '').split(/\r\n|\n|\r/).length;
    return lines > maximumLines ? `${path} has ${lines} lines (maximum ${maximumLines}).` : '';
  }),
);
const failures = violations.filter(Boolean);

if (failures.length) {
  console.error(failures.join('\n'));
  process.exitCode = 1;
} else {
  console.log(`Checked ${paths.length} UI components against the ${maximumLines}-line limit.`);
}
