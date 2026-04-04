const Groq = require('groq-sdk');
require('dotenv').config();

let groq = null;
function getGroqClient() {
  if (!groq) {
    groq = new Groq({ apiKey: process.env.GROQ_API_KEY || 'placeholder' });
  }
  return groq;
}

async function analyzeWithGroq(metrics, requestedLoanAmountINR) {
  const prompt = `You are a financial analyst for a micro-lending platform. Analyze the following bank statement metrics and provide a loan eligibility assessment.

Metrics:
${JSON.stringify(metrics, null, 2)}

Requested loan amount: ₹${requestedLoanAmountINR}

Respond in this exact JSON format:
{
  "eligible": true/false,
  "risk_band": "low" | "moderate" | "high",
  "max_loan_cap_inr": number,
  "recommended_tenure_months": number,
  "stake_percent": 10 | 30 | 60,
  "monthly_repayment_capacity_inr": number,
  "explanation": "2-3 sentence explanation of why this assessment was made",
  "metrics_summary": {
    "monthly_avg_inflow": number,
    "salary_consistency": "high" | "moderate" | "low",
    "expense_ratio": number,
    "balance_stability": "stable" | "moderate" | "volatile"
  }
}

Rules:
- If monthly average inflow >= requested loan amount, risk is "low", stake is 10%
- If monthly average inflow >= 50% of requested loan amount, risk is "moderate", stake is 30%
- If monthly average inflow < 50% of requested loan amount, risk is "high", stake is 60%
- Max loan cap for first-time borrower is ₹50,000 regardless of income
- Be conservative with recommendations
- Always explain WHY the assessment was made

Respond ONLY with the JSON object, no additional text.`;

  try {
    const client = getGroqClient();
    const chatCompletion = await client.chat.completions.create({
      messages: [{ role: 'user', content: prompt }],
      model: 'llama-3.3-70b-versatile',
      temperature: 0.3,
      max_tokens: 1024,
      response_format: { type: 'json_object' },
    });

    const responseText = chatCompletion.choices[0]?.message?.content;
    return JSON.parse(responseText);
  } catch (error) {
    console.error('Groq analysis error:', error.message);
    // Fallback to rule-based analysis if Groq fails
    return fallbackAnalysis(metrics, requestedLoanAmountINR);
  }
}

function fallbackAnalysis(metrics, requestedLoanAmountINR) {
  const monthlyInflow = metrics.monthly_avg_inflow || 0;
  let riskBand, stakePercent, eligible;

  if (monthlyInflow >= requestedLoanAmountINR) {
    riskBand = 'low';
    stakePercent = 10;
    eligible = true;
  } else if (monthlyInflow >= requestedLoanAmountINR * 0.5) {
    riskBand = 'moderate';
    stakePercent = 30;
    eligible = true;
  } else {
    riskBand = 'high';
    stakePercent = 60;
    eligible = monthlyInflow > 0;
  }

  const maxCap = Math.min(50000, monthlyInflow * 3);

  return {
    eligible,
    risk_band: riskBand,
    max_loan_cap_inr: maxCap,
    recommended_tenure_months: riskBand === 'low' ? 6 : riskBand === 'moderate' ? 3 : 1,
    stake_percent: stakePercent,
    monthly_repayment_capacity_inr: Math.round(monthlyInflow * 0.3),
    explanation: `Fallback analysis: Monthly inflow of ₹${monthlyInflow} against requested ₹${requestedLoanAmountINR}. Risk classified as ${riskBand}.`,
    metrics_summary: {
      monthly_avg_inflow: monthlyInflow,
      salary_consistency: 'moderate',
      expense_ratio: metrics.expense_to_income_ratio || 0,
      balance_stability: 'moderate',
    },
  };
}

module.exports = { analyzeWithGroq };
