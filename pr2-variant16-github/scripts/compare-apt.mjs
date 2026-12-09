import { execFileSync } from 'node:child_process';
import { compareEdges, dotEdges, graphEdges } from '../src/compare.mjs';
import { dfs, makeRepository } from '../src/graph.mjs';
import { getOptions } from '../src/options.mjs';

try {
  const options = getOptions();
  if (options) {
    if (options.test || options.reverse || options.package.startsWith('-')) {
      throw new Error('сравнение выполняется для прямого графа Ubuntu');
    }
    const root = `${options.package}=${options.version}`;
    const native = execFileSync('apt-cache', ['dotty', root],
      { encoding: 'utf8' });
    const repository = await makeRepository(options);
    const graph = dfs(repository.root, repository.neighbors);
    const stats = compareEdges(graphEdges(graph), dotEdges(native));
    console.log(JSON.stringify(stats, null, 2));
  }
} catch (error) {
  console.error(`Сравнение: ${error.message}`);
  process.exitCode = 1;
}
