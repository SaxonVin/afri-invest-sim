// db.js - sets up the SQLite database and tables
const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, 'data.db'));
db.pragma('journal_mode = WAL');

// USERS: each user has a virtual NGN wallet
db.exec(`
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  wallet_ngn REAL NOT NULL DEFAULT 100000,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
`);

// STOCKS: seeded with 10 African companies across 5 markets
db.exec(`
CREATE TABLE IF NOT EXISTS stocks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  symbol TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  market TEXT NOT NULL,
  price_ngn REAL NOT NULL
);
`);

// HOLDINGS: fractional shares owned by each user
db.exec(`
CREATE TABLE IF NOT EXISTS holdings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  stock_id INTEGER NOT NULL,
  quantity REAL NOT NULL DEFAULT 0,
  UNIQUE(user_id, stock_id),
  FOREIGN KEY(user_id) REFERENCES users(id),
  FOREIGN KEY(stock_id) REFERENCES stocks(id)
);
`);

// TRANSACTIONS: full buy/sell history
db.exec(`
CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  stock_id INTEGER NOT NULL,
  type TEXT NOT NULL CHECK(type IN ('BUY','SELL')),
  amount_ngn REAL NOT NULL,
  quantity REAL NOT NULL,
  price_ngn REAL NOT NULL,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY(user_id) REFERENCES users(id),
  FOREIGN KEY(stock_id) REFERENCES stocks(id)
);
`);

module.exports = db;
