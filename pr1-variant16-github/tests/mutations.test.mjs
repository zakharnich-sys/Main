import assert from 'node:assert/strict';
import {
  mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { Shell } from '../src/shell.mjs';
import { loadVfs, resolveNode, virtualPath } from '../src/vfs.mjs';

function session(context) {
  const path = mkdtempSync(join(tmpdir(), 'variant16-'));
  context.after(() => rmSync(path, { recursive: true, force: true }));
  const bytes = Buffer.from([0, 7, 255]);
  writeFileSync(join(path, 'source'), bytes);
  writeFileSync(join(path, 'occupied'), 'occupied');
  mkdirSync(join(path, 'folder', 'empty'), { recursive: true });
  const root = loadVfs(path);
  const output = [];
  const shell = new Shell('test', root, (line) => output.push(line));
  const run = (line) => {
    output.length = 0;
    shell.execute(line);
    return output[0];
  };
  return { path, bytes, root, shell, run };
}

test('mv и rmdir меняют только VFS и сохраняют байты файла', (context) => {
  const { path, bytes, root, run, shell } = session(context);
  const names = readdirSync(path);
  assert.equal(run('mv source renamed'), undefined);
  assert.equal(run('mv renamed folder/'), undefined);
  assert.equal(run('mv /folder/renamed /folder/renamed'), undefined);
  assert.equal(run('rmdir folder/empty'), undefined);
  assert.equal(run('cd folder'), undefined);
  assert.equal(run('mv /folder /new-folder'), undefined);
  assert.equal(virtualPath(shell.cwd), '/new-folder');
  assert.deepEqual(resolveNode(root, '/new-folder/renamed').data, bytes);
  assert.throws(() => resolveNode(root, '/new-folder/empty'), /не найден/u);

  assert.deepEqual(readdirSync(path), names);
  assert.deepEqual(readFileSync(join(path, 'source')), bytes);
  assert.deepEqual(readdirSync(join(path, 'folder')), ['empty']);
  assert.ok(resolveNode(loadVfs(path), '/folder/empty'));
});

test('ошибки изменения оставляют дерево целым', (context) => {
  const { root, run } = session(context);
  const errors = [
    ['mv folder folder/empty', /внутрь самого себя/u],
    ['mv source occupied', /цель уже существует/u],
    ['mv / /other', /корень/u],
    ['mv missing /other', /путь не найден/u],
    ['mv source /missing/other', /путь не найден/u],
    ['mv source occupied/', /не каталог/u],
    ['mv source', /использование/u],
    ['rmdir folder', /каталог не пуст/u],
    ['rmdir source', /не каталог/u],
    ['rmdir missing', /путь не найден/u],
    ['rmdir /', /корень/u],
    ['rmdir', /использование/u],
  ];
  for (const [command, error] of errors) assert.match(run(command), error);
  run('cd /folder/empty');
  assert.match(run('rmdir .'), /текущий каталог/u);
  assert.match(run('rmdir ..'), /текущий каталог/u);
  assert.equal(resolveNode(root, '/folder/empty').children.size, 0);
  assert.equal(resolveNode(root, '/source').data.length, 3);
});
