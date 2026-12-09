import { statSync } from 'node:fs';
import { basename, dirname, extname } from 'node:path';
import { parseArgs } from 'node:util';

const flags = {
  package: { type: 'string' },
  repo: { type: 'string' },
  version: { type: 'string' },
  output: { type: 'string' },
  test: { type: 'boolean', default: false },
  reverse: { type: 'boolean', default: false },
  help: { type: 'boolean' },
};

export function getOptions(args = process.argv.slice(2)) {
  const { values } = parseArgs({ options: flags, args });
  if (values.help) {
    console.log('node src/cli.mjs --package NAME --version VERSION');
    console.log('  --repo URL_OR_FILE --output graph.png [--test] [--reverse]');
    return;
  }
  validateOptions(values);
  return values;
}

function validateOptions(values) {
  const { package: name, repo, version, output, test } = values;
  const pattern = test ? /^[A-Z]+$/u : /^[a-z0-9][a-z0-9+.-]+$/u;
  if (!name || !pattern.test(name)) throw new Error('некорректный --package');
  if (!version || !/^[0-9][0-9a-zA-Z.+:~\-]*$/u.test(version)) {
    throw new Error('некорректный --version');
  }
  if (!repo) throw new Error('нужен --repo');
  if (test) {
    if (!statSync(repo, { throwIfNoEntry: false })?.isFile()) {
      throw new Error('--repo: нужен существующий файл тестового графа');
    }
  } else {
    let url;
    try {
      url = new URL(repo);
    } catch {
      throw new Error('--repo: нужен URL индекса Packages или Packages.gz');
    }
    if (!['http:', 'https:'].includes(url.protocol)) {
      throw new Error('--repo: допустимы только HTTP и HTTPS');
    }
  }
  validateOutput(output);
}

function validateOutput(output) {
  if (!output || extname(output).toLowerCase() !== '.png') {
    throw new Error('--output: нужен путь к PNG');
  }
  if (basename(output, extname(output)).trim() === '') {
    throw new Error('--output: имя файла пустое');
  }
  if (!statSync(dirname(output), { throwIfNoEntry: false })?.isDirectory()) {
    throw new Error('--output: выходной каталог не существует');
  }
  if (statSync(output, { throwIfNoEntry: false })?.isDirectory()) {
    throw new Error('--output: целью должен быть файл');
  }
}
