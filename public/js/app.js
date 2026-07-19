// app.js - handles the login/register page

// Tab switching
document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(btn.dataset.tab + 'Form').classList.add('active');
  });
});

// If already logged in, go straight to dashboard
fetch('/api/session').then(r => r.json()).then(data => {
  if (data.loggedIn) window.location.href = '/dashboard.html';
});

document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('loginUsername').value;
  const password = document.getElementById('loginPassword').value;
  const res = await fetch('/api/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  const data = await res.json();
  if (!res.ok) {
    document.getElementById('loginError').textContent = data.error;
  } else {
    window.location.href = '/dashboard.html';
  }
});

document.getElementById('registerForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const username = document.getElementById('registerUsername').value;
  const password = document.getElementById('registerPassword').value;
  const res = await fetch('/api/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  const data = await res.json();
  if (!res.ok) {
    document.getElementById('registerError').textContent = data.error;
  } else {
    window.location.href = '/dashboard.html';
  }
});

// Ticker tape on the landing page too
async function loadTicker() {
  const res = await fetch('/api/stocks?currency=NGN');
  const stocks = await res.json();
  const ticker = document.getElementById('ticker');
  ticker.innerHTML = stocks.map(s =>
    `${s.symbol} ₦${s.price_ngn.toFixed(2)} &nbsp;&nbsp;•&nbsp;&nbsp; `
  ).join('') + stocks.map(s =>
    `${s.symbol} ₦${s.price_ngn.toFixed(2)} &nbsp;&nbsp;•&nbsp;&nbsp; `
  ).join(''); // duplicate for seamless loop
}
loadTicker();
setInterval(loadTicker, 5000);
