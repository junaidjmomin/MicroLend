const assert = require('node:assert/strict');
const { before, after, test } = require('node:test');
const { spawn } = require('node:child_process');
const { mkdtempSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const path = require('node:path');
const net = require('node:net');

let child;
let base;
let directory;

before(async () => {
  directory = mkdtempSync(path.join(tmpdir(), 'microlend-test-'));
  const listener = net.createServer();
  await new Promise((resolve) => listener.listen(0, '127.0.0.1', resolve));
  const port = listener.address().port;
  await new Promise((resolve) => listener.close(resolve));
  base = `http://127.0.0.1:${port}`;
  // Allowlist inherited variables; never load the developer's credentials.
  const env = {};
  for (const key of ['SystemRoot', 'PATH', 'TEMP', 'TMP']) {
    if (process.env[key]) env[key] = process.env[key];
  }
  Object.assign(env, {
    HOST: '127.0.0.1', PORT: String(port), ENABLE_CHAIN_WRITES: 'false',
    MICROLEND_DB_PATH: path.join(directory, 'test.db'),
    MICROLEND_UPLOAD_DIR: path.join(directory, 'uploads'),
  });
  child = spawn(process.execPath, [
    '--require', path.resolve(__dirname, 'offline-guard.cjs'),
    path.resolve(__dirname, '../server.js'),
  ], {
    cwd: directory, env, stdio: 'ignore',
  });
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      if ((await fetch(`${base}/api/health`)).ok) return;
    } catch { /* Wait for database initialization and listen. */ }
    if (child.exitCode !== null) throw new Error(`API exited: ${child.exitCode}`);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error('API did not become ready');
});

after(async () => {
  if (child && child.exitCode === null) {
    const exited = new Promise((resolve) => child.once('exit', resolve));
    child.kill();
    await exited;
  }
  if (directory) {
    const resolved = path.resolve(directory);
    if (path.dirname(resolved) !== path.resolve(tmpdir()) || !path.basename(resolved).startsWith('microlend-test-')) {
      throw new Error('Refusing to remove an unexpected temporary directory');
    }
    rmSync(resolved, { recursive: true, force: true });
  }
});

test('health and API documentation are available locally', async () => {
  assert.equal((await (await fetch(`${base}/api/health`)).json()).status, 'ok');
  assert.equal((await fetch(`${base}/docs`)).status, 200);
});

test('new database has no invented marketplace activity', async () => {
  const response = await fetch(`${base}/api/loans/marketplace`);
  assert.deepEqual(await response.json(), { loans: [] });
});

test('missing borrowers return 404; disabled registration cannot contact a chain', async () => {
  assert.equal((await fetch(`${base}/api/borrower/unknown`)).status, 404);
  const response = await fetch(`${base}/api/borrower/unknown/register-onchain`, { method: 'POST' });
  assert.equal(response.status, 503);
  assert.deepEqual(await response.json(), { error: 'Chain writes are disabled' });
});

test('CSV upload uses offline fallback and persists the analysis', async () => {
  const wallet = '0x0000000000000000000000000000000000000001';
  const form = new FormData();
  form.append('walletAddress', wallet);
  form.append('requestedLoanAmountINR', '10000');
  form.append('statement', new Blob([
    'date,description,debit,credit,balance\n01/01/2026,Synthetic income,0,20000,20000\n02/01/2026,Synthetic expense,500,0,19500\n',
  ], { type: 'text/csv' }), 'synthetic-test.csv');
  const response = await fetch(`${base}/api/statement/upload`, { method: 'POST', body: form });
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.metrics.total_transactions, 2);
  assert.equal(result.analysis.risk_band, 'low');
  assert.match(result.analysis.explanation, /^Fallback analysis:/);
  const analysis = await fetch(`${base}/api/statement/analysis/${wallet}`);
  assert.equal((await analysis.json()).groq_response.max_loan_cap_inr, 50000);
});
