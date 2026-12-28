const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const DB_PATH = process.env.MICROLEND_DB_PATH || path.join(__dirname, '..', 'microlend.db');

let db = null;
let dbReady = null;

function getDbPromise() {
  if (!dbReady) {
    dbReady = initSqlJs().then((SQL) => {
      let data = null;
      if (fs.existsSync(DB_PATH)) {
        data = fs.readFileSync(DB_PATH);
      }
      db = data ? new SQL.Database(data) : new SQL.Database();
      initTables();
      return db;
    });
  }
  return dbReady;
}

function initTables() {
  db.run(`
    CREATE TABLE IF NOT EXISTS borrowers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      wallet_address TEXT UNIQUE NOT NULL,
      identity_hash TEXT,
      is_verified INTEGER DEFAULT 0,
      statement_uploaded INTEGER DEFAULT 0,
      statement_file_path TEXT,
      eligibility_summary TEXT,
      max_loan_cap_inr REAL,
      max_loan_cap_wei TEXT,
      stake_percent INTEGER,
      risk_band TEXT,
      monthly_avg_inflow REAL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS statement_analyses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      wallet_address TEXT NOT NULL,
      raw_metrics TEXT,
      groq_response TEXT,
      risk_band TEXT,
      recommended_cap_inr REAL,
      stake_percent INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (wallet_address) REFERENCES borrowers(wallet_address)
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS loan_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_id_onchain INTEGER,
      borrower_wallet TEXT NOT NULL,
      amount_wei TEXT,
      amount_inr REAL,
      tenure_months INTEGER,
      interest_rate_bps INTEGER,
      purpose TEXT,
      stake_amount_wei TEXT,
      status TEXT DEFAULT 'active',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS active_loans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      loan_id_onchain INTEGER,
      borrower_wallet TEXT,
      lender_wallet TEXT,
      principal_wei TEXT,
      interest_rate_bps INTEGER,
      tenure_months INTEGER,
      status TEXT DEFAULT 'active',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS telegram_links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      wallet_address TEXT UNIQUE NOT NULL,
      chat_id TEXT NOT NULL,
      linked_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  saveDb();
  console.log('Database tables initialized');
}

function saveDb() {
  if (db) {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(DB_PATH, buffer);
  }
}

// Helper: run a query that modifies data (INSERT, UPDATE, DELETE)
function runQuery(sql, params = []) {
  db.run(sql, params);
  saveDb();
  return { changes: db.getRowsModified() };
}

// Helper: get one row
function getOne(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  let result = null;
  if (stmt.step()) {
    result = stmt.getAsObject();
  }
  stmt.free();
  return result;
}

// Helper: get all rows
function getAll(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const results = [];
  while (stmt.step()) {
    results.push(stmt.getAsObject());
  }
  stmt.free();
  return results;
}

module.exports = { getDbPromise, runQuery, getOne, getAll, saveDb };
