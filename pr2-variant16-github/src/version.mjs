/** Compare versions in the epoch/upstream/revision order used by Debian. */
export function compareVersions(left, right) {
  const a = splitVersion(left);
  const b = splitVersion(right);
  if (a.epoch !== b.epoch) return a.epoch < b.epoch ? -1 : 1;
  return comparePart(a.upstream, b.upstream)
    || comparePart(a.revision, b.revision);
}

function splitVersion(value) {
  const colon = value.indexOf(':');
  const epoch = colon < 0 ? 0n : BigInt(value.slice(0, colon));
  const tail = value.slice(colon + 1);
  const hyphen = tail.lastIndexOf('-');
  return {
    epoch,
    upstream: hyphen < 0 ? tail : tail.slice(0, hyphen),
    revision: hyphen < 0 ? '0' : tail.slice(hyphen + 1),
  };
}

function comparePart(a, b) {
  const parts = /^(\D*)(\d*)/u;
  while (a || b) {
    const [chunkA, lettersA, digitsA] = parts.exec(a);
    const [chunkB, lettersB, digitsB] = parts.exec(b);
    const letterOrder = compareLetters(lettersA, lettersB);
    if (letterOrder) return letterOrder;
    const numberA = BigInt(digitsA || '0');
    const numberB = BigInt(digitsB || '0');
    if (numberA !== numberB) return numberA < numberB ? -1 : 1;
    a = a.slice(chunkA.length);
    b = b.slice(chunkB.length);
  }
  return 0;
}

function compareLetters(a, b) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const difference = code(a[i]) - code(b[i]);
    if (difference) return Math.sign(difference);
  }
  return 0;
}

function code(char) {
  if (char === '~') return -1;
  if (!char) return 0;
  const ascii = char.charCodeAt(0);
  return /[a-z]/iu.test(char) ? ascii : ascii + 256;
}
