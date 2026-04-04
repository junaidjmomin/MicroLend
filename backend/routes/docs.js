const express = require('express');

const router = express.Router();

const endpointGroups = [
  {
    title: 'System',
    color: '#00AECC',
    endpoints: [
      {
        method: 'GET',
        path: '/api/health',
        description: 'Health probe for the backend service.',
        exampleResponse: {
          status: 'ok',
          timestamp: '2026-04-04T12:34:56.000Z',
        },
      },
    ],
  },
  {
    title: 'Statement Analysis',
    color: '#F0714A',
    endpoints: [
      {
        method: 'POST',
        path: '/api/statement/upload',
        description:
          'Upload a borrower bank statement CSV, parse transactions, compute metrics, and run AI-based eligibility analysis.',
        requestBody: {
          contentType: 'multipart/form-data',
          fields: [
            { name: 'statement', type: 'file (.csv)', required: true },
            { name: 'walletAddress', type: 'string', required: true },
            { name: 'requestedLoanAmountINR', type: 'number', required: false },
          ],
        },
        exampleResponse: {
          success: true,
          walletAddress: '0xabc123...def456',
          metrics: {
            total_transactions: 82,
            monthly_avg_inflow: 24000,
            expense_to_income_ratio: 0.67,
            months_analyzed: 3,
          },
          analysis: {
            eligible: true,
            risk_band: 'moderate',
            max_loan_cap_inr: 50000,
            recommended_tenure_months: 3,
            stake_percent: 30,
          },
        },
      },
      {
        method: 'GET',
        path: '/api/statement/analysis/:walletAddress',
        description:
          'Fetch the latest stored statement analysis for a borrower wallet.',
        exampleResponse: {
          id: 7,
          wallet_address: '0xabc123...def456',
          risk_band: 'moderate',
          recommended_cap_inr: 50000,
          stake_percent: 30,
          raw_metrics: {
            monthly_avg_inflow: 24000,
            inflow_volatility: 0.18,
          },
        },
      },
    ],
  },
  {
    title: 'Borrowers',
    color: '#7AC943',
    endpoints: [
      {
        method: 'GET',
        path: '/api/borrower/:walletAddress',
        description: 'Fetch the stored borrower record and eligibility summary.',
        exampleResponse: {
          wallet_address: '0xabc123...def456',
          is_verified: 1,
          statement_uploaded: 1,
          risk_band: 'moderate',
          stake_percent: 30,
          eligibility_summary: {
            max_loan_cap_inr: 50000,
            recommended_tenure_months: 3,
          },
        },
      },
      {
        method: 'POST',
        path: '/api/borrower/register',
        description:
          'Create or update a borrower identity record before on-chain profile setup.',
        requestBody: {
          contentType: 'application/json',
          fields: [
            { name: 'walletAddress', type: 'string', required: true },
            { name: 'identityHash', type: 'string', required: false },
          ],
        },
        exampleResponse: {
          success: true,
          borrower: {
            wallet_address: '0xabc123...def456',
            identity_hash: '0x00f2...9abc',
          },
        },
      },
      {
        method: 'PUT',
        path: '/api/borrower/:walletAddress/profile',
        description:
          'Update selected borrower verification/profile fields in local storage.',
        requestBody: {
          contentType: 'application/json',
          fields: [
            { name: 'isVerified', type: 'boolean', required: false },
            { name: 'identityHash', type: 'string', required: false },
            { name: 'maxLoanCapWei', type: 'string', required: false },
          ],
        },
        exampleResponse: {
          success: true,
          borrower: {
            wallet_address: '0xabc123...def456',
            is_verified: 1,
            max_loan_cap_wei: '1000000000000000000',
          },
        },
      },
    ],
  },
  {
    title: 'Pricing',
    color: '#F5C518',
    endpoints: [
      {
        method: 'GET',
        path: '/api/price/eth-inr',
        description: 'Return the cached ETH/INR spot rate used by the app.',
        exampleResponse: {
          ethPriceINR: 287450,
        },
      },
      {
        method: 'GET',
        path: '/api/price/convert?amountINR=50000',
        description: 'Convert a fiat amount to ETH/wei using the latest ETH/INR rate.',
        exampleResponse: {
          amountINR: 50000,
          amountWei: '173943...000000000000',
          ethAmount: 0.1739,
          ethPriceINR: 287450,
        },
      },
      {
        method: 'GET',
        path: '/api/price/convert?amountWei=1000000000000000000',
        description: 'Convert wei back into ETH and INR.',
        exampleResponse: {
          amountINR: 287450,
          amountWei: '1000000000000000000',
          ethAmount: 1,
          ethPriceINR: 287450,
        },
      },
    ],
  },
  {
    title: 'Loans',
    color: '#1A2340',
    endpoints: [
      {
        method: 'GET',
        path: '/api/loans/marketplace',
        description:
          'Return active loan requests currently stored in the backend marketplace table.',
        exampleResponse: {
          loans: [
            {
              id: 2,
              borrower_wallet: '0xabc123...def456',
              amount_wei: '100000000000000000',
              interest_rate_bps: 1200,
              tenure_months: 3,
            },
          ],
        },
      },
      {
        method: 'GET',
        path: '/api/loans/:loanId',
        description: 'Fetch a single loan request by local id or on-chain request id.',
        exampleResponse: {
          id: 2,
          request_id_onchain: 5,
          borrower_wallet: '0xabc123...def456',
          amount_wei: '100000000000000000',
          status: 'active',
        },
      },
      {
        method: 'POST',
        path: '/api/loans/request',
        description:
          'Persist a loan request in the backend database for the marketplace view.',
        requestBody: {
          contentType: 'application/json',
          fields: [
            { name: 'borrowerWallet', type: 'string', required: true },
            { name: 'requestIdOnchain', type: 'number', required: false },
            { name: 'amountWei', type: 'string', required: false },
            { name: 'amountINR', type: 'number', required: false },
            { name: 'tenureMonths', type: 'number', required: false },
            { name: 'interestRateBps', type: 'number', required: false },
            { name: 'purpose', type: 'string', required: false },
            { name: 'stakeAmountWei', type: 'string', required: false },
          ],
        },
        exampleResponse: {
          success: true,
        },
      },
      {
        method: 'PUT',
        path: '/api/loans/:loanId/status',
        description:
          'Update a loan request status and optionally create an active-loan record when funded.',
        requestBody: {
          contentType: 'application/json',
          fields: [
            { name: 'status', type: 'string', required: true },
            { name: 'lenderWallet', type: 'string', required: false },
            { name: 'loanIdOnchain', type: 'number', required: false },
          ],
        },
        exampleResponse: {
          success: true,
          loanId: 2,
          status: 'funded',
        },
      },
    ],
  },
];

