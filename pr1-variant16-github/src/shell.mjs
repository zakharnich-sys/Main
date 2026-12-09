import { performance } from 'node:perf_hooks';
import { posix } from 'node:path';
import {
  listChildren, move, removeDirectory, requireDirectory,
  resolveNode, virtualPath, walk,
} from './vfs.mjs';

const NO_ARGS = 0;
const ONE_ARG = 1;
const TWO_ARGS = 2;
const FIND_FILTER_ARGS = 2;
const FIND_PATH_FILTER_ARGS = 3;
const MILLISECONDS_PER_SECOND = 1000;

const commands = {
  ls: (shell, args) => shell.list(args),
  cd: (shell, args) => shell.changeDirectory(args),
  find: (shell, args) => shell.find(args),
  uptime: (shell, args) => shell.uptime(args),
  mv: (shell, args) => shell.move(args),
  rmdir: (shell, args) => shell.removeDirectory(args),
  exit: (shell, args) => shell.exit(args),
};

/** Run commands in one shell session. */
export class Shell {
  constructor(
    name, root, output = console.log, clock = () => performance.now(),
  ) {
    this.name = name;
    this.cwd = root;
    this.output = output;
    this.clock = clock;
    this.started = clock();
    this.running = true;
  }

  get prompt() {
    return `${this.name}:${virtualPath(this.cwd)} $ `;
  }

  /** Parse and execute one line, reporting command errors in the session. */
  execute(line) {
    const input = line.trim();
    if (!input) return;
    const [command, ...args] = input.split(/\s+/u);
    try {
      if (!Object.hasOwn(commands, command)) {
        throw new Error('команда не найдена');
      }
      commands[command](this, args);
    } catch (error) {
      this.output(`${command}: ${error.message}`);
    }
  }

  list(args) {
    checkArity(args, NO_ARGS, ONE_ARG, 'ls [путь]');
    const node = resolveNode(this.cwd, args[0] ?? '.');
    if (!node.children) {
      this.output(node.name);
      return;
    }
    for (const child of listChildren(node)) this.output(child.name);
  }

  changeDirectory(args) {
    checkArity(args, NO_ARGS, ONE_ARG, 'cd [каталог]');
    this.cwd = requireDirectory(resolveNode(this.cwd, args[0] ?? '/'));
  }

  find(args) {
    const { path, pattern } = findOptions(args);
    const start = resolveNode(this.cwd, path);
    for (const node of walk(start)) {
      if (pattern === undefined || posix.matchesGlob(node.name, pattern)) {
        this.output(virtualPath(node));
      }
    }
  }

  uptime(args) {
    checkArity(args, NO_ARGS, NO_ARGS, 'uptime');
    const elapsed = this.clock() - this.started;
    this.output(`uptime: ${Math.floor(elapsed / MILLISECONDS_PER_SECOND)} s`);
  }

  move(args) {
    checkArity(args, TWO_ARGS, TWO_ARGS, 'mv источник назначение');
    move(this.cwd, ...args);
  }

  removeDirectory(args) {
    checkArity(args, ONE_ARG, ONE_ARG, 'rmdir каталог');
    removeDirectory(this.cwd, args[0]);
  }

  exit(args) {
    checkArity(args, NO_ARGS, NO_ARGS, 'exit');
    this.running = false;
  }
}

function checkArity(args, minimum, maximum, usage) {
  if (args.length < minimum || args.length > maximum) {
    throw new Error(`использование: ${usage}`);
  }
}

function findOptions(args) {
  const [first, second, third] = args;
  if (args.length === FIND_FILTER_ARGS && first === '-name') {
    return { path: '.', pattern: second };
  }
  if (args.length === FIND_PATH_FILTER_ARGS && second === '-name') {
    return { path: first, pattern: third };
  }
  if (args.length <= ONE_ARG && !first?.startsWith('-')) {
    return { path: first ?? '.' };
  }
  throw new Error('использование: find [путь] [-name шаблон]');
}


