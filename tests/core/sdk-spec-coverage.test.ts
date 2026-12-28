import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

function read(path: string): string {
  return readFileSync(fileURLToPath(new URL(path, import.meta.url)), 'utf8');
}

/** Operations under `paths:` in the OpenAPI file, read from its two-space layout. */
function specOperations(): string[] {
  const operations: string[] = [];
  let inPaths = false;
  let path: string | undefined;

  for (const line of read('../../openapi/soundlink-public-api-v1.yaml').split('\n')) {
    if (/^paths:\s*$/.test(line)) {
      inPaths = true;
      continue;
    }
    if (!inPaths) continue;
    if (/^\S/.test(line)) break;

    const pathMatch = /^ {2}(\/v1\/\S+):\s*$/.exec(line);
    if (pathMatch?.[1]) {
      path = pathMatch[1];
      continue;
    }
    const methodMatch = /^ {4}(get|post|put|patch|delete):\s*$/.exec(line);
    if (methodMatch?.[1] && path) {
      operations.push(`${methodMatch[1].toUpperCase()} ${path}`);
    }
  }
  return operations;
}

/** Operations the SDK documents with a "Maps to `METHOD /v1/...`" comment. */
function sdkOperations(): Set<string> {
  const source =
    read('../../src/client/soundlink.ts') + read('../../src/resources/index.ts');
  const keys = new Set<string>();
  for (const match of source.matchAll(
    /Maps to `(GET|POST|PUT|PATCH|DELETE) (\/v1\/[^`\s]+)`/g,
  )) {
    keys.add(`${match[1] ?? ''} ${match[2] ?? ''}`);
  }
  return keys;
}

describe('SDK coverage of the Public API spec', () => {
  const operations = specOperations();
  const documented = sdkOperations();

  it('reads the operations from the spec', () => {
    expect(operations.length).toBeGreaterThan(40);
  });

  it('wraps every operation in the spec', () => {
    expect(operations.filter((key) => !documented.has(key))).toEqual([]);
  });

  it('documents no operation that is not in the spec', () => {
    const known = new Set(operations);
    expect([...documented].filter((key) => !known.has(key))).toEqual([]);
  });
});
