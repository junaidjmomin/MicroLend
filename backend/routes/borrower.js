const express = require('express');
const { runQuery, getOne } = require('../db/init');
const { registerBorrowerOnChain } = require('../services/blockchain');
const axios = require('axios');

const router = express.Router();

// Normalise a raw DB row (snake_case) → camelCase shape the frontend expects
function normalizeBorrower(row) {
  if (!row) return null;
  const analysis = row.eligibility_summary
    ? JSON.parse(row.eligibility_summary)
    : null;
  return {
    // camelCase aliases the frontend reads
    // If a statement was uploaded the user must have completed ZK identity
    // verification first (the UI enforces this). Use statement_uploaded as a
    // fallback so existing records with stale is_verified=0 resolve correctly.
    isVerified: row.is_verified === 1 || row.statement_uploaded === 1,
    hasStatement: row.statement_uploaded === 1,
    creditTier: row.credit_tier ?? 0,
    completedLoans: row.completed_loans ?? 0,
    defaults: row.defaults ?? 0,
    // max cap — prefer the on-chain wei string, fall back to the INR amount
    // stored by the statement route (pages convert INR→ETH using live price)
    maxLoanCap: row.max_loan_cap_wei ?? '0',
    maxLoanCapINR: row.max_loan_cap_inr ?? 0,
    stakePercent: row.stake_percent ?? 0,
    registeredAt: row.created_at,
    // raw snake_case fields still included for any other consumers
    ...row,
    eligibility_summary: analysis,
    analysis,
  };
}

// GET /api/borrower/:walletAddress
router.get('/:walletAddress', (req, res) => {
  try {
    const borrower = getOne('SELECT * FROM borrowers WHERE LOWER(wallet_address) = LOWER(?)', [req.params.walletAddress]);

    if (!borrower) {
      return res.status(404).json({ error: 'Borrower not found' });
    }

    res.json(normalizeBorrower(borrower));
  } catch (error) {
    console.error('Get borrower error:', error);
    res.status(500).json({ error: error.message });
  }
});

// POST /api/borrower/register
router.post('/register', (req, res) => {
  try {
    const { walletAddress, identityHash } = req.body;

    if (!walletAddress) {
      return res.status(400).json({ error: 'walletAddress is required' });
    }

    const existing = getOne('SELECT id FROM borrowers WHERE LOWER(wallet_address) = LOWER(?)', [walletAddress]);
    if (existing) {
      runQuery(`
        UPDATE borrowers SET
          identity_hash = COALESCE(?, identity_hash),
          is_verified   = 1,
          updated_at    = CURRENT_TIMESTAMP
        WHERE wallet_address = ?
      `, [identityHash || null, walletAddress]);
    } else {
      runQuery(`
        INSERT INTO borrowers (wallet_address, identity_hash, is_verified)
        VALUES (?, ?, 1)
      `, [walletAddress, identityHash || null]);
    }

    const borrower = getOne('SELECT * FROM borrowers WHERE LOWER(wallet_address) = LOWER(?)', [walletAddress]);
    res.json({ success: true, borrower: normalizeBorrower(borrower) });
  } catch (error) {
    console.error('Register borrower error:', error);
    res.status(500).json({ error: error.message });
  }
});

// PUT /api/borrower/:walletAddress/profile
router.put('/:walletAddress/profile', (req, res) => {
  try {
    const { walletAddress } = req.params;
    const { isVerified, identityHash, maxLoanCapWei } = req.body;

    const existing = getOne('SELECT * FROM borrowers WHERE LOWER(wallet_address) = LOWER(?)', [walletAddress]);
    if (!existing) {
      return res.status(404).json({ error: 'Borrower not found' });
    }

    const updates = [];
    const params = [];

    if (isVerified !== undefined) {
      updates.push('is_verified = ?');
      params.push(isVerified ? 1 : 0);
    }
    if (identityHash) {
      updates.push('identity_hash = ?');
      params.push(identityHash);
    }
    if (maxLoanCapWei) {
      updates.push('max_loan_cap_wei = ?');
      params.push(maxLoanCapWei);
    }

    if (updates.length > 0) {
      updates.push('updated_at = CURRENT_TIMESTAMP');
      params.push(walletAddress);
      runQuery(`UPDATE borrowers SET ${updates.join(', ')} WHERE wallet_address = ?`, params);
    }

    const updated = getOne('SELECT * FROM borrowers WHERE LOWER(wallet_address) = LOWER(?)', [walletAddress]);
    res.json({ success: true, borrower: updated });
  } catch (error) {
    console.error('Update borrower error:', error);
    res.status(500).json({ error: error.message });
  }
});

// POST /api/borrower/:walletAddress/register-onchain
// Triggers on-chain registerBorrower + setBorrowerProfile for existing DB users
// who completed off-chain onboarding before the blockchain service existed.
router.post('/:walletAddress/register-onchain', async (req, res) => {
  if (process.env.ENABLE_CHAIN_WRITES !== 'true') {
    return res.status(503).json({ error: 'Chain writes are disabled' });
  }
  try {
    const { walletAddress } = req.params;
    const borrower = getOne('SELECT * FROM borrowers WHERE LOWER(wallet_address) = LOWER(?)', [walletAddress]);

    if (!borrower) {
      return res.status(404).json({ error: 'Borrower not found in DB — complete onboarding first' });
    }
    if (!borrower.max_loan_cap_inr || !borrower.stake_percent) {
      return res.status(400).json({ error: 'No analysis on file — upload bank statement first' });
    }

    // Get live ETH price
    let ethPriceINR = 0;
    try {
      const apiKey = process.env.COINGECKO_API_KEY;
      const headers = apiKey ? { 'x-cg-demo-api-key': apiKey } : {};
      const priceRes = await axios.get(
        'https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=inr',
        { headers, timeout: 5000 }
      );
      ethPriceINR = priceRes.data?.ethereum?.inr ?? 0;
    } catch (_) {}

    const { maxCapWei } = await registerBorrowerOnChain({
      walletAddress,
      identityHash: borrower.identity_hash || '0x0000000000000000000000000000000000000000000000000000000000000000',
      maxLoanCapINR: borrower.max_loan_cap_inr,
      stakePercent: borrower.stake_percent,
      ethPriceINR,
    });

    runQuery(
      `UPDATE borrowers SET max_loan_cap_wei = ?, is_verified = 1, updated_at = CURRENT_TIMESTAMP
       WHERE wallet_address = ?`,
      [maxCapWei, walletAddress]
    );

    res.json({ success: true, maxCapWei, message: 'Borrower registered on-chain' });
  } catch (err) {
    console.error('register-onchain error:', err);
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
