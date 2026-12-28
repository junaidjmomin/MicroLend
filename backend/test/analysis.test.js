const assert = require('node:assert/strict');
const { test } = require('node:test');

// No request may reach Groq, even if the developer has credentials in their shell.
delete process.env.GROQ_API_KEY;
const Groq = require('groq-sdk');
require.cache[require.resolve('groq-sdk')].exports = class {
  constructor() { throw new Error('Offline analysis must not construct a Groq client'); }
};
const { analyzeWithGroq } = require('../routes/groq');
require.cache[require.resolve('groq-sdk')].exports = Groq;
const { registerBorrowerOnChain } = require('../services/blockchain');

for (const [inflow, risk, stake, eligible] of [
  [20000, 'low', 10, true],
  [5000, 'moderate', 30, true],
  [1000, 'high', 60, true],
  [0, 'high', 60, false],
]) {
  test(`offline fallback: monthly inflow ${inflow}`, async () => {
    const result = await analyzeWithGroq({ monthly_avg_inflow: inflow }, 10000);
    assert.equal(result.risk_band, risk);
    assert.equal(result.stake_percent, stake);
    assert.equal(result.eligible, eligible);
    assert.equal(result.max_loan_cap_inr, Math.min(50000, inflow * 3));
    assert.match(result.explanation, /^Fallback analysis:/);
  });
}

test('backend chain writes are disabled by default', async () => {
  delete process.env.ENABLE_CHAIN_WRITES;
  await assert.rejects(registerBorrowerOnChain({}), /Chain writes are disabled/);
});
