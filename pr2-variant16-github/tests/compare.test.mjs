import assert from 'node:assert/strict';
import test from 'node:test';
import { compareEdges, dotEdges, graphEdges } from '../src/compare.mjs';

test('сравнение канонизирует версии и находит расхождения рёбер', () => {
  const index = new Map([
    ['hello@1.0', ['libc6@2.39', '?missing (>= 1.1)']],
    ['libc6@2.39', []],
    ['?missing (>= 1.1)', []],
  ]);
  const dot = `digraph packages {
    "hello" -> "libc6";
    "hello" -> "legacy" [color=green];
  }`;
  assert.deepEqual(compareEdges(graphEdges(index), dotEdges(dot)), {
    matching: ['hello -> libc6'],
    onlyDfs: ['hello -> missing'],
    onlyApt: ['hello -> legacy'],
  });
  assert.throws(() => dotEdges('not dot'), /DOT/u);
});
