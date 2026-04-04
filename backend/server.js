require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const { getDbPromise } = require('./db/init');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors({ origin: 'http://localhost:3000' }));
app.use(express.json());

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Human-friendly API docs
app.use('/docs', require('./routes/docs'));

// Initialize database then start server
getDbPromise().then(() => {
  // Routes (loaded after DB is ready)
  app.use('/api/statement', require('./routes/statement'));
  app.use('/api/price', require('./routes/price'));
  app.use('/api/borrower', require('./routes/borrower'));
  app.use('/api/loans', require('./routes/loans'));

  app.listen(PORT, () => {
    console.log(`MicroLend backend running on port ${PORT}`);
  });
}).catch((err) => {
  console.error('Failed to initialize database:', err);
  process.exit(1);
});
