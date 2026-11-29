import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

import { virtualModules } from './virtualModules';

const require = createRequire(import.meta.url);

/** テストで使う、lib と仮想の node_modules。ブラウザでは worker が同じ内容を用意する。 */
export const nodeBaseFiles = (): Map<string, string> => {
  const libDirectory = dirname(require.resolve('typescript'));
  const expectTypeDirectory = dirname(require.resolve('expect-type'));
  const libFiles = readdirSync(libDirectory)
    .filter((name) => /^lib\.(es5|decorators|decorators\.legacy)\.d\.ts$/.test(name))
    .map((name): [string, string] => [`/${name}`, readFileSync(join(libDirectory, name), 'utf8')]);
  const expectTypeFiles = Object.fromEntries(
    readdirSync(expectTypeDirectory)
      .filter((name) => name.endsWith('.d.ts'))
      .map((name) => [name, readFileSync(join(expectTypeDirectory, name), 'utf8')]),
  );
  return new Map([...libFiles, ...virtualModules(expectTypeFiles)]);
};

export const readPostFile = (name: string): string =>
  readFileSync(join(process.cwd(), 'src/content/posts', `2026-11-30-type-level-quine.${name}`), 'utf8');
