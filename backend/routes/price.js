const express = require('express');
const axios = require('axios');

const router = express.Router();

// Cache ETH price for 60 seconds
let priceCache = { ethPriceINR: null, timestamp: 0 };
const CACHE_TTL_MS = 60 * 1000;

async function getEthPriceINR() {
  const now = Date.now();
  if (priceCache.ethPriceINR && now - priceCache.timestamp < CACHE_TTL_MS) {
    return priceCache.ethPriceINR;
  }

  try {
    const response = await axios.get(
      'https://api.coingecko.com/api/v3/simple/price?ids=ethereum&vs_currencies=inr'
    );
    const price = response.data.ethereum.inr;
    priceCache = { ethPriceINR: price, timestamp: now };
    return price;
  } catch (error) {
    console.error('CoinGecko API error:', error.message);
    // Return cached value if available, otherwise a fallback
    if (priceCache.ethPriceINR) return priceCache.ethPriceINR;
    throw new Error('Unable to fetch ETH price');
  }
}

// GET /api/price/eth-inr
router.get('/eth-inr', async (req, res) => {
  try {
    const ethPriceINR = await getEthPriceINR();
    res.json({ ethPriceINR });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// GET /api/price/convert?amountINR=1000 or ?amountWei=1000000000000000000
router.get('/convert', async (req, res) => {
  try {
    const { ethers } = require('ethers');
    const ethPriceINR = await getEthPriceINR();
    const { amountINR, amountWei } = req.query;

    if (amountINR) {
      const inr = parseFloat(amountINR);
      const ethAmount = inr / ethPriceINR;
      const wei = ethers.parseEther(ethAmount.toFixed(18)).toString();
      res.json({ amountINR: inr, amountWei: wei, ethAmount, ethPriceINR });
    } else if (amountWei) {
      const ethAmount = parseFloat(ethers.formatEther(amountWei));
      const inr = ethAmount * ethPriceINR;
      res.json({ amountINR: Math.round(inr * 100) / 100, amountWei, ethAmount, ethPriceINR });
    } else {
      res.status(400).json({ error: 'Provide either amountINR or amountWei query parameter' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

module.exports = router;
