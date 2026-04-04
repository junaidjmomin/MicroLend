const express = require('express');
const { runQuery, getOne, getAll } = require('../db/init');

const router = express.Router();

// GET /api/loans/marketplace
router.get('/marketplace', (req, res) => {
  try {
    const loans = getAll("SELECT * FROM loan_requests WHERE status = 'active' ORDER BY created_at DESC");
    res.json({ loans });
  } catch (error) {
    console.error('Get marketplace error:', error);
    res.status(500).json({ error: error.message });
  }
});

// GET /api/loans/:loanId
router.get('/:loanId', (req, res) => {
  try {
    const loan = getOne('SELECT * FROM loan_requests WHERE id = ? OR request_id_onchain = ?', [
      parseInt(req.params.loanId) || 0,
      parseInt(req.params.loanId) || 0,
    ]);

    if (!loan) {
      return res.status(404).json({ error: 'Loan not found' });
    }

    res.json(loan);
  } catch (error) {
    console.error('Get loan error:', error);
    res.status(500).json({ error: error.message });
  }
});

// POST /api/loans/request
router.post('/request', (req, res) => {
  try {
    const {
      requestIdOnchain,
      borrowerWallet,
      amountWei,
      amountINR,
      tenureMonths,
      interestRateBps,
      purpose,
      stakeAmountWei,
    } = req.body;

    if (!borrowerWallet) {
      return res.status(400).json({ error: 'borrowerWallet is required' });
    }

    runQuery(`
      INSERT INTO loan_requests (request_id_onchain, borrower_wallet, amount_wei, amount_inr,
        tenure_months, interest_rate_bps, purpose, stake_amount_wei)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `, [
      requestIdOnchain || null,
      borrowerWallet,
      amountWei || null,
      amountINR || null,
      tenureMonths || null,
      interestRateBps || null,
      purpose || null,
      stakeAmountWei || null,
    ]);

    res.json({ success: true });
  } catch (error) {
    console.error('Create loan request error:', error);
    res.status(500).json({ error: error.message });
  }
});

// PUT /api/loans/:loanId/status
router.put('/:loanId/status', (req, res) => {
  try {
    const { status, lenderWallet, loanIdOnchain } = req.body;

    if (!status) {
      return res.status(400).json({ error: 'status is required' });
    }

    const loan = getOne('SELECT * FROM loan_requests WHERE id = ? OR request_id_onchain = ?', [
      parseInt(req.params.loanId) || 0,
      parseInt(req.params.loanId) || 0,
    ]);

    if (!loan) {
      return res.status(404).json({ error: 'Loan not found' });
    }

    runQuery('UPDATE loan_requests SET status = ? WHERE id = ?', [status, loan.id]);

    if (status === 'funded' && lenderWallet) {
      runQuery(`
        INSERT INTO active_loans (loan_id_onchain, borrower_wallet, lender_wallet, principal_wei,
          interest_rate_bps, tenure_months)
        VALUES (?, ?, ?, ?, ?, ?)
      `, [
        loanIdOnchain || loan.request_id_onchain,
        loan.borrower_wallet,
        lenderWallet,
        loan.amount_wei,
        loan.interest_rate_bps,
        loan.tenure_months,
      ]);
    }

    res.json({ success: true, loanId: loan.id, status });
  } catch (error) {
    console.error('Update loan status error:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
