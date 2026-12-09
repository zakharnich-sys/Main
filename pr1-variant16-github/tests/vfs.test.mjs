import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { loadVfs } from '../src/vfs.mjs';

const examples = fileURLToPath(new URL('../examples/', import.meta.url));

test('VFS загружает файлы с содержимым и сохраняет вложенность', () => {
  const minimal = loadVfs(examples + 'minimal');
  assert.equal(minimal.children.size, 1);
  const contents = minimal.children.get('sample.txt').data.toString();
  assert.equal(contents.trim(), 'VFS');
  assert.equal(loadVfs(examples + 'flat').children.size, 3);

  const deep = loadVfs(examples + 'deep');
  const projects = deep.children.get('projects');
  const docs = projects.children.get('docs');
  assert.equal(docs.children.get('note.txt').parent, docs);
  assert.equal(docs.children.get('empty').children.size, 1);
});

test('VFS требует существующий каталог', () => {
  assert.throws(() => loadVfs(examples + 'missing'), { code: 'ENOENT' });
  assert.throws(() => loadVfs(examples + 'minimal/sample.txt'), /каталогом/u);
});


