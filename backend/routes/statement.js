const express = require('express');
const multer = require('multer');
const csv = require('csv-parser');
const fs = require('fs');
const path = require('path');
const { runQuery, getOne } = require('../db/init');
const { analyzeWithGroq } = require('./groq');
const { registerBorrowerOnChain } = require('../services/blockchain');
const axios = require('axios');

const router = express.Router();

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadDir = process.env.MICROLEND_UPLOAD_DIR || path.join(__dirname, '..', 'uploads');
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueName = `${Date.now()}-${file.originalname}`;
    cb(null, uniqueName);
  },
});

const upload = multer({
  storage,
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) {
      cb(null, true);
    } else {
      cb(new Error('Only CSV files are allowed'), false);
    }
  },
  limits: { fileSize: 5 * 1024 * 1024 },
});

function parseStatement(filePath) {
  return new Promise((resolve, reject) => {
    const transactions = [];

    fs.createReadStream(filePath)
      .pipe(csv())
      .on('data', (row) => {
        const normalized = {};
        for (const [key, value] of Object.entries(row)) {
          const k = key.trim().toLowerCase();
          normalized[k] = value?.trim() || '';
        }

        const debit = parseFloat(normalized.debit || normalized.withdrawal || '0') || 0;
        const credit = parseFloat(normalized.credit || normalized.deposit || '0') || 0;
        const balance = parseFloat(normalized.balance || normalized.closing_balance || '0') || 0;
        const date = normalized.date || normalized.txn_date || normalized.transaction_date || '';
        const description = normalized.description || normalized.narration || normalized.particulars || '';

        transactions.push({ date, description, debit, credit, balance });
      })
      .on('end', () => {
        if (transactions.length === 0) {
          return reject(new Error('No transactions found in CSV'));
        }
        resolve(computeMetrics(transactions));
      })
      .on('error', reject);
  });
}

function computeMetrics(transactions) {
  const credits = transactions.filter((t) => t.credit > 0);
  const debits = transactions.filter((t) => t.debit > 0);
  const balances = transactions.map((t) => t.balance).filter((b) => b > 0);

  const totalInflow = credits.reduce((sum, t) => sum + t.credit, 0);
  const totalOutflow = debits.reduce((sum, t) => sum + t.debit, 0);

  const dates = transactions
    .map((t) => {
      const parts = t.date.split(/[/-]/);
      if (parts.length === 3) {
        const day = parseInt(parts[0]);
        const month = parseInt(parts[1]) - 1;
        const year = parseInt(parts[2]);
        return new Date(year, month, day);
      }
      return new Date(t.date);
    })
    .filter((d) => !isNaN(d.getTime()));

  let months = 1;
  if (dates.length >= 2) {
    const minDate = new Date(Math.min(...dates));
    const maxDate = new Date(Math.max(...dates));
    months = Math.max(1, Math.ceil((maxDate - minDate) / (30 * 24 * 60 * 60 * 1000)));
  }

  const monthlyAvgInflow = totalInflow / months;
  const monthlyAvgOutflow = totalOutflow / months;

  const creditAmounts = credits.map((t) => t.credit);
  const salaryLike = creditAmounts.filter((amt) => {
    return creditAmounts.filter((a) => Math.abs(a - amt) / amt < 0.1).length >= 2;
  });
  const salaryConsistency = salaryLike.length;

  const monthlyInflows = {};
  credits.forEach((t) => {
    const d = t.date.substring(0, 7);
    monthlyInflows[d] = (monthlyInflows[d] || 0) + t.credit;
  });
  const inflowValues = Object.values(monthlyInflows);
  let inflowVolatility = 0;
  if (inflowValues.length > 1) {
    const mean = inflowValues.reduce((a, b) => a + b, 0) / inflowValues.length;
    const variance = inflowValues.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / inflowValues.length;
    inflowVolatility = mean > 0 ? Math.sqrt(variance) / mean : 0;
  }

  return {
    total_transactions: transactions.length,
    total_inflow: Math.round(totalInflow * 100) / 100,
    total_outflow: Math.round(totalOutflow * 100) / 100,
    monthly_avg_inflow: Math.round(monthlyAvgInflow * 100) / 100,
    monthly_avg_outflow: Math.round(monthlyAvgOutflow * 100) / 100,
    avg_balance: Math.round((balances.reduce((a, b) => a + b, 0) / balances.length) * 100) / 100,
    min_balance: Math.min(...balances),
    max_balance: Math.max(...balances),
    salary_consistency: salaryConsistency,
    expense_to_income_ratio: totalInflow > 0 ? Math.round((totalOutflow / totalInflow) * 100) / 100 : 0,
    inflow_volatility: Math.round(inflowVolatility * 100) / 100,
    months_analyzed: months,
  };
}

