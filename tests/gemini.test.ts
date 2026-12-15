import test from 'node:test';
import assert from 'node:assert/strict';
import { parseGeminiResponse, validateGeminiComments } from '../server/gemini.ts';

const item = (index: number, overrides: Record<string, unknown> = {}) => ({
  index, sentiment: 'positive', compound_estimate: 0.8, confidence: 0.95,
  nuance_flag: false, nuance_note: '', topic: 'Tutorial quality', ...overrides,
});

test('accepts and trims a valid Gemini batch', () => {
  assert.deepEqual(validateGeminiComments([' first ', 'second']), ['first', 'second']);
});

test('rejects non-array and empty Gemini batches', () => {
  assert.throws(() => validateGeminiComments(null), /non-empty array/);
  assert.throws(() => validateGeminiComments([' ', '']), /non-empty comment/);
});

test('rejects batches above the documented limit instead of truncating them', () => {
  assert.throws(() => validateGeminiComments(Array.from({ length: 61 }, () => 'comment')), /limited to 60/);
});

test('rejects non-string comments', () => {
  assert.throws(() => validateGeminiComments(['valid', 42]), /text string/);
});

test('rejects oversized comments instead of silently shortening them', () => {
  assert.throws(() => validateGeminiComments(['x'.repeat(1501)]), /1500-character/);
});

test('parses valid classifications and restores original comment order', () => {
  const parsed = parseGeminiResponse(['first', 'second'], JSON.stringify({
    audience_takeaway: 'Mostly positive feedback.',
    items: [item(2, { sentiment: 'negative' }), item(1)],
  }));
  assert.deepEqual(parsed.items.map((entry) => entry.index), [1, 2]);
  assert.equal(parsed.items[1].sentiment, 'negative');
  assert.equal(parsed.audience_takeaway, 'Mostly positive feedback.');
});

test('rejects malformed JSON', () => {
  assert.throws(() => parseGeminiResponse(['one'], '{not-json'), /invalid JSON/);
});

test('rejects missing items', () => {
  assert.throws(() => parseGeminiResponse(['one'], JSON.stringify({ items: null })), /no comment classifications/);
});

test('rejects incomplete classifications', () => {
  assert.throws(() => parseGeminiResponse(['one', 'two'], JSON.stringify({ items: [item(1)] })), /classified 1 of 2/);
});

test('rejects duplicate indexes', () => {
  assert.throws(() => parseGeminiResponse(['one', 'two'], JSON.stringify({ items: [item(1), item(1)] })), /duplicate or invalid/);
});

test('rejects out-of-range indexes', () => {
  assert.throws(() => parseGeminiResponse(['one'], JSON.stringify({ items: [item(2)] })), /duplicate or invalid/);
});

test('rejects unsupported sentiment labels', () => {
  assert.throws(() => parseGeminiResponse(['one'], JSON.stringify({ items: [item(1, { sentiment: 'mixed' })] })), /unsupported sentiment/);
});

test('rejects non-finite scores', () => {
  assert.throws(() => parseGeminiResponse(['one'], JSON.stringify({ items: [item(1, { confidence: 'high' })] })), /invalid score/);
});
