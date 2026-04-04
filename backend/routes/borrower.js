const express = require('express');
const { runQuery, getOne } = require('../db/init');

const router = express.Router();

// GET /api/borrower/:walletAddress
router.get('/:walletAddress', (req, res) => {
  try {
    const borrower = getOne('SELECT * FROM borrowers WHERE wallet_address = ?', [req.params.walletAddress]);

    if (!borrower) {
      return res.status(404).json({ error: 'Borrower not found' });
    }

    res.json({
      ...borrower,
      eligibility_summary: borrower.eligibility_summary
        ? JSON.parse(borrower.eligibility_summary)
        : null,
    });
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

    const existing = getOne('SELECT id FROM borrowers WHERE wallet_address = ?', [walletAddress]);
    if (existing) {
      runQuery(`
        UPDATE borrowers SET
          identity_hash = COALESCE(?, identity_hash),
          updated_at = CURRENT_TIMESTAMP
        WHERE wallet_address = ?
      `, [identityHash || null, walletAddress]);
    } else {
      runQuery(`
        INSERT INTO borrowers (wallet_address, identity_hash)
        VALUES (?, ?)
      `, [walletAddress, identityHash || null]);
    }

    const borrower = getOne('SELECT * FROM borrowers WHERE wallet_address = ?', [walletAddress]);
    res.json({ success: true, borrower });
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

    const existing = getOne('SELECT * FROM borrowers WHERE wallet_address = ?', [walletAddress]);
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

    const updated = getOne('SELECT * FROM borrowers WHERE wallet_address = ?', [walletAddress]);
    res.json({ success: true, borrower: updated });
  } catch (error) {
    console.error('Update borrower error:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
