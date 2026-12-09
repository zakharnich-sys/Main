import { readFileSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { dumpCsv, execute } from './vm.mjs';
import { encode, INSTRUCTION_BYTES, parseProgram } from './isa.mjs';

function assemble({ input, output, test }) {
  if (!input || !output) throw new Error('нужны --input и --output');
  const program = parseProgram(readFileSync(input, 'utf8'));
  const bytes = encode(program);
  writeFileSync(output, bytes);
  console.log(`Размер: ${bytes.length} байт`);
  if (test) printBytes(bytes);
}

function printBytes(bytes) {
  for (let offset = 0; offset < bytes.length; offset += INSTRUCTION_BYTES) {
    const chunk = bytes.subarray(offset, offset + INSTRUCTION_BYTES);
    const hex = Array.from(chunk,
      (n) => '0x' + n.toString(16).padStart(2, '0'));
    console.log(hex.join(', '));
  }
}

function run({ input, output, range }) {
  if (!input || !output || !range) {
    throw new Error('нужны --input, --output и --range');
  }
  const memory = execute(readFileSync(input));
  writeFileSync(output, dumpCsv(memory, range));
}

function main() {
  const [command, ...args] = process.argv.slice(2);
  if (!['assemble', 'run'].includes(command)) {
    throw new Error('режимы: assemble, run');
  }
  const { values } = parseArgs({ args, options: {
    input: { type: 'string' },
    output: { type: 'string' },
    ...(command === 'assemble'
      ? { test: { type: 'boolean' } }
      : { range: { type: 'string' } }),
  } });
  if (command === 'assemble') assemble(values);
  else run(values);
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
