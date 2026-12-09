import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const cli = fileURLToPath(new URL('../src/cli.mjs', import.meta.url));

const fixture = fileURLToPath(new URL('../examples/minimal', import.meta.url));

test('REPL показывает приглашение, ошибку и завершает сеанс', () => {
  const result = spawnSync(process.execPath, [cli, '--vfs', fixture], {
    input: 'unknown\nexit extra\n   \nexit\nignored\n',
    encoding: 'utf8',
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /minimal:\/ \$ unknown/u);
  assert.match(result.stdout, /unknown: команда не найдена/u);
  assert.match(result.stdout, /exit: использование: exit/u);
  assert.doesNotMatch(result.stdout, /ignored/u);
});

const script = fileURLToPath(new URL('../demos/stage-2.vsh', import.meta.url));

test('стартовый скрипт печатает команды и прекращается на exit', () => {
  const result = spawnSync(process.execPath, [
    cli, '--vfs', fixture, '--script', script,
  ], { input: 'ignored-stdin\n', encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /^VFS: /mu);
  assert.match(result.stdout, /^Скрипт: /mu);
  assert.match(result.stdout, /minimal:\/ \$ ls a   b/u);
  assert.match(result.stdout, /ls: использование: ls \[путь\]/u);
  assert.match(result.stdout, /unknown: команда не найдена/u);
  assert.doesNotMatch(result.stdout, /comment|ignored/u);
});

test('недоступный скрипт завершает запуск с кодом 1', () => {
  const result = spawnSync(process.execPath, [
    cli, '--vfs', fixture, '--script', `${script}.missing`,
  ], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Запуск: .*ENOENT/u);
});
