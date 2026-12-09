import { dfs, makeRepository, reverseGraph } from './graph.mjs';
import { render } from './render.mjs';
import { getOptions } from './options.mjs';

async function main() {
  const options = getOptions();
  if (!options) return;
  const repository = await makeRepository(options);
  if (options.reverse) {
    const { root } = repository;
    for (const parent of reverseGraph(repository).keys()) {
      if (parent !== root) console.log(parent);
    }
  } else {
    const graph = dfs(repository.root, repository.neighbors);
    const files = render(graph, options.output);
    for (const file of files) console.log(file);
  }
}

try {
  await main();
} catch (error) {
  console.error(`Ошибка: ${error.message}`);
  process.exitCode = 1;
}
