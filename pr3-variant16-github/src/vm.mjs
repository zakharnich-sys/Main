import { decode, INSTRUCTION_BYTES } from './isa.mjs';

const REGISTER_COUNT = 64;
const SET = 20;
const LOAD = 27;
const STORE = 28;
const NOT = 29;
const MAX_ADDRESS = 0xffffffff;
const DUMP_LIMIT = 100_000;

function addressOf(address) {
  if (!Number.isInteger(address) || address < 0 || address > MAX_ADDRESS) {
    throw new Error(`адрес вне диапазона: ${address}`);
  }
  return address;
}

/** One sparse, word-addressed memory holds both instructions and data. */
export function execute(program) {
  if (program.length % INSTRUCTION_BYTES) {
    throw new Error('усечённая команда в бинарном файле');
  }
  const memory = new Map(program.entries());
  const registers = new Uint32Array(REGISTER_COUNT);
  for (let pc = 0; pc < program.length; pc += INSTRUCTION_BYTES) {
    const bytes = Array.from({ length: INSTRUCTION_BYTES },
      (_, i) => memory.get(pc + i) ?? 0);
    run(decode(bytes), memory, registers);
  }
  return memory;
}

function read(memory, address) {
  return memory.get(addressOf(address)) ?? 0;
}

function run({ A, B, C, D }, memory, registers) {
  switch (A) {
    case SET:
      registers[B] = C;
      break;
    case LOAD:
      registers[C] = read(memory, registers[B] + D);
      break;
    case STORE:
      memory.set(addressOf(registers[C]), registers[B]);
      break;
    case NOT: {
      const operand = read(memory, registers[B] + C);
      memory.set(addressOf(D), ~operand >>> 0);
      break;
    }
    default:
      throw new Error(`не реализована операция ${A}`);
  }
}

/** Serialize an inclusive address range with a CSV header. */
export function dumpCsv(memory, range) {
  const match = /^(\d+):(\d+)$/u.exec(range ?? '');
  if (!match) throw new Error('диапазон: --range НАЧАЛО:КОНЕЦ');
  const start = addressOf(Number(match[1]));
  const end = addressOf(Number(match[2]));
  if (end < start || end - start >= DUMP_LIMIT) {
    throw new Error('недопустимый диапазон дампа');
  }
  const rows = ['address,value'];
  for (let address = start; address <= end; address++) {
    rows.push(`${address},${read(memory, address)}`);
  }
  return rows.join('\n') + '\n';
}
