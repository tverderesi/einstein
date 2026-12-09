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
