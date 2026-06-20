const test = require('node:test');
const assert = require('node:assert');
const { decideRemediation } = require('../src/services/remediation');

test('flags pacing when below threshold', () => {
  const out = decideRemediation(
    { knowledge: 8, pacing: 3, filler_words: 9 },
    { pacing: 6, knowledge: 5 }
  );
  assert.ok(out.includes('Pacing Practice'));
  assert.ok(!out.includes('Structure Practice'));
});

test('flags nothing when all above threshold', () => {
  const out = decideRemediation(
    { knowledge: 9, pacing: 9, filler_words: 9 },
    { pacing: 6, knowledge: 5 }
  );
  assert.strictEqual(out.length, 0);
});

test('flags knowledge when below threshold', () => {
  const out = decideRemediation(
    { knowledge: 2, pacing: 8, filler_words: 8 },
    { pacing: 6, knowledge: 5 }
  );
  assert.ok(out.includes('Structure Practice'));
  assert.ok(!out.includes('Pacing Practice'));
});

test('flags filler words when below default threshold', () => {
  const out = decideRemediation(
    { knowledge: 9, pacing: 9, filler_words: 2 },
    {}
  );
  assert.ok(out.includes('Filler Word Practice'));
});

test('uses nullish coalescing defaults when thresholds are omitted', () => {
  // pacing 5 < default 6, knowledge 4 < default 5, filler_words 4 < default 5
  const out = decideRemediation({ knowledge: 4, pacing: 5, filler_words: 4 });
  assert.ok(out.includes('Pacing Practice'));
  assert.ok(out.includes('Structure Practice'));
  assert.ok(out.includes('Filler Word Practice'));
});
