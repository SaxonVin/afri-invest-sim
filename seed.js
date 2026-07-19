// seed.js - populates the stocks table with 10 companies across 5 African markets
// Run once with: npm run seed
const db = require('./db');

const stocks = [
  // Nigeria - NGX
  { symbol: 'DANGCEM', name: 'Dangote Cement Plc', market: 'NGX (Nigeria)', price_ngn: 420.50 },
  { symbol: 'GTCO', name: 'Guaranty Trust Holding Co.', market: 'NGX (Nigeria)', price_ngn: 48.75 },
  { symbol: 'MTNN', name: 'MTN Nigeria Communications', market: 'NGX (Nigeria)', price_ngn: 215.00 },
  // Ghana - GSE
  { symbol: 'MTNGH', name: 'MTN Ghana', market: 'GSE (Ghana)', price_ngn: 3.10 * 190 }, // priced via GHS->NGN conversion baseline
  { symbol: 'GCB', name: 'GCB Bank Ltd', market: 'GSE (Ghana)', price_ngn: 5.60 * 190 },
  // Kenya - NSE
  { symbol: 'SCOM', name: 'Safaricom PLC', market: 'NSE (Kenya)', price_ngn: 18.50 * 12 },
  { symbol: 'EQTY', name: 'Equity Group Holdings', market: 'NSE (Kenya)', price_ngn: 45.00 * 12 },
  // South Africa - JSE
  { symbol: 'NPN', name: 'Naspers Ltd', market: 'JSE (South Africa)', price_ngn: 3500.00 * 85 },
  { symbol: 'MTN', name: 'MTN Group Ltd', market: 'JSE (South Africa)', price_ngn: 110.00 * 85 },
  // Pan-African / XOF zone
  { symbol: 'SONATEL', name: 'Sonatel (Orange Senegal)', market: 'BRVM (WAEMU/XOF Zone)', price_ngn: 15000 * 2.4 },
];

const insert = db.prepare(`
  INSERT OR IGNORE INTO stocks (symbol, name, market, price_ngn) VALUES (@symbol, @name, @market, @price_ngn)
`);

const insertMany = db.transaction((rows) => {
  for (const row of rows) insert.run(row);
});

insertMany(stocks);

console.log(`Seeded ${stocks.length} stocks (skipped any that already existed).`);
