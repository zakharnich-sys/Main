const opcode = ['A', 0, 5];
export const INSTRUCTION_BYTES = 7;

export const instructions = {
  set: [20, [opcode, ['B', 5, 6], ['C', 11, 26]]],
  load: [27, [opcode, ['B', 5, 6], ['C', 11, 6], ['D', 17, 11]]],
  store: [28, [opcode, ['B', 5, 6], ['C', 11, 6]]],
  not: [29, [opcode, ['B', 5, 6], ['C', 11, 11], ['D', 22, 32]]],
};

/** Translate a JSON program into numbered fields. */
export function parseProgram(text) {
  const program = JSON.parse(text.replace(/^\uFEFF/u, ''));
  if (!Array.isArray(program)) throw new Error('нужен массив инструкций');
  return program.map(parseInstruction);
}

function parseInstruction(row, index) {
  const label = `команда ${index + 1}`;
  if (!Array.isArray(row) || !Object.hasOwn(instructions, row[0])) {
    throw new Error(`${label}: неизвестная мнемоника`);
  }
  const [name, ...args] = row;
  const [code, layout] = instructions[name];
  const values = [code, ...args];
  if (values.length !== layout.length) {
    throw new Error(`${label}: неверное число аргументов`);
  }
  return Object.fromEntries(layout.map(([field, , width], i) => {
    const value = values[i];
    if (!Number.isInteger(value) || value < 0 || value >= 2 ** width) {
      throw new Error(`${label}: поле ${field} вне диапазона`);
    }
    return [field, value];
  }));
}

const BYTE_BITS = 8n;
const BYTE_MASK = 255n;

/** Pack fields as seven little-endian bytes per instruction. */
export function encode(program) {
  const bytes = Buffer.alloc(program.length * INSTRUCTION_BYTES);
  for (const [index, fields] of program.entries()) {
    let packed = 0n;
    for (const [field, shift] of layoutFor(fields.A)) {
      packed |= BigInt(fields[field]) << BigInt(shift);
    }
    const offset = index * INSTRUCTION_BYTES;
    for (let i = 0; i < INSTRUCTION_BYTES; i++) {
      bytes[offset + i] = Number(packed & BYTE_MASK);
      packed >>= BYTE_BITS;
    }
  }
  return bytes;
}

function layoutFor(code) {
  const spec = Object.values(instructions).find(([op]) => code === op);
  if (!spec) throw new Error(`неизвестный код операции ${code}`);
  return spec[1];
}

export function decode(bytes) {
  let packed = 0n;
  for (const byte of [...bytes].reverse()) {
    if (byte < 0 || byte > Number(BYTE_MASK)) {
      throw new Error('ячейка команды не вмещается в байт');
    }
    packed = (packed << BYTE_BITS) | BigInt(byte);
  }
  const code = Number(packed & 31n);
  const fields = {};
  let allowed = 0n;
  for (const [field, shift, width] of layoutFor(code)) {
    const mask = (1n << BigInt(width)) - 1n;
    fields[field] = Number((packed >> BigInt(shift)) & mask);
    allowed |= mask << BigInt(shift);
  }
  if (packed & ~allowed) throw new Error('ненулевые резервные биты');
  return fields;
}
