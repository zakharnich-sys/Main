import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { dumpCsv, execute } from '../src/vm.mjs';
import { encode, parseProgram } from '../src/isa.mjs';

const example = new URL('../examples/spec.json', import.meta.url);

test('поля инструкций совпадают со спецификацией', () => {
  assert.deepEqual(parseProgram(readFileSync(example, 'utf8')), [
    { A: 20, B: 45, C: 224 },
    { A: 27, B: 53, C: 4, D: 467 },
    { A: 28, B: 17, C: 57 },
    { A: 29, B: 46, C: 384, D: 266 },
  ]);
});

test('ассемблер проверяет мнемонику, арность и ширину полей', () => {
  assert.throws(() => parseProgram('[["halt"]]'), /мнемоника/u);
  assert.throws(() => parseProgram('[["set",1]]'), /число аргументов/u);
  assert.throws(() => parseProgram('[["set",64,0]]'), /поле B/u);
});

test('семибайтовые коды совпадают со всеми примерами PDF', () => {
  const program = parseProgram(readFileSync(example, 'utf8'));
  assert.equal(encode(program).toString('hex'), [
    'b4050700000000',
    'bb26a603000000',
    '3cca0100000000',
    'dd058c42000000',
  ].join(''));
});

function program(name) {
  const url = new URL(`../examples/${name}.json`, import.meta.url);
  return encode(parseProgram(readFileSync(url, 'utf8')));
}

test('копирование сохраняет элементы в обеих областях', () => {
  const memory = execute(program('copy'));
  assert.equal(dumpCsv(memory, '520:522'),
    'address,value\n520,7\n521,0\n522,512\n');
  assert.equal(dumpCsv(memory, '550:552'),
    'address,value\n550,7\n551,0\n552,512\n');
});

test('выборка читает общую память и выявляет неверные команды', () => {
  const shared = JSON.stringify([
    ['set', 1, 16], ['set', 2, 21], ['store', 1, 2], ['set', 0, 0],
  ]);
  assert.throws(() => execute(encode(parseProgram(shared))), /код операции/u);
  assert.throws(() => execute(Buffer.alloc(6)), /усечённая/u);
  assert.throws(() => dumpCsv(new Map(), '12:4'), /диапазон/u);
});

test('NOT читает адрес из регистра со смещением и пишет по D', () => {
  const memory = execute(program('not'));
  assert.equal(memory.get(520), 223);
  assert.equal(memory.get(521), 4294967072);
});

test('три восьмиэлементных вектора меняются на месте', () => {
  const vectors = [
    [
      0,
      1,
      2,
      3,
      7,
      8,
      15,
      16
    ],
    [
      223,
      255,
      256,
      512,
      1023,
      32768,
      65535,
      67108863
    ],
    [
      42,
      5,
      170,
      85,
      2147,
      90210,
      31337,
      1234567
    ]
  ];
  for (const [index, vector] of vectors.entries()) {
    const memory = execute(program(`vector-${index + 1}`));
    const actual = vector.map((_, offset) => memory.get(512 + offset));
    assert.deepEqual(actual, vector.map((n) => 0xffffffff - n));
  }
});
