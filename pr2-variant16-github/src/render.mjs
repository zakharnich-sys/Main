import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { extname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../scripts/render.ps1', import.meta.url));

export function makeDiagram(graph) {
  const keys = [...graph.keys()];
  const ids = new Map(keys.map((name, i) => [name, `n${i}`]));
  const lines = ['direction: right'];
  for (const name of keys) {
    lines.push(`${ids.get(name)}: ${JSON.stringify(name)}`);
  }
  for (const [source, targets] of graph) {
    for (const target of targets) {
      lines.push(`${ids.get(source)} -> ${ids.get(target)}`);
    }
  }
  return lines.join('\n') + '\n';
}

/** Prefer the D2 executable, with a bundled Windows PNG renderer. */
export function render(graph, output) {
  const png = resolve(output);
  const d2 = png.slice(0, -extname(png).length) + '.d2';
  writeFileSync(d2, makeDiagram(graph), 'utf8');
  const native = spawnSync('d2', [d2, png], { encoding: 'utf8' });
  if (native.error?.code === 'ENOENT' && process.platform === 'win32') {
    renderWindows(graph, png);
  } else {
    checkRender(native, 'd2');
  }
  return [d2, png];
}

function checkRender(result, name) {
  if (result.error) {
    throw new Error(`${name}: ${result.error.message}`);
  }
  if (result.status !== 0) {
    throw new Error(`${name}: ${result.stderr?.trim() || result.status}`);
  }
}

function renderWindows(graph, output) {
  const result = spawnSync('pwsh', [
    '-NoProfile', '-NonInteractive', '-File', script, output,
  ], { input: JSON.stringify([...graph]), encoding: 'utf8' });
  checkRender(result, 'Windows PNG');
}
