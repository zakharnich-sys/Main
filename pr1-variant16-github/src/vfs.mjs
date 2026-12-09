import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** Copy regular files and directories into an independent memory tree. */
export function loadVfs(path) {
  if (!lstatSync(path).isDirectory()) {
    throw new Error(`источник VFS должен быть каталогом: ${path}`);
  }
  return loadDirectory(path, '', null);
}

function loadDirectory(path, name, parent) {
  const node = { name, parent, children: new Map() };
  for (const entry of readdirSync(path, { withFileTypes: true })) {
    const childPath = join(path, entry.name);
    if (entry.isDirectory()) {
      node.children.set(entry.name, loadDirectory(childPath, entry.name, node));
    } else if (entry.isFile()) {
      const data = readFileSync(childPath);
      node.children.set(entry.name, { name: entry.name, parent: node, data });
    }
  }
  return node;
}

/** Resolve one virtual path component by component. */
export function resolveNode(start, path) {
  const parts = path.split('/');
  let node = path.startsWith('/') ? rootOf(start) : start;
  if (path.endsWith('/')) parts.push('.');
  for (const part of parts.filter(Boolean)) {
    const children = requireDirectory(node).children;
    if (part === '.') continue;
    if (part === '..') {
      node = node.parent ?? node;
      continue;
    }
    const child = children.get(part);
    if (!child) throw new Error(`путь не найден: ${path}`);
    node = child;
  }
  return node;
}

function rootOf(node) {
  while (node.parent) node = node.parent;
  return node;
}

export function requireDirectory(node) {
  if (!node.children) throw new Error(`не каталог: ${virtualPath(node)}`);
  return node;
}

export function virtualPath(node) {
  const parts = [];
  while (node.parent) {
    parts.unshift(node.name);
    node = node.parent;
  }
  return '/' + parts.join('/');
}

export function listChildren(node) {
  return [...requireDirectory(node).children.values()].sort(compareNames);
}

function compareNames(left, right) {
  if (left.name === right.name) return 0;
  return left.name < right.name ? -1 : 1;
}

/** Yield a depth-first traversal in sorted sibling order. */
export function* walk(node) {
  const pending = [node];
  while (pending.length) {
    const current = pending.pop();
    yield current;
    if (current.children) pending.push(...listChildren(current).reverse());
  }
}

const EMPTY = 0;

/** Move a file or directory in memory without replacing another entry. */
export function move(cwd, source, destination) {
  const node = resolveNode(cwd, source);
  if (!node.parent) throw new Error('нельзя переместить корень VFS');
  const { parent, name } = moveTarget(cwd, node, destination);
  const existing = parent.children.get(name);
  if (existing === node) return;
  if (existing) throw new Error(`цель уже существует: ${destination}`);
  if (contains(node, parent)) {
    throw new Error('нельзя переместить каталог внутрь самого себя');
  }
  node.parent.children.delete(node.name);
  node.name = name;
  node.parent = parent;
  parent.children.set(name, node);
}

function moveTarget(cwd, node, destination) {
  const separator = destination.lastIndexOf('/');
  const path = separator < 0 ? '.' : destination.slice(0, separator + 1);
  const name = destination.slice(separator + 1);
  const parent = requireDirectory(resolveNode(cwd, path));
  if (!name || name === '.' || name === '..') {
    const directory = requireDirectory(resolveNode(cwd, destination));
    return { parent: directory, name: node.name };
  }
  const existing = parent.children.get(name);
  if (existing === node) return { parent, name };
  if (existing?.children) return { parent: existing, name: node.name };
  return { parent, name };
}

function contains(ancestor, node) {
  for (let current = node; current; current = current.parent) {
    if (current === ancestor) return true;
  }
  return false;
}

/** Remove an empty directory from the memory tree. */
export function removeDirectory(cwd, path) {
  const node = requireDirectory(resolveNode(cwd, path));
  if (!node.parent) throw new Error('нельзя удалить корень VFS');
  if (contains(node, cwd)) {
    throw new Error('нельзя удалить текущий каталог или его родителя');
  }
  if (node.children.size !== EMPTY) throw new Error('каталог не пуст');
  node.parent.children.delete(node.name);
}
