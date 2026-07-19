// server.js - main application entrypoint
const express = require('express');
const session = require('express-session');
const bcrypt = require('bcryptjs');
const path = require('path');
const db = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use(session({
  secret: process.env.SESSION_SECRET || 'afri-invest-dev-secret-change-me',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 1000 * 60 * 60 * 24 } // 1 day
}));

// Fixed conversion rates from NGN (simulation only, not live FX)
const RATES = {
  NGN: 1,
  GHS: 1 / 190,
  KES: 1 / 12,
  ZAR: 1 / 85,
  XOF: 1 / 2.4
};

function convert(amountNgn, currency) {
  const rate = RATES[currency] || 1;
  return Math.round(amountNgn * rate * 100) / 100;
}

function requireAuth(req, res, next) {
  if (!req.session.userId) return res.status(401).json({ error: 'Not logged in' });
  next();
}

// ---------- AUTH ----------
app.post('/api/register', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password || password.length < 4) {
    return res.status(400).json({ error: 'Username and a password (4+ chars) are required' });
  }
  const existing = db.prepare('SELECT id FROM users WHERE username = ?').get(username);
  if (existing) return res.status(400).json({ error: 'Username already taken' });

  const hash = bcrypt.hashSync(password, 10);
  const info = db.prepare('INSERT INTO users (username, password_hash) VALUES (?, ?)').run(username, hash);
  req.session.userId = info.lastInsertRowid;
  res.json({ ok: true, username });
});

app.post('/api/login', (req, res) => {
  const { username, password } = req.body;
  const user = db.prepare('SELECT * FROM users WHERE username = ?').get(username);
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid username or password' });
  }
  req.session.userId = user.id;
  res.json({ ok: true, username: user.username });
});

app.post('/api/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

app.get('/api/session', (req, res) => {
  if (!req.session.userId) return res.json({ loggedIn: false });
  const user = db.prepare('SELECT username FROM users WHERE id = ?').get(req.session.userId);
  res.json({ loggedIn: true, username: user.username });
});

// ---------- STOCKS ----------
app.get('/api/stocks', (req, res) => {
  const currency = (req.query.currency || 'NGN').toUpperCase();
  const stocks = db.prepare('SELECT * FROM stocks').all();
  const out = stocks.map(s => ({
    ...s,
    price_display: convert(s.price_ngn, currency),
    currency
  }));
  res.json(out);
});

// ---------- WALLET ----------
app.get('/api/wallet', requireAuth, (req, res) => {
  const currency = (req.query.currency || 'NGN').toUpperCase();
  const user = db.prepare('SELECT wallet_ngn FROM users WHERE id = ?').get(req.session.userId);
  res.json({ wallet_ngn: user.wallet_ngn, wallet_display: convert(user.wallet_ngn, currency), currency });
});

// ---------- PORTFOLIO ----------
app.get('/api/portfolio', requireAuth, (req, res) => {
  const rows = db.prepare(`
    SELECT h.quantity, s.symbol, s.name, s.market, s.price_ngn
    FROM holdings h JOIN stocks s ON h.stock_id = s.id
    WHERE h.user_id = ? AND h.quantity > 0
  `).all(req.session.userId);
  const withValue = rows.map(r => ({ ...r, value_ngn: Math.round(r.quantity * r.price_ngn * 100) / 100 }));
  res.json(withValue);
});

// ---------- TRANSACTIONS ----------
app.get('/api/transactions', requireAuth, (req, res) => {
  const rows = db.prepare(`
    SELECT t.*, s.symbol, s.name
    FROM transactions t JOIN stocks s ON t.stock_id = s.id
    WHERE t.user_id = ?
    ORDER BY t.created_at DESC
    LIMIT 100
  `).all(req.session.userId);
  res.json(rows);
});

// ---------- TRADING ----------
app.post('/api/trade/buy', requireAuth, (req, res) => {
  const { stockId, amountNgn } = req.body;
  const amount = Number(amountNgn);
  if (!stockId || !amount || amount <= 0) return res.status(400).json({ error: 'Invalid trade request' });

  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.session.userId);
  if (amount > user.wallet_ngn) return res.status(400).json({ error: 'Insufficient wallet balance' });

  const stock = db.prepare('SELECT * FROM stocks WHERE id = ?').get(stockId);
  if (!stock) return res.status(404).json({ error: 'Stock not found' });

  const quantity = amount / stock.price_ngn;

  const tx = db.transaction(() => {
    db.prepare('UPDATE users SET wallet_ngn = wallet_ngn - ? WHERE id = ?').run(amount, user.id);
    const existing = db.prepare('SELECT * FROM holdings WHERE user_id = ? AND stock_id = ?').get(user.id, stock.id);
    if (existing) {
      db.prepare('UPDATE holdings SET quantity = quantity + ? WHERE id = ?').run(quantity, existing.id);
    } else {
      db.prepare('INSERT INTO holdings (user_id, stock_id, quantity) VALUES (?, ?, ?)').run(user.id, stock.id, quantity);
    }
    db.prepare(`
      INSERT INTO transactions (user_id, stock_id, type, amount_ngn, quantity, price_ngn)
      VALUES (?, ?, 'BUY', ?, ?, ?)
    `).run(user.id, stock.id, amount, quantity, stock.price_ngn);
  });
  tx();

  res.json({ ok: true, quantity });
});

app.post('/api/trade/sell', requireAuth, (req, res) => {
  const { stockId, amountNgn } = req.body;
  const amount = Number(amountNgn);
  if (!stockId || !amount || amount <= 0) return res.status(400).json({ error: 'Invalid trade request' });

  const stock = db.prepare('SELECT * FROM stocks WHERE id = ?').get(stockId);
  if (!stock) return res.status(404).json({ error: 'Stock not found' });

  const holding = db.prepare('SELECT * FROM holdings WHERE user_id = ? AND stock_id = ?').get(req.session.userId, stockId);
  const sellQuantity = amount / stock.price_ngn;
  if (!holding || holding.quantity < sellQuantity) {
    return res.status(400).json({ error: 'You do not own enough of this stock' });
  }

  const tx = db.transaction(() => {
    db.prepare('UPDATE holdings SET quantity = quantity - ? WHERE id = ?').run(sellQuantity, holding.id);
    db.prepare('UPDATE users SET wallet_ngn = wallet_ngn + ? WHERE id = ?').run(amount, req.session.userId);
    db.prepare(`
      INSERT INTO transactions (user_id, stock_id, type, amount_ngn, quantity, price_ngn)
      VALUES (?, ?, 'SELL', ?, ?, ?)
    `).run(req.session.userId, stock.id, amount, sellQuantity, stock.price_ngn);
  });
  tx();

  res.json({ ok: true });
});

// ---------- PRICE SIMULATION LOOP ----------
// Every 5 seconds, nudge each stock price up or down slightly to simulate a live market.
setInterval(() => {
  const stocks = db.prepare('SELECT * FROM stocks').all();
  const update = db.prepare('UPDATE stocks SET price_ngn = ? WHERE id = ?');
  const tx = db.transaction(() => {
    for (const s of stocks) {
      const changePercent = (Math.random() - 0.5) * 0.02; // +/- 1%
      const newPrice = Math.max(0.5, s.price_ngn * (1 + changePercent));
      update.run(Math.round(newPrice * 100) / 100, s.id);
    }
  });
  tx();
}, 5000);

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Open http://localhost:${PORT} in your browser`);
});
