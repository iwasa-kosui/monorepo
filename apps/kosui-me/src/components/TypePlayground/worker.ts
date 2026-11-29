import typescript from 'typescript';

import type { TypeRequest, TypeResponse } from './protocol';
import { createTypeService } from './typeService';
import { virtualModules } from './virtualModules';

// import.meta.glob のオプションは、ビルド時に読み取られる。変数にまとめると無視されるので、その場に書く。
// lib.es5.d.ts と、それが参照する 2 つだけを同梱する。
const libSources = import.meta.glob<string>([
  '../../../node_modules/typescript/lib/lib.es5.d.ts',
  '../../../node_modules/typescript/lib/lib.decorators.d.ts',
  '../../../node_modules/typescript/lib/lib.decorators.legacy.d.ts',
], { query: '?raw', import: 'default', eager: true });
// vitest の expectTypeOf は expect-type のものなので、その型定義をそのまま使う。
const expectTypeSources = import.meta.glob<string>([
  '../../../node_modules/expect-type/dist/index.d.ts',
  '../../../node_modules/expect-type/dist/branding.d.ts',
  '../../../node_modules/expect-type/dist/messages.d.ts',
  '../../../node_modules/expect-type/dist/overloads.d.ts',
  '../../../node_modules/expect-type/dist/utils.d.ts',
], { query: '?raw', import: 'default', eager: true });

const byName = (sources: Record<string, string>): [string, string][] =>
  Object.entries(sources).map(([path, source]) => [path.slice(path.lastIndexOf('/') + 1), source]);

// 型定義が欠けると、expectTypeOf が何も検査しない型になり、テストが常に成功してしまう。
const sources = [...byName(libSources), ...byName(expectTypeSources)];
if (sources.length !== 8 || sources.some(([, source]) => typeof source !== 'string' || source === '')) {
  throw new Error('型定義のファイルを読み込めませんでした');
}

const service = createTypeService(
  typescript,
  new Map([
    ...byName(libSources).map(([name, source]): [string, string] => [`/${name}`, source]),
    ...virtualModules(Object.fromEntries(byName(expectTypeSources))),
  ]),
);

type Scope = {
  postMessage: (message: TypeResponse) => void;
  onmessage: ((event: MessageEvent<TypeRequest>) => void) | null;
};

const scope = self as unknown as Scope;

const handle = (request: TypeRequest): TypeResponse => {
  const { id } = request;
  service.setFiles(request.files);
  switch (request.type) {
    case 'value':
      return {
        id,
        type: 'value',
        result: service.typeValue(request.file, request.typeName),
        problems: service.problems(request.file),
        version: typescript.version,
      };
    case 'check':
      return {
        id,
        type: 'check',
        run: service.runTypeTests(request.testFile),
        problems: Object.fromEntries(Object.keys(request.files).map((file) => [file, service.problems(file)])),
        value: service.typeValue(request.valueOf.file, request.valueOf.typeName),
        version: typescript.version,
      };
    case 'quick-info':
      return { id, type: 'quick-info', info: service.quickInfo(request.file, request.position) };
  }
};

scope.onmessage = (event) => {
  try {
    scope.postMessage(handle(event.data));
  } catch (error) {
    scope.postMessage({
      id: event.data.id,
      type: 'error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
};
