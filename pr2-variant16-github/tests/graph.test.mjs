import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { parseIndex } from '../src/apt.mjs';
import {
  aptRepository, dfs, reverseGraph, testRepository,
} from '../src/graph.mjs';
import { compareVersions } from '../src/version.mjs';

const source = readFileSync(
  new URL('../examples/graph.json', import.meta.url), 'utf8',
);

test('DFS: цикл, ромб, изолированная вершина и версионный выбор', () => {
  const a = testRepository(source, '1', 'A');
  assert.deepEqual([...dfs(a.root, a.neighbors)], [
    ['A', ['B', 'C']], ['B', ['D']], ['D', ['A']], ['C', ['D', 'E']],
    ['E', []],
  ]);
  const g = testRepository(source, '1', 'G');
  assert.deepEqual([...dfs(g.root, g.neighbors)], [['G', []]]);
  const next = testRepository(source, '2', 'A');
  assert.deepEqual([...dfs(next.root, next.neighbors)],
    [['A', ['G']], ['G', []]]);
  assert.throws(() => testRepository(source, '1', 'Z'), /отсутствует/u);
  assert.throws(() => testRepository('{"1":{"A":["B"]}}', '1', 'A'),
    /неверная вершина/u);
});

test('порядок версий и зависимость от подходящей версии', () => {
  assert.equal(compareVersions('1.0~rc1', '1.0'), -1);
  assert.equal(compareVersions('2:0', '1:999'), 1);
  assert.equal(compareVersions('1.0-0', '1.0'), 0);
  assert.equal(compareVersions('1.10', '1.9'), 1);
  const data = readFileSync(new URL('../examples/Packages', import.meta.url),
    'utf8');
  const graph = aptRepository(parseIndex(data), '1.0-1', 'demo-root');
  const direct = ['lib-alpha@1.2', 'lib-beta@2.0', 'lib-gamma@2.0',
    '?virtual-api'];
  assert.deepEqual(graph.neighbors(graph.root), direct);
  assert.deepEqual(dfs(graph.root, graph.neighbors).get('lib-alpha@1.2'),
    ['demo-root@1.0-1']);
});

test('обратный DFS достигает узлов за пределами прямого графа', () => {
  const d = testRepository(source, '1', 'D');
  assert.deepEqual([...reverseGraph(d).keys()], ['D', 'B', 'A', 'C', 'F']);
  const isolated = testRepository(source, '1', 'G');
  assert.deepEqual([...reverseGraph(isolated).keys()], ['G']);
  const e = testRepository(source, '1', 'E');
  assert.deepEqual([...reverseGraph(e).keys()], ['E', 'C', 'A', 'D', 'B', 'F']);
});
