import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { getOptions } from '../src/options.mjs';

export const fixture = fileURLToPath(
  new URL('../examples/graph.json', import.meta.url),
);

test('CLI проверяет каждый пользовательский параметр', () => {
  const args = ['--package', 'pkg', '--repo', 'https://apt.example/Packages.gz',
    '--version', '2:1.0-1', '--output', 'graph.png'];
  assert.equal(getOptions(args).version, '2:1.0-1');
  for (const [index, bad] of [[1, 'PKG'], [3, 'file:///Packages'],
    [5, 'x y'], [7, 'graph.jpg']]) {
    const invalid = [...args];
    invalid[index] = bad;
    assert.throws(() => getOptions(invalid), new RegExp(args[index - 1], 'u'));
  }
  assert.throws(() => getOptions([...args, '--test', 'false']), /argument/u);
  const local = [...args, '--test'];
  local[1] = 'A';
  local[3] = fixture;
  assert.equal(getOptions(local).test, true);
  local[3] = fixture + '.missing';
  assert.throws(() => getOptions(local), /--repo/u);
});
