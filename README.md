# AfriInvestSim — Web-Based Fractional Stock Investment Simulation Platform

## What this is
A simulation platform where users get a virtual ₦100,000 wallet and can buy/sell
fractional shares (by Naira amount, not whole shares) of 10 seeded African
companies across 5 markets (NGX, GSE, NSE, JSE, BRVM). Prices update every 5
seconds to simulate a live market. Values can be displayed in NGN, GHS, KES,
ZAR, or XOF.

## Run it locally

1. Install Node.js from nodejs.org if you haven't already (LTS version).
2. Open a terminal in this folder.
3. Install dependencies:
   ```
   npm install
   ```
4. Seed the database with the 10 stocks (only needs to be run once):
   ```
   npm run seed
   ```
5. Start the server:
   ```
   npm start
   ```
6. Open **http://localhost:3000** in your browser.

## What you should see
- **Landing page**: a scrolling ticker tape of live stock prices at the top,
  and a login/register card.
- **Register** a new account → you're dropped into the dashboard with a
  ₦100,000 starting wallet.
- **Dashboard**: wallet balance card with a "fraction wheel" donut chart
  showing your portfolio allocation, a market table of all 10 stocks with
  Buy/Sell buttons, your portfolio table, and transaction history.
- **Buy**: click Buy next to a stock, enter a Naira amount (e.g. ₦5,000) —
  you don't need to buy a whole share, any amount works.
- **Currency switcher** in the header converts all displayed values to
  GHS/KES/ZAR/XOF (fixed simulated exchange rates, not live FX).
- Prices drift slightly every 5 seconds so the ticker and market table feel
  alive.

## Deploying to Render (free hosting)
1. Push this project to a GitHub repository.
2. Go to render.com, sign up (no credit card needed for the free tier).
3. Click "New +" → "Blueprint" → connect your GitHub repo. Render will read
   `render.yaml` automatically and set everything up.
4. Wait for the build to finish, then open the live URL Render gives you.

**Known limitation**: the free Render tier spins down after 15 minutes of
inactivity, so the first request after idle time takes 30-50 seconds to wake
up. Also, SQLite storage on Render's free tier is ephemeral — data resets on
redeploy. This is fine for a final-year project demo; mention it as a known
limitation in Chapter 4 if asked.

## Project structure
```
afri-invest-sim/
├── server.js          Main Express app + API routes + price simulation loop
├── db.js              SQLite schema (users, stocks, holdings, transactions)
├── seed.js            Seeds the 10 stocks
├── render.yaml         Render deployment blueprint
├── package.json
└── public/
    ├── index.html      Login / register page
    ├── dashboard.html  Main trading dashboard
    ├── css/style.css
    └── js/
        ├── app.js         Login/register logic
        └── dashboard.js   Dashboard logic, trading, fraction wheel
```
