/** Normalize versioned DFS edges for comparison with apt-cache dotty. */
export function graphEdges(graph) {
  const edges = new Set();
  for (const [source, targets] of graph) {
    for (const target of targets) {
      edges.add(`${packageName(source)} -> ${packageName(target)}`);
    }
  }
  return edges;
}

function packageName(label) {
  return label.match(/^\??([a-z0-9+.-]+)/u)?.[1] ?? label;
}

/** Collect quoted directed edges from native APT DOT output. */
export function dotEdges(source) {
  if (!/^\s*digraph\b/u.test(source)) throw new Error('нужен DOT-граф APT');
  const edge = /"([^"\r\n]+)"\s*->\s*"([^"\r\n]+)"/gu;
  return new Set([...source.matchAll(edge)].map(([, from, to]) =>
    `${packageName(from)} -> ${packageName(to)}`));
}

export function compareEdges(graph, native) {
  return {
    matching: [...graph].filter((edge) => native.has(edge)).sort(),
    onlyDfs: [...graph].filter((edge) => !native.has(edge)).sort(),
    onlyApt: [...native].filter((edge) => !graph.has(edge)).sort(),
  };
}
