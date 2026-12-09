import { readFileSync } from 'node:fs';
import { directGroups, exactPackage, fetchIndex } from './apt.mjs';
import { compareVersions } from './version.mjs';

const NAME = /^[A-Z]+$/u;
const relation = /^(?<name>[a-z0-9+.-]+)(?::[a-z0-9-]+)?(?<test>.*)$/u;
const constraint = /^\s*\((<<|<=|=|>=|>>)\s*([^)\s]+)\s*\)$/u;

export async function makeRepository({ repo, test, version, package: name }) {
  if (test) {
    const source = readFileSync(repo, 'utf8').replace(/^\uFEFF/u, '');
    return testRepository(source, version, name);
  }
  return aptRepository(await fetchIndex(repo), version, name);
}

export function testRepository(source, version, name) {
  const data = JSON.parse(source);
  const records = data?.[version];
  if (!records || typeof records !== 'object' || Array.isArray(records)) {
    throw new Error(`версия ${version} отсутствует в тестовом индексе`);
  }
  const graph = new Map(Object.entries(records));
  for (const [node, deps] of graph) {
    if (!NAME.test(node) || !Array.isArray(deps)
      || deps.some((dep) => typeof dep !== 'string' || !graph.has(dep))) {
      throw new Error(`неверная вершина или зависимость: ${node}`);
    }
  }
  if (!graph.has(name)) throw new Error(`пакет ${name} отсутствует`);
  return { root: name, neighbors: (node) => graph.get(node) ?? [],
    nodes: () => graph.keys() };
}

function id(record) {
  return `${record.name}@${record.version}`;
}

export function aptRepository(index, version, name) {
  const root = id(exactPackage(index, name, version));
  const records = new Map();
  for (const candidates of index.values()) {
    for (const record of candidates) records.set(id(record), record);
  }
  return { root, nodes: () => records.keys(),
    neighbors: (node) => aptNeighbors(index, records.get(node)) };
}

function aptNeighbors(index, record) {
  if (!record) return [];
  return directGroups(record).flatMap((group) => group.split('|'))
    .map((item) => chooseDependency(index, item.trim()));
}

function chooseDependency(index, raw) {
  const match = relation.exec(raw);
  if (!match) return `?${raw}`;
  const { name, test } = match.groups;
  const condition = test && constraint.exec(test);
  if (test && !condition) return `?${raw}`;
  const [, operator, requested] = condition || [];
  const acceptable = (index.get(name) ?? []).filter(({ version }) =>
    !operator || satisfies(compareVersions(version, requested), operator));
  const best = acceptable.reduce((current, record) => {
    if (!current || compareVersions(record.version, current.version) > 0) {
      return record;
    }
    return current;
  }, undefined);
  return best ? id(best) : `?${raw}`;
}

function satisfies(order, operator) {
  return {
    '<<': order < 0, '<=': order <= 0, '=': order === 0,
    '>=': order >= 0, '>>': order > 0,
  }[operator];
}

/** Recursively collect each reachable vertex and keep edges closing cycles. */
export function dfs(root, neighbors) {
  const graph = new Map();
  function visit(node) {
    if (graph.has(node)) return;
    const outgoing = [...new Set(neighbors(node))];
    graph.set(node, outgoing);
    for (const child of outgoing) visit(child);
  }
  visit(root);
  return graph;
}

/** Traverse incoming edges using the same recursive DFS as the forward view. */
export function reverseGraph({ root, neighbors, nodes }) {
  const incoming = new Map();
  for (const node of nodes()) {
    for (const target of new Set(neighbors(node))) {
      const parents = incoming.get(target) ?? [];
      parents.push(node);
      incoming.set(target, parents);
    }
  }
  return dfs(root, (node) => incoming.get(node) ?? []);
}
