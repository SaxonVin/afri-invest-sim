// dashboard.js - handles the main trading dashboard

let currentCurrency = 'NGN';
let stocksCache = [];
let pendingTrade = null; // { type: 'buy'|'sell', stockId, symbol }

const SYMBOLS = { NGN: '₦', GHS: '₵', KES: 'KSh', ZAR: 'R', XOF: 'CFA' };

// ---------- Auth guard ----------
fetch('/api/session').then(r => r.json()).then(data => {
  if (!data.loggedIn) {
    window.location.href = '/index.html';
  } else {
    document.getElementById('welcomeUser').textContent = `Hi, ${data.username}`;
  }
});

document.getElementById('logoutBtn').addEventListener('click', async () => {
  await fetch('/api/logout', { method: 'POST' });
  window.location.href = '/index.html';
});

document.getElementById('currencySelect').addEventListener('change', (e) => {
  currentCurrency = e.target.value;
  refreshAll();
});

// ---------- Data loading ----------
async function loadTicker() {
  const res = await fetch(`/api/stocks?currency=${currentCurrency}`);
  const stocks = await res.json();
  stocksCache = stocks;
  const sym = SYMBOLS[currentCurrency];
  const ticker = document.getElementById('ticker');
  const line = stocks.map(s => `${s.symbol} ${sym}${s.price_display.toFixed(2)} &nbsp;&nbsp;•&nbsp;&nbsp; `).join('');
  ticker.innerHTML = line + line;
  renderStockTable(stocks);
}

async function loadWallet() {
  const res = await fetch(`/api/wallet?currency=${currentCurrency}`);
  const data = await res.json();
  document.getElementById('walletBalance').textContent = `${SYMBOLS[currentCurrency]}${data.wallet_display.toLocaleString(undefined, {minimumFractionDigits:2, maximumFractionDigits:2})}`;
}

async function loadPortfolio() {
  const res = await fetch('/api/portfolio');
  const rows = await res.json();
  const tbody = document.querySelector('#portfolioTable tbody');
  tbody.innerHTML = rows.length ? rows.map(r => `
    <tr>
      <td>${r.symbol}</td>
      <td>${r.quantity.toFixed(6)}</td>
      <td>₦${r.value_ngn.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}</td>
    </tr>
  `).join('') : '<tr><td colspan="3">No holdings yet — buy your first fractional share below.</td></tr>';

  drawFractionWheel(rows);
}

async function loadTransactions() {
  const res = await fetch('/api/transactions');
  const rows = await res.json();
  const tbody = document.querySelector('#txTable tbody');
  tbody.innerHTML = rows.length ? rows.map(t => `
    <tr>
      <td>${new Date(t.created_at).toLocaleString()}</td>
      <td>${t.type}</td>
      <td>${t.symbol}</td>
      <td>₦${t.amount_ngn.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2})}</td>
      <td>${t.quantity.toFixed(6)}</td>
    </tr>
  `).join('') : '<tr><td colspan="5">No transactions yet.</td></tr>';
}

function renderStockTable(stocks) {
  const sym = SYMBOLS[currentCurrency];
  const tbody = document.querySelector('#stockTable tbody');
  tbody.innerHTML = stocks.map(s => `
    <tr>
      <td>${s.symbol}</td>
      <td>${s.name}</td>
      <td>${s.market}</td>
      <td>${sym}${s.price_display.toFixed(2)}</td>
      <td>
        <button class="buy-btn" onclick="openTrade('buy', ${s.id}, '${s.symbol}')">Buy</button>
        <button class="sell-btn" onclick="openTrade('sell', ${s.id}, '${s.symbol}')">Sell</button>
      </td>
    </tr>
  `).join('');
}

// ---------- Fraction Wheel (canvas donut chart of portfolio allocation) ----------
function drawFractionWheel(holdings) {
  const canvas = document.getElementById('fractionWheel');
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (!holdings.length) {
    ctx.beginPath();
    ctx.arc(60, 60, 50, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 14;
    ctx.stroke();
    return;
  }

  const total = holdings.reduce((sum, h) => sum + h.value_ngn, 0);
  const colors = ['#ffffff', '#d4a017', '#4ade80', '#60a5fa', '#f472b6', '#fb923c', '#a78bfa', '#facc15', '#34d399', '#f87171'];
  let startAngle = -Math.PI / 2;

  holdings.forEach((h, i) => {
    const slice = (h.value_ngn / total) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(60, 60, 50, startAngle, startAngle + slice);
    ctx.lineWidth = 14;
    ctx.strokeStyle = colors[i % colors.length];
    ctx.stroke();
    startAngle += slice;
  });
}

// ---------- Trade Modal ----------
function openTrade(type, stockId, symbol) {
  pendingTrade = { type, stockId, symbol };
  document.getElementById('tradeModalTitle').textContent = type === 'buy' ? `Buy ${symbol}` : `Sell ${symbol}`;
  document.getElementById('tradeModalStock').textContent = `Enter the amount you want to ${type} in ${currentCurrency}.`;
  document.getElementById('tradeAmount').value = '';
  document.getElementById('tradeError').textContent = '';
  document.getElementById('tradeModal').classList.remove('hidden');
}
window.openTrade = openTrade;

document.getElementById('tradeCancelBtn').addEventListener('click', () => {
  document.getElementById('tradeModal').classList.add('hidden');
});

document.getElementById('tradeConfirmBtn').addEventListener('click', async () => {
  const amountEntered = Number(document.getElementById('tradeAmount').value);
  if (!amountEntered || amountEntered <= 0) {
    document.getElementById('tradeError').textContent = 'Enter a valid amount';
    return;
  }
  // Convert entered amount (in selected display currency) back to NGN base
  const rateBackToNgn = 1 / (currentCurrency === 'NGN' ? 1 : (stocksCache[0] ? stocksCache[0].price_display / stocksCache[0].price_ngn : 1));
  const amountNgn = currentCurrency === 'NGN' ? amountEntered : amountEntered * rateBackToNgn;

  const endpoint = pendingTrade.type === 'buy' ? '/api/trade/buy' : '/api/trade/sell';
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ stockId: pendingTrade.stockId, amountNgn })
  });
  const data = await res.json();
  if (!res.ok) {
    document.getElementById('tradeError').textContent = data.error;
    return;
  }
  document.getElementById('tradeModal').classList.add('hidden');
  refreshAll();
});

// ---------- Refresh loop ----------
function refreshAll() {
  loadTicker();
  loadWallet();
  loadPortfolio();
  loadTransactions();
}

refreshAll();
setInterval(refreshAll, 5000);
