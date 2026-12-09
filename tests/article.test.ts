import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {run, plain} from '../src/index.ts';

const paper = readFileSync('docs/ARTICLE.md', 'utf8');
const samples = [...paper.matchAll(/^```einstein\n([\s\S]*?)^```$/gm)].map(match => match[1].trim());

test('paper starts with executable dot, matrix-vector, and matrix product examples', () => {
  const expected = [[32], [[140, 320]], [[[58, 64], [139, 154]]]];
  assert.ok(samples[0].includes('let dot = A[k] * B[k];'));
  assert.ok(samples[1].includes('let y[i] = M[i, k] * x[k];'));
  assert.ok(samples[2].includes('let C[i, j] = A[i, k] * B[k, j];'));
  for (const optimize of [false, true]) {
    assert.deepEqual(samples.slice(0, 3).map(source => plain(run(source, {optimize}).output)), expected);
  }
});

test('paper keeps the delta example runnable and the distributed article in sync', () => {
  const delta = readFileSync('examples/delta.ein', 'utf8').replace(/^#.*\n/gm, '').trim();
  assert.ok(samples.includes(delta));
  for (const optimize of [false, true]) {
    assert.deepEqual(plain(run(delta, {optimize}).output), [[10, 20, 30, 40]]);
  }
  assert.equal(readFileSync('dist/docs/ARTICLE.md', 'utf8'), paper);
});

test('paper makes a diagonal choice without summing away output positions', () => {
  const source = samples.find(sample => sample.includes('let picked[i, j] = delta(i, j)'));
  assert.ok(source);
  for (const optimize of [false, true]) {
    assert.deepEqual(plain(run(source, {optimize}).output), [[[10, 2], [3, 40]]]);
  }
});

test('paper shows that select does not evaluate the unchosen branch', () => {
  const source = samples.find(sample => sample.includes('let perItem = select('));
  assert.ok(source);
  for (const optimize of [false, true]) {
    assert.deepEqual(run(source, {optimize}).output, [0n]);
    assert.throws(() => run(source.replace('count == 0n', 'count != 0n'), {optimize}), {
      name: 'RangeError',
      message: /division by zero/i,
    });
  }
});

test('paper factorial follows the displayed first two transitions and exact result', () => {
  const source = samples.find(sample => sample.includes('let result = iterate({n: 20n, value: 1n}'));
  assert.ok(source);
  const traced = source.replace('emit result.value;', [
    'let first = step({n: 20n, value: 1n});',
    'let second = step(first);',
    'emit first.n;',
    'emit first.value;',
    'emit second.n;',
    'emit second.value;',
    'emit result.n;',
    'emit result.value;',
  ].join('\n'));
  for (const optimize of [false, true]) {
    assert.deepEqual(run(traced, {optimize}).output, [19n, 20n, 18n, 380n, 0n, 2432902008176640000n]);
  }
});

test('paper scalar selection chooses a whole matrix rather than blending entries', () => {
  const source = samples.find(sample => sample.includes('let chosen = select(true, A, B);'));
  assert.ok(source);
  for (const optimize of [false, true]) {
    assert.deepEqual(plain(run(source, {optimize}).output), [[[10, 20], [30, 40]]]);
    assert.deepEqual(plain(run(source.replace('select(true', 'select(false'), {optimize}).output), [[[1, 2], [3, 4]]]);
  }
});

test('paper assembles both bars at the shared node and leaves rigid translation unstiffened', () => {
  const source = samples.find(sample => sample.includes('let K[i, j] = P[e, a, i] * Q[e, a, j];'));
  assert.ok(source);
  for (const optimize of [false, true]) {
    const matrix = [[1, -1, 0], [-1, 2, -1], [0, -1, 1]];
    assert.deepEqual(plain(run(source, {optimize}).output), [matrix]);
    const translation = source.replace('emit K;', 'let one = [1, 1, 1];\nlet f[i] = K[i, j] * one[j];\nemit f;');
    assert.deepEqual(plain(run(translation, {optimize}).output), [[0, 0, 0]]);
  }
});

const example = (name: string) => readFileSync(`examples/${name}.ein`, 'utf8');

const workedSection = paper.split(/^## 5\. /m)[1].split(/^## 6\. /m)[0];
const workedBlocks = [...workedSection.matchAll(
  /\]\(\.\.\/examples\/([\w-]+)\.ein\)[\s\S]*?^\x60\x60\x60einstein\n([\s\S]*?)^\x60\x60\x60$/gm,
)];
const worked = new Map(workedBlocks.map(match => [match[1], match[2].trim()]));
const workedSource = (name: string) => {
  const source = worked.get(name);
  assert.ok(source, `Missing inline Einstein code for ${name}`);
  return source;
};

test('each of the thirteen worked examples includes playable Einstein code next to its explanation', () => {
  assert.deepEqual([...worked.keys()], [
    'hello', 'fizzbuzz', 'factorial', 'fibonacci', 'primes', 'sorting', 'palindrome',
    'binary-search', 'matmul', 'gradient-descent', 'fem', 'rule110', 'life',
  ]);
  assert.equal([...workedSection.matchAll(/^\x60\x60\x60einstein$/gm)].length, worked.size);
  for (const [name, source] of worked) {
    for (const optimize of [false, true]) {
      const result = run(source, {optimize}).output;
      assert.ok(result.length > 0, name);
      assert.deepEqual(plain(result), plain(run(example(name), {optimize}).output), name);
    }
  }
});

test('worked examples pin text, exact recurrence results, and search', () => {
  const names = ['hello', 'factorial', 'fibonacci', 'binary-search'];
  const expected = ['Hello, World! The boundary conditions have been satisfied.',
    2432902008176640000n, 354224848179261915075n, 4];
  for (const optimize of [false, true]) {
    assert.deepEqual(names.map(name => run(workedSource(name), {optimize}).output[0]), expected);
    const fib = workedSource('fibonacci').replace('emit result.a;',
      'let s1 = step({n: 100n, a: 0n, b: 1n});\nlet s2 = step(s1);\nlet s3 = step(s2);\nemit s1.a; emit s1.b; emit s2.a; emit s2.b; emit s3.a; emit s3.b;');
    assert.deepEqual(run(fib, {optimize}).output, [1n, 1n, 1n, 2n, 2n, 3n]);
  }
});

test('worked examples match the FizzBuzz rows, prime slots, and palindrome comparisons', () => {
  for (const optimize of [false, true]) {
    const [fizz] = plain(run(workedSource('fizzbuzz'), {optimize}).output) as [string[]];
    assert.equal(fizz.length, 30);
    assert.deepEqual([0, 2, 4, 14, 29].map(i => fizz[i]), ['1', 'Fizz', 'Buzz', 'FizzBuzz', 'FizzBuzz']);
    const [primes] = plain(run(workedSource('primes'), {optimize}).output) as [string[]];
    assert.deepEqual(primes, Array.from({length: 30}, (_, i) =>
      [2,3,5,7,11,13,17,19,23,29].includes(i+1) ? String(i+1) : ''));
    const palindrome = workedSource('palindrome');
    assert.deepEqual(run(palindrome, {optimize}).output, [true]);
    const trace = palindrome.replace('emit mismatch == 0;', [
      'let reversed[i: 7] = word[6 - i];',
      'let differs[i: 7] = mask(word[i] != word[6 - i]);',
      'emit word;',
      'emit reversed;',
      'emit differs;',
    ].join('\n'));
    const w = [114,97,99,101,99,97,114];
    assert.deepEqual(plain(run(trace, {optimize}).output), [w, w, [0,0,0,0,0,0,0]]);
  }
});

test('worked example sorting shows exactly the scatter matrix used by the ranks', () => {
  const source = workedSource('sorting').replace('emit sorted;', [
    'let S[k: 5, i] = delta(rank[i], k);',
    'emit rank;',
    'emit S;',
    'emit sorted;',
  ].join('\n'));
  for (const optimize of [false, true]) {
    assert.deepEqual(plain(run(source, {optimize}).output), [
      [3,1,4,0,2],
      [[0,0,0,1,0],[0,1,0,0,0],[0,0,0,0,1],[1,0,0,0,0],[0,0,1,0,0]],
      [1,2,3,4,4],
    ]);
  }
});

test('worked numerical and automata traces match actual example execution', () => {
  for (const optimize of [false, true]) {
    assert.deepEqual(plain(run(workedSource('matmul'), {optimize}).output), [[[58,64],[139,154]]]);
    const [descent] = plain(run(workedSource('gradient-descent'), {optimize}).output);
    assert.deepEqual(descent, {x: 3.0000004717990665, n: 74});
    const [history] = plain(run(workedSource('rule110'), {optimize}).output) as [number[][]];
    assert.equal(history.length, 9);
    assert.ok(history.every(row => row.length === 16));
    assert.deepEqual(history.slice(0,3).map(row => row.slice(5,9)), [[0,0,1,0],[0,1,1,0],[1,1,1,0]]);
    assert.equal(history[8][15], 1);
    const source = workedSource('life');
    const moved = source.replace('emit render(initial);', [
      'let e = {reset: false};',
      'let s1 = update(initial, e);',
      'let s2 = update(s1, e);',
      'let s3 = update(s2, e);',
      'let s4 = update(s3, e);',
      'emit render(initial);',
      'emit render(s1);',
      'emit render(s4);',
    ].join('\n'));
    type Board = {cells: number[][]; generation: number};
    const [start, next, final] = plain(run(moved, {optimize}).output) as Board[];
    assert.deepEqual([start.generation,next.generation,final.generation], [0,1,4]);
    const crop = (board: Board) => board.cells.slice(1,5).map(row=>row.slice(1,4));
    assert.deepEqual(crop(start), [[0,1,0],[0,0,1],[1,1,1],[0,0,0]]);
    assert.deepEqual(crop(next), [[0,0,0],[1,0,1],[0,1,1],[0,1,0]]);
    const shift = start.cells.map((row,i) => row.map((_,j) => start.cells[(i+15)%16][(j+15)%16]));
    assert.deepEqual(final.cells, shift);
  }
});
