import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import test from 'node:test';
import { gzipSync } from 'node:zlib';
import {
  directGroups, exactPackage, fetchIndex, parseIndex,
} from '../src/apt.mjs';

export const snapshot = readFileSync(
  new URL('../examples/Packages', import.meta.url), 'utf8',
);

test('Ubuntu Packages: точная версия, поля и перенос строки', () => {
  const index = parseIndex(snapshot);
  const record = exactPackage(index, 'demo-root', '1.0-1');
  assert.deepEqual(directGroups(record), [
    'lib-alpha (>= 1.0)', 'lib-beta (= 2.0) | lib-gamma', 'virtual-api',
  ]);
  assert.deepEqual(directGroups(exactPackage(index, 'demo-root', '2.0')),
    ['lib-gamma']);
  assert.throws(() => exactPackage(index, 'demo-root', '3.0'), /отсутствует/u);
  assert.throws(() => parseIndex('<html>oops</html>'), /индекс Packages/u);
});

test('HTTP-запрос, gzip и код ответа', async () => {
  const url = 'https://apt.example/Packages.gz';
  const request = async (target, options) => {
    assert.equal(target, url);
    assert.ok(options.signal instanceof AbortSignal);
    return new Response(gzipSync(snapshot));
  };
  const index = await fetchIndex(url, request);
  assert.equal(index.get('demo-root').length, 2);
  const missing = async () => new Response(null, { status: 404 });
  await assert.rejects(fetchIndex(url, missing), /HTTP 404/u);
});
