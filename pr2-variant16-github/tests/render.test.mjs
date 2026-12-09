import assert from 'node:assert/strict';
import test from 'node:test';
import { makeDiagram } from '../src/render.mjs';

test('D2 сохраняет одиночные вершины, кавычки и замыкание цикла', () => {
  const graph = new Map([['A "quoted"', ['B']], ['B', ['A "quoted"']],
    ['C', []]]);
  assert.equal(makeDiagram(graph),
    'direction: right\nn0: "A \\"quoted\\""\nn1: "B"\nn2: "C"\n'
    + 'n0 -> n1\nn1 -> n0\n');
});