// POST /api/statement/upload
router.post('/upload', upload.single('statement'), async (req, res) => {
  try {
    const { walletAddress, requestedLoanAmountINR } = req.body;

    if (!walletAddress) {
      return res.status(400).json({ error: 'walletAddress is required' });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'CSV file is required' });
    }

    const loanAmount = parseFloat(requestedLoanAmountINR) || 10000;
    const metrics = await parseStatement(req.file.path);
    const analysis = await analyzeWithGroq(metrics, loanAmount);

    // Upsert borrower
    const existing = getOne('SELECT id FROM borrowers WHERE wallet_address = ?', [walletAddress]);
    if (existing) {
      runQuery(`
        UPDATE borrowers SET
          statement_uploaded = 1,
          is_verified        = 1,
          statement_file_path = ?,
          eligibility_summary = ?,
          max_loan_cap_inr = ?,
          stake_percent = ?,
          risk_band = ?,
          monthly_avg_inflow = ?,
          updated_at = CURRENT_TIMESTAMP
        WHERE wallet_address = ?
      `, [req.file.path, JSON.stringify(analysis), analysis.max_loan_cap_inr, analysis.stake_percent, analysis.risk_band, metrics.monthly_avg_inflow, walletAddress]);
    } else {
      runQuery(`
        INSERT INTO borrowers (wallet_address, statement_uploaded, is_verified, statement_file_path, eligibility_summary,
          max_loan_cap_inr, stake_percent, risk_band, monthly_avg_inflow)
        VALUES (?, 1, 1, ?, ?, ?, ?, ?, ?)
      `, [walletAddress, req.file.path, JSON.stringify(analysis), analysis.max_loan_cap_inr, analysis.stake_percent, analysis.risk_band, metrics.monthly_avg_inflow]);
    }

    // Store analysis
    runQuery(`
      INSERT INTO statement_analyses (wallet_address, raw_metrics, groq_response, risk_band, recommended_cap_inr, stake_percent)
      VALUES (?, ?, ?, ?, ?, ?)
    `, [walletAddress, JSON.stringify(metrics), JSON.stringify(analysis), analysis.risk_band, analysis.max_loan_cap_inr, analysis.stake_percent]);

    // ── Register borrower on-chain (async, non-blocking for the HTTP response)
    // Fetch live ETH price for INR→wei conversion
    const identityHash = getOne(
      'SELECT identity_hash FROM borrowers WHERE wallet_address = ?',
      [walletAddress]
    )?.identity_hash || '0x0000000000000000000000000000000000000000000000000000000000000000';

    // Fire and forget — we respond to the user immediately;
    // chain confirmation takes ~15s and is logged to console
    if (process.env.ENABLE_CHAIN_WRITES === 'true') (async () => {
      try {
        let ethPriceINR = 0;
        try {
          const apiKey = process.env.COINGECKO_API_KEY;
          const headers = apiKey ? { 'x-cg-demo-api-key': apiKey } : {};
          const priceRes = await axios.get(
            'https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=inr',
            { headers, timeout: 5000 }
          );
          ethPriceINR = priceRes.data?.ethereum?.inr ?? 0;
        } catch (_) { /* price fetch failed — blockchain service will use a safe default */ }

        const { maxCapWei } = await registerBorrowerOnChain({
          walletAddress,
          identityHash,
          maxLoanCapINR: analysis.max_loan_cap_inr,
          stakePercent: analysis.stake_percent,
          ethPriceINR,
        });

        // Persist the on-chain wei cap back to the DB
        runQuery(
          `UPDATE borrowers SET max_loan_cap_wei = ?, updated_at = CURRENT_TIMESTAMP
           WHERE wallet_address = ?`,
          [maxCapWei, walletAddress]
        );
        console.log(`[statement] On-chain registration complete for ${walletAddress}`);
      } catch (err) {
        console.error(`[statement] On-chain registration failed for ${walletAddress}:`, err.message);
      }
    })();

    res.json({ success: true, metrics, analysis, walletAddress });
  } catch (error) {
    console.error('Statement upload error:', error);
    res.status(500).json({ error: error.message });
  }
});

// GET /api/statement/analysis/:walletAddress
router.get('/analysis/:walletAddress', (req, res) => {
  try {
    const analysis = getOne(
      'SELECT * FROM statement_analyses WHERE wallet_address = ? ORDER BY created_at DESC LIMIT 1',
      [req.params.walletAddress]
    );

    if (!analysis) {
      return res.status(404).json({ error: 'No analysis found for this wallet' });
    }

    res.json({
      ...analysis,
      raw_metrics: JSON.parse(analysis.raw_metrics || '{}'),
      groq_response: JSON.parse(analysis.groq_response || '{}'),
    });
  } catch (error) {
    console.error('Get analysis error:', error);
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
