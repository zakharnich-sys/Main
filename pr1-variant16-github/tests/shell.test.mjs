import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadVfs, virtualPath } from '../src/vfs.mjs';
import { Shell } from '../src/shell.mjs';

const deep = new URL('../examples/deep/', import.meta.url);

function session(root = loadVfs(fileURLToPath(deep))) {
  const output = [];
  const shell = new Shell('deep', root, (line) => output.push(line));
  const run = (line) => {
    output.length = 0;
    shell.execute(line);
    return [...output];
  };
  return { shell, run };
}

test('ls и cd обрабатывают пути и сохраняют каталог при ошибке', () => {
  const { shell, run } = session();
  assert.deepEqual(run('ls'), ['projects', 'todo.txt']);
  assert.deepEqual(run('ls /todo.txt'), ['todo.txt']);
  assert.deepEqual(run('cd /projects/./docs'), []);
  assert.equal(virtualPath(shell.cwd), '/projects/docs');
  assert.match(run('cd /todo.txt')[0], /не каталог/u);
  assert.match(run('ls /todo.txt/..')[0], /не каталог/u);
  assert.match(run('cd /absent')[0], /путь не найден/u);
  assert.match(run('ls a b')[0], /использование/u);
  assert.equal(virtualPath(shell.cwd), '/projects/docs');
  run('cd ../../..');
  assert.equal(virtualPath(shell.cwd), '/');
  run('cd projects');
  run('cd');
  assert.equal(virtualPath(shell.cwd), '/');
});

test('find обходит поддерево и фильтрует имена', () => {
  const { run } = session();
  assert.deepEqual(run('find -name *.txt'), [
    '/projects/docs/note.txt', '/projects/media/diagram.txt', '/todo.txt',
  ]);
  assert.deepEqual(run('find /projects -name note.txt'), [
    '/projects/docs/note.txt',
  ]);
  assert.deepEqual(run('find /todo.txt'), ['/todo.txt']);
  assert.deepEqual(run('find -name *.none'), []);
  assert.match(run('find /absent')[0], /путь не найден/u);
  assert.match(run('find / -type f')[0], /использование/u);
});

test('uptime измеряет время сеанса и проверяет аргументы', () => {
  const output = [];
  let timestamp = 200;
  const shell = new Shell('vfs', {}, (line) => output.push(line),
    () => timestamp);
  timestamp += 3250;
  shell.execute('uptime');
  shell.execute('uptime extra');
  assert.equal(output[0], 'uptime: 3 s');
  assert.match(output[1], /использование/u);
});
