import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const engineDir = path.join(root, 'engine');
const modelsDir = path.join(engineDir, 'models');

const modelSources = readdirSync(modelsDir)
  .filter((file) => file.endsWith('.java'))
  .map((file) => path.join('engine', 'models', file));
const validatorSources = readdirSync(engineDir)
  .filter((file) => file.endsWith('.java'))
  .map((file) => path.join('engine', file));

if (modelSources.length === 0) {
  console.error('tidak ada source model di engine/models/');
  process.exit(1);
}
if (validatorSources.length === 0) {
  console.error('tidak ada source validator di engine/');
  process.exit(1);
}

try {
  // Default package: -d engine menaruh .class di root classpath.
  execFileSync('javac', ['-encoding', 'UTF-8', '-d', engineDir, ...modelSources], {
    cwd: root,
    stdio: 'inherit',
    timeout: 60000,
  });
  execFileSync(
    'javac',
    ['-encoding', 'UTF-8', '-cp', engineDir, '-d', engineDir, ...validatorSources],
    { cwd: root, stdio: 'inherit', timeout: 60000 },
  );
  console.log(`engine compiled: ${modelSources.length} model + ${validatorSources.length} validator`);
} catch {
  console.error('engine compile failed');
  process.exit(1);
}
