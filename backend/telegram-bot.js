require('dotenv').config();
const TelegramBot = require('node-telegram-bot-api');
const { ethers } = require('ethers');
const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

// ── Config ───────────────────────────────────────
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const RPC_URL = process.env.SEPOLIA_RPC_URL;
const CONTRACT_ADDRESS = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS;
const POLL_INTERVAL_MS = 4 * 60 * 60 * 1000; // 4 hours
const DB_PATH = path.join(__dirname, 'microlend.db');

if (!BOT_TOKEN) { console.error('Missing TELEGRAM_BOT_TOKEN'); process.exit(1); }
if (!RPC_URL) { console.error('Missing SEPOLIA_RPC_URL'); process.exit(1); }
if (!CONTRACT_ADDRESS) { console.error('Missing NEXT_PUBLIC_CONTRACT_ADDRESS'); process.exit(1); }

// ── ABI (minimal) ────────────────────────────────
const ABI = [
  'function loanCount() view returns (uint256)',
  'function activeLoans(uint256) view returns (address borrower, address lender, uint256 principal, uint256 remainingPrincipal, uint256 interestRateBps, uint256 tenureMonths, uint256 monthlyEMI, uint256 totalRepaid, uint256 nextDueDate, uint256 startDate, bool isActive, bool isDefaulted, uint256 installmentsPaid, uint256 installmentsMissed, uint256 stakeAmount)',
  'event LoanFunded(uint256 indexed loanId, uint256 indexed requestId, address indexed lender, address borrower, uint256 principal)',
];

// ── Initialize ───────────────────────────────────
const provider = new ethers.JsonRpcProvider(RPC_URL);
const contract = new ethers.Contract(CONTRACT_ADDRESS, ABI, provider);
const bot = new TelegramBot(BOT_TOKEN, { polling: true });

let db = null;

// Track which reminders we've already sent to avoid spam
// Key: `${chatId}:${loanId}:${type}` where type = '3day' | '1day' | 'overdue'
const sentReminders = new Set();

// ── DB helpers ───────────────────────────────────
function saveDb() {
  if (db) {
    const data = db.export();
    fs.writeFileSync(DB_PATH, Buffer.from(data));
  }
}

function getLinkedWallets() {
  const stmt = db.prepare('SELECT wallet_address, chat_id FROM telegram_links');
  const results = [];
  while (stmt.step()) results.push(stmt.getAsObject());
  stmt.free();
  return results;
}

function getChatIdForWallet(wallet) {
  const stmt = db.prepare('SELECT chat_id FROM telegram_links WHERE LOWER(wallet_address) = ?');
  stmt.bind([wallet.toLowerCase()]);
  let result = null;
  if (stmt.step()) result = stmt.getAsObject();
  stmt.free();
  return result?.chat_id ?? null;
}

function linkWallet(walletAddress, chatId) {
  try {
    db.run(
      'INSERT OR REPLACE INTO telegram_links (wallet_address, chat_id) VALUES (?, ?)',
      [walletAddress.toLowerCase(), String(chatId)]
    );
    saveDb();
    return true;
  } catch (e) {
    console.error('DB link error:', e.message);
    return false;
  }
}

function unlinkWallet(chatId) {
  db.run('DELETE FROM telegram_links WHERE chat_id = ?', [String(chatId)]);
  saveDb();
}

// ── Format helpers ───────────────────────────────
function formatETH(wei) {
  return parseFloat(ethers.formatEther(wei)).toFixed(6);
}

function formatDate(timestamp) {
  return new Date(Number(timestamp) * 1000).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
}

// ── Bot Commands ─────────────────────────────────

bot.onText(/\/start/, (msg) => {
  bot.sendMessage(msg.chat.id, [
    '🏦 *MicroLend EMI Reminder Bot*',
    '',
    'I\'ll notify you when your EMI payments are coming due, and when a lender funds your loan request!',
    '',
    '*Commands:*',
    '`/link 0xYourWallet` — Link your wallet',
    '`/unlink` — Remove your wallet link',
    '`/status` — View your active loans',
    '`/help` — Show this message',
  ].join('\n'), { parse_mode: 'Markdown' });
});

bot.onText(/\/help/, (msg) => {
  bot.sendMessage(msg.chat.id, [
    '*Commands:*',
    '`/link 0xYourWallet` — Link your wallet address',
    '`/unlink` — Remove your wallet link',
    '`/status` — Check your active loan details',
  ].join('\n'), { parse_mode: 'Markdown' });
});