function renderRequestBody(body) {
  if (!body) return '';

  const rows = body.fields
    .map(
      (field) => `
        <tr>
          <td>${field.name}</td>
          <td>${field.type}</td>
          <td>${field.required ? 'Required' : 'Optional'}</td>
        </tr>
      `
    )
    .join('');

  return `
    <div class="subsection">
      <div class="subheading">Request Body <span>${body.contentType}</span></div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Field</th>
              <th>Type</th>
              <th>Rule</th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
    </div>
  `;
}

function renderCodeBlock(title, payload) {
  return `
    <div class="subsection">
      <div class="subheading">${title}</div>
      <pre><code>${JSON.stringify(payload, null, 2)}</code></pre>
    </div>
  `;
}

router.get('/', (req, res) => {
  const html = `
    <!doctype html>
    <html lang="en">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>MicroLend Backend Docs</title>
        <style>
          :root {
            --bg: #fafaf5;
            --card: #ffffff;
            --ink: #1a2340;
            --muted: #5a6178;
            --brand: #00aecc;
            --accent: #f0714a;
            --gold: #f5c518;
            --green: #7ac943;
            --shadow: 8px 8px 0px var(--ink);
            --shadow-sm: 4px 4px 0px var(--ink);
            --radius: 18px;
          }

          * { box-sizing: border-box; }

          body {
            margin: 0;
            font-family: Inter, "Segoe UI", Arial, sans-serif;
            background: linear-gradient(180deg, #fafaf5 0%, #f8f6ea 100%);
            color: var(--ink);
          }

          .page {
            max-width: 1180px;
            margin: 0 auto;
            padding: 40px 24px 72px;
          }

          .hero {
            position: relative;
            overflow: hidden;
            background: linear-gradient(135deg, var(--brand) 0%, #46c5dc 100%);
            color: white;
            border: 3px solid var(--ink);
            border-radius: 28px;
            box-shadow: var(--shadow);
            padding: 36px;
            margin-bottom: 28px;
          }

          .hero::after {
            content: "";
            position: absolute;
            inset: 0;
            background-image: radial-gradient(circle, rgba(255,255,255,0.2) 1px, transparent 1px);
            background-size: 12px 12px;
            opacity: 0.35;
            pointer-events: none;
          }

          .hero-inner {
            position: relative;
            z-index: 1;
            display: grid;
            grid-template-columns: 1.3fr 0.7fr;
            gap: 24px;
            align-items: end;
          }

          .eyebrow {
            display: inline-block;
            background: var(--accent);
            color: white;
            border: 2px solid var(--ink);
            border-radius: 999px;
            padding: 6px 12px;
            font-weight: 800;
            font-size: 12px;
            letter-spacing: 0.08em;
            text-transform: uppercase;
            box-shadow: var(--shadow-sm);
            margin-bottom: 16px;
          }

          h1 {
            margin: 0 0 12px;
            font-size: clamp(40px, 6vw, 68px);
            line-height: 0.95;
            letter-spacing: -0.03em;
          }

          .hero p {
            margin: 0;
            max-width: 760px;
            line-height: 1.6;
            font-size: 17px;
            color: rgba(255,255,255,0.92);
          }

          .hero-meta {
            background: rgba(255,255,255,0.18);
            border: 2px solid rgba(26,35,64,0.9);
            border-radius: var(--radius);
            padding: 18px;
            backdrop-filter: blur(6px);
          }

          .hero-meta strong {
            display: block;
            font-size: 14px;
            text-transform: uppercase;
            letter-spacing: 0.08em;
            margin-bottom: 8px;
          }

          .hero-meta code {
            font-size: 15px;
            font-weight: 700;
            color: white;
            word-break: break-word;
          }

          .grid {
            display: grid;
            grid-template-columns: repeat(12, 1fr);
            gap: 20px;
          }

          .overview,
          .quickstart,
          .group {
            background: var(--card);
            border: 3px solid var(--ink);
            border-radius: var(--radius);
            box-shadow: var(--shadow);
          }

          .overview,
          .quickstart {
            padding: 24px;
          }

          .overview { grid-column: span 7; }
          .quickstart { grid-column: span 5; }

          .section-title {
            margin: 0 0 16px;
            font-size: 28px;
            line-height: 1.1;
          }

          .muted {
            color: var(--muted);
            line-height: 1.7;
          }

          .pill-row {
            display: flex;
            flex-wrap: wrap;
            gap: 10px;
            margin-top: 16px;
          }

          .pill {
            border: 2px solid var(--ink);
            border-radius: 999px;
            padding: 8px 12px;
            font-size: 13px;
            font-weight: 700;
            background: #f7f8fb;
          }

          .quickstart ol {
            margin: 0;
            padding-left: 20px;
            line-height: 1.8;
          }

          .groups {
            margin-top: 28px;
            display: grid;
            gap: 24px;
          }

          .group {
            overflow: hidden;
          }

          .group-head {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            padding: 20px 24px;
            border-bottom: 3px solid var(--ink);
          }

          .group-head h2 {
            margin: 0;
            font-size: 28px;
          }

          .tag {
            display: inline-block;
            color: white;
            border: 2px solid var(--ink);
            border-radius: 999px;
            padding: 6px 12px;
            font-size: 12px;
            font-weight: 800;
            text-transform: uppercase;
            letter-spacing: 0.08em;
            box-shadow: var(--shadow-sm);
          }

          .endpoint-list {
            display: grid;
            gap: 0;
          }

          .endpoint {
            padding: 22px 24px 24px;
            border-bottom: 1px solid rgba(26,35,64,0.14);
          }

          .endpoint:last-child {
            border-bottom: 0;
          }

          .endpoint-top {
            display: flex;
            align-items: center;
            gap: 12px;
            flex-wrap: wrap;
            margin-bottom: 12px;
          }

          .method {
            min-width: 68px;
            text-align: center;
            border-radius: 999px;
            padding: 7px 12px;
            font-size: 12px;
            font-weight: 800;
            letter-spacing: 0.08em;
            border: 2px solid var(--ink);
          }

          .method.get {
            background: #dcfce7;
            color: #166534;
          }

          .method.post {
            background: #dbeafe;
            color: #1d4ed8;
          }

          .method.put {
            background: #fef3c7;
            color: #92400e;
          }

          .path {
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            font-size: 15px;
            font-weight: 700;
            word-break: break-word;
          }

          .subsection {
            margin-top: 16px;
          }

          .subheading {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            margin-bottom: 10px;
            font-size: 13px;
            font-weight: 800;
            text-transform: uppercase;
            letter-spacing: 0.08em;
            color: var(--muted);
          }

          .subheading span {
            color: var(--ink);
            text-transform: none;
            letter-spacing: 0;
            font-weight: 700;
          }

          pre {
            margin: 0;
            padding: 16px;
            overflow: auto;
            border-radius: 14px;
            border: 2px solid var(--ink);
            background: #111827;
            color: #f9fafb;
            font-size: 13px;
            line-height: 1.6;
          }

          code {
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          }

          .table-wrap {
            overflow: auto;
            border: 2px solid var(--ink);
            border-radius: 14px;
          }

          table {
            width: 100%;
            border-collapse: collapse;
            background: white;
          }

          th, td {
            padding: 12px 14px;
            text-align: left;
            border-bottom: 1px solid rgba(26,35,64,0.14);
            font-size: 14px;
          }

          th {
            background: #f5f7fb;
            font-weight: 800;
          }

          tr:last-child td {
            border-bottom: 0;
          }

          .footer-note {
            margin-top: 24px;
            color: var(--muted);
            line-height: 1.7;
            font-size: 14px;
          }

          @media (max-width: 980px) {
            .hero-inner,
            .overview,
            .quickstart {
              grid-column: span 12;
              grid-template-columns: 1fr;
            }
          }

          @media (max-width: 720px) {
            .page {
              padding: 20px 14px 48px;
            }

            .hero,
            .overview,
            .quickstart,
            .group {
              box-shadow: 5px 5px 0px var(--ink);
            }

            .group-head,
            .endpoint,
            .overview,
            .quickstart,
            .hero {
              padding-left: 18px;
              padding-right: 18px;
            }
          }
        </style>
      </head>
      <body>
        <main class="page">
          <section class="hero">
            <div class="hero-inner">
              <div>
                <div class="eyebrow">MicroLend Backend</div>
                <h1>API Docs</h1>
                <p>
                  Interactive reference for the Express backend that powers borrower
                  registration, statement analysis, ETH/INR pricing, and marketplace
                  loan records.
                </p>
              </div>
              <div class="hero-meta">
                <strong>Base URL</strong>
                <code>${req.protocol}://${req.get('host')}</code>
              </div>
            </div>
          </section>

          <section class="grid">
            <div class="overview">
              <h2 class="section-title">What This Service Does</h2>
              <p class="muted">
                This backend stores borrower records in a local database, parses
                uploaded CSV statements, calculates financial metrics, calls the
                Groq analysis layer, exposes ETH/INR conversion utilities, and
                tracks loan requests shown in the app marketplace.
              </p>
              <div class="pill-row">
                <span class="pill">Express 5</span>
                <span class="pill">SQL.js local DB</span>
                <span class="pill">Groq analysis</span>
                <span class="pill">CoinGecko pricing</span>
                <span class="pill">CSV uploads via Multer</span>
              </div>
            </div>

            <div class="quickstart">
              <h2 class="section-title">Quick Start</h2>
              <ol>
                <li>Check service health at <code>/api/health</code>.</li>
                <li>Register a borrower with <code>POST /api/borrower/register</code>.</li>
                <li>Upload a CSV statement to <code>POST /api/statement/upload</code>.</li>
                <li>Read the latest analysis from <code>/api/statement/analysis/:walletAddress</code>.</li>
                <li>Use the price routes to convert between INR and wei.</li>
                <li>Persist or update loan marketplace entries with the loans routes.</li>
              </ol>
              <p class="footer-note">
                Notes: the frontend app currently runs on
                <code>http://localhost:3000</code>, and CORS is configured for that origin.
              </p>
            </div>
          </section>

          <section class="groups">
            ${endpointGroups
              .map(
                (group) => `
                  <article class="group">
                    <div class="group-head">
                      <h2>${group.title}</h2>
                      <span class="tag" style="background:${group.color};">${
                        group.endpoints.length
                      } endpoint${group.endpoints.length > 1 ? 's' : ''}</span>
                    </div>
                    <div class="endpoint-list">
                      ${group.endpoints
                        .map(
                          (endpoint) => `
                            <section class="endpoint">
                              <div class="endpoint-top">
                                <span class="method ${endpoint.method.toLowerCase()}">${endpoint.method}</span>
                                <div class="path">${endpoint.path}</div>
                              </div>
                              <div class="muted">${endpoint.description}</div>
                              ${renderRequestBody(endpoint.requestBody)}
                              ${renderCodeBlock('Example Response', endpoint.exampleResponse)}
                            </section>
                          `
                        )
                        .join('')}
                    </div>
                  </article>
                `
              )
              .join('')}
          </section>
        </main>
      </body>
    </html>
  `;

  res.type('html').send(html);
});

module.exports = router;
