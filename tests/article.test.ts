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