bot.onText(/\/link\s+(0x[a-fA-F0-9]{40})/, (msg, match) => {
  const wallet = match[1];
  const chatId = msg.chat.id;

  if (linkWallet(wallet, chatId)) {
    bot.sendMessage(chatId, [
      '✅ *Wallet Linked!*',
      '',
      `Wallet: \`${wallet.slice(0, 6)}...${wallet.slice(-4)}\``,
      '',
      'You\'ll now receive:',
      '• EMI reminders (3 days before, 1 day before, overdue)',
      '• Notifications when a lender funds your loan request',
    ].join('\n'), { parse_mode: 'Markdown' });
  } else {
    bot.sendMessage(chatId, '❌ Failed to link wallet. Please try again.');
  }
});

bot.onText(/\/link$/, (msg) => {
  bot.sendMessage(msg.chat.id, [
    '⚠️ Please provide your wallet address.',
    '',
    'Usage: `/link 0xYourWalletAddress`',
    'Example: `/link 0xf855...d418`',
  ].join('\n'), { parse_mode: 'Markdown' });
});

bot.onText(/\/unlink/, (msg) => {
  unlinkWallet(msg.chat.id);
  bot.sendMessage(msg.chat.id, '✅ Wallet unlinked. You will no longer receive reminders.');
});

bot.onText(/\/status/, async (msg) => {
  const chatId = msg.chat.id;

  // Find the wallet for this chat
  const stmt = db.prepare('SELECT wallet_address FROM telegram_links WHERE chat_id = ?');
  stmt.bind([String(chatId)]);
  let wallet = null;
  if (stmt.step()) wallet = stmt.getAsObject().wallet_address;
  stmt.free();

  if (!wallet) {
    bot.sendMessage(chatId, '⚠️ No wallet linked. Use `/link 0xYourWallet` first.', { parse_mode: 'Markdown' });
    return;
  }

  try {
    const loanCount = Number(await contract.loanCount());
    const lines = [`🏦 *Loans for* \`${wallet.slice(0, 6)}...${wallet.slice(-4)}\`\n`];
    let found = 0;

    for (let i = 0; i < loanCount; i++) {
      const loan = await contract.activeLoans(i);
      if (loan.borrower.toLowerCase() !== wallet.toLowerCase()) continue;
      if (!loan.isActive) continue;

      found++;
      const now = Math.floor(Date.now() / 1000);
      const daysLeft = Math.floor((Number(loan.nextDueDate) - now) / 86400);

      lines.push([
        `📋 *Loan #${i}*`,
        `   Principal: ${formatETH(loan.principal)} ETH`,
        `   Remaining: ${formatETH(loan.remainingPrincipal)} ETH`,
        `   Monthly EMI: ${formatETH(loan.monthlyEMI)} ETH`,
        `   Paid: ${Number(loan.installmentsPaid)}/${Number(loan.tenureMonths)} installments`,
        `   Next due: ${formatDate(loan.nextDueDate)} (${daysLeft > 0 ? daysLeft + ' days' : 'OVERDUE'})`,
        '',
      ].join('\n'));
    }

    if (found === 0) lines.push('No active loans found.');

    bot.sendMessage(chatId, lines.join('\n'), { parse_mode: 'Markdown' });
  } catch (e) {
    console.error('Status error:', e.message);
    bot.sendMessage(chatId, '❌ Failed to fetch loan data. Try again later.');
  }
});

// ── Reminder Polling ─────────────────────────────

async function checkReminders() {
  console.log(`[${new Date().toISOString()}] Checking EMI reminders...`);

  try {
    const linked = getLinkedWallets();
    if (linked.length === 0) return;

    const loanCount = Number(await contract.loanCount());
    const now = Math.floor(Date.now() / 1000);

    for (let i = 0; i < loanCount; i++) {
      let loan;
      try {
        loan = await contract.activeLoans(i);
      } catch { continue; }

      if (!loan.isActive) continue;

      // Check if borrower is linked
      const chatId = getChatIdForWallet(loan.borrower);
      if (!chatId) continue;

      const daysLeft = Math.floor((Number(loan.nextDueDate) - now) / 86400);
      const emiETH = formatETH(loan.monthlyEMI);

      // 3-day reminder
      if (daysLeft === 3 || daysLeft === 2) {
        const key = `${chatId}:${i}:3day`;
        if (!sentReminders.has(key)) {
          bot.sendMessage(chatId, [
            `⏰ *EMI Reminder — Loan #${i}*`,
            '',
            `Amount due: *${emiETH} ETH*`,
            `Due date: *${formatDate(loan.nextDueDate)}*`,
            `Days left: *${daysLeft}*`,
            '',
            `Remaining: ${formatETH(loan.remainingPrincipal)} ETH`,
            `Progress: ${Number(loan.installmentsPaid)}/${Number(loan.tenureMonths)} paid`,
            '',
            '💡 Pay on time to keep your streak going!',
          ].join('\n'), { parse_mode: 'Markdown' });
          sentReminders.add(key);
        }
      }

      // 1-day reminder
      if (daysLeft === 1 || daysLeft === 0) {
        const key = `${chatId}:${i}:1day`;
        if (!sentReminders.has(key)) {
          bot.sendMessage(chatId, [
            `🚨 *URGENT — Loan #${i}*`,
            '',
            `Amount due: *${emiETH} ETH*`,
            `Due: *${daysLeft === 0 ? 'TODAY!' : 'TOMORROW!'}*`,
            '',
            '⚠️ Late payment resets your streak to 0!',
          ].join('\n'), { parse_mode: 'Markdown' });
          sentReminders.add(key);
        }
      }

      // Overdue
      if (daysLeft < 0) {
        const key = `${chatId}:${i}:overdue`;
        if (!sentReminders.has(key)) {
          bot.sendMessage(chatId, [
            `🔴 *OVERDUE — Loan #${i}*`,
            '',
            `Amount due: *${emiETH} ETH*`,
            `Was due: *${formatDate(loan.nextDueDate)}*`,
            `Overdue by: *${Math.abs(daysLeft)} days*`,
            '',
            '⚠️ Your lender can mark this as default. Pay immediately to avoid stake slashing!',
          ].join('\n'), { parse_mode: 'Markdown' });
          sentReminders.add(key);
        }
      }
    }
  } catch (e) {
    console.error('Reminder check error:', e.message);
  }
}

