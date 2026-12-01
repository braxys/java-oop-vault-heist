import { promises as fs } from 'node:fs';
import path from 'node:path';

const modelsDir = path.join(process.cwd(), 'engine', 'models');

export async function readModelSources(): Promise<Record<string, string>> {
  const files = (await fs.readdir(modelsDir)).filter((file) => file.endsWith('.java'));
  const entries = await Promise.all(
    files.map(async (file) => {
      const text = await fs.readFile(path.join(modelsDir, file), 'utf8');
      return [path.basename(file, '.java'), text] as const;
    }),
  );
  return Object.fromEntries(entries);
}
