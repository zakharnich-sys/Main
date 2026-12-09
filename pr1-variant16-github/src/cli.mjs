import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { parseArgs } from 'node:util';
import { createInterface } from 'node:readline';
import { loadVfs } from './vfs.mjs';
import { Shell } from './shell.mjs';

/** Process terminal input until exit or EOF. */
async function repl(shell) {
  const terminal = Boolean(process.stdin.isTTY && process.stdout.isTTY);
  const input = createInterface({
    input: process.stdin,
    output: process.stdout,
    terminal,
  });
  const prompt = () => {
    input.setPrompt(shell.prompt);
    input.prompt();
  };
  if (terminal) prompt();
  try {
    for await (const line of input) {
      if (!terminal) console.log(shell.prompt + line);
      shell.execute(line);
      if (!shell.running) break;
      if (terminal) prompt();
    }
  } finally {
    input.close();
  }
}

const usage = 'node src/cli.mjs [--vfs DIR] [--script FILE] [--help]';

/** Read UTF-8 commands, displaying each line that will execute. */
function runScript(shell, path) {
  const commands = readFileSync(path, 'utf8').replace(/^\uFEFF/u, '');
  for (const source of commands.split(/\r?\n/u)) {
    const line = source.replace(/(^|\s)\/\/.*$/u, '').trim();
    if (!line) continue;
    console.log(shell.prompt + line);
    shell.execute(line);
    if (!shell.running) break;
  }
}

/** Read configuration before initializing the interactive session. */
async function main() {
  const { values } = parseArgs({
    options: {
      vfs: { type: 'string', default: 'examples/minimal' },
      script: { type: 'string' },
      help: { type: 'boolean' },
    },
  });
  if (values.help) {
    console.log(usage);
    return;
  }
  console.log(`VFS: ${values.vfs}`);
  console.log(`Скрипт: ${values.script ?? '(не задан)'}`);
  const shell = new Shell(basename(values.vfs) || 'vfs', loadVfs(values.vfs));
  if (values.script !== undefined) runScript(shell, values.script);
  if (shell.running) await repl(shell);
}

try {
  await main();
} catch (error) {
  console.error(`Запуск: ${error.message}`);
  process.exitCode = 1;
}