// ── LoanFunded Event Polling (Alchemy HTTP doesn't support eth_newFilter) ──

let lastCheckedBlock = 0;

async function pollForFundedLoans() {
  try {
    const currentBlock = await provider.getBlockNumber();
    if (lastCheckedBlock === 0) {
      lastCheckedBlock = currentBlock - 5; // only check last few blocks on first run
    }
    if (currentBlock <= lastCheckedBlock) return;

    // Alchemy free tier limits eth_getLogs to 10 blocks per request — chunk it
    const CHUNK = 10;
    const filter = contract.filters.LoanFunded();
    let events = [];
    for (let from = lastCheckedBlock + 1; from <= currentBlock; from += CHUNK) {
      const to = Math.min(from + CHUNK - 1, currentBlock);
      const chunk = await contract.queryFilter(filter, from, to);
      events.push(...chunk);
    }
    lastCheckedBlock = currentBlock;

    for (const event of events) {
      const { loanId, lender, borrower, principal } = event.args;
      console.log(`LoanFunded: Loan #${loanId} — Borrower: ${borrower} — Lender: ${lender}`);

      const borrowerChatId = getChatIdForWallet(borrower);
      if (borrowerChatId) {
        bot.sendMessage(borrowerChatId, [
          `🎉 *Your Loan Request Was Funded!*`,
          '',
          `Loan ID: *#${Number(loanId)}*`,
          `Amount: *${formatETH(principal)} ETH*`,
          `Lender: \`${lender.slice(0, 6)}...${lender.slice(-4)}\``,
          '',
          '📅 Your first EMI is due in 30 days.',
          '💡 Visit MicroLend to view your repayment schedule.',
        ].join('\n'), { parse_mode: 'Markdown' });
      }

      const lenderChatId = getChatIdForWallet(lender);
      if (lenderChatId) {
        bot.sendMessage(lenderChatId, [
          `✅ *Loan Funded Successfully!*`,
          '',
          `Loan ID: *#${Number(loanId)}*`,
          `Amount: *${formatETH(principal)} ETH*`,
          `Borrower: \`${borrower.slice(0, 6)}...${borrower.slice(-4)}\``,
          '',
          '📊 Visit MicroLend to track repayment progress.',
        ].join('\n'), { parse_mode: 'Markdown' });
      }
    }
  } catch (e) {
    console.error('LoanFunded poll error:', e.message);
  }
}

async function listenForFundedLoans() {
  console.log('Polling for LoanFunded events every 2 minutes...');
  await pollForFundedLoans();
  setInterval(pollForFundedLoans, 2 * 60 * 1000);
}

// ── Main ─────────────────────────────────────────

async function main() {
  // Init DB
  const SQL = await initSqlJs();
  if (fs.existsSync(DB_PATH)) {
    db = new SQL.Database(fs.readFileSync(DB_PATH));
  } else {
    db = new SQL.Database();
  }

  // Ensure table exists
  db.run(`
    CREATE TABLE IF NOT EXISTS telegram_links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      wallet_address TEXT UNIQUE NOT NULL,
      chat_id TEXT NOT NULL,
      linked_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);
  saveDb();

  console.log('🤖 MicroLend Telegram Bot started!');
  console.log(`   Contract: ${CONTRACT_ADDRESS}`);
  console.log(`   Reminder interval: ${POLL_INTERVAL_MS / 1000 / 60} minutes`);

  // Start listening for LoanFunded events
  listenForFundedLoans();

  // Initial reminder check
  checkReminders();

  // Poll for reminders
  setInterval(checkReminders, POLL_INTERVAL_MS);
}

main().catch(console.error);
