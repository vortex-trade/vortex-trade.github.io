const STORAGE_USERS = 'vortex_users_v2';
const STORAGE_CURRENT = 'vortex_current_user_v2';
const STORAGE_FEED = 'vortex_real_feed_v2';

let isRegisterMode = false;
let currentUser = null;
let marketInterval = null;

const defaultCoins = () => ({
  SHT: {
    name: 'SilverHypeToken',
    price: 120,
    volatility: 0.14,
    owned: 0,
    avgBuyPrice: 0,
    capacity: 1000,
    upgradeCost: 2500,
    candles: []
  },
  ETH: {
    name: 'Ethereum',
    price: 1500,
    volatility: 0.06,
    owned: 0,
    avgBuyPrice: 0,
    capacity: 50,
    upgradeCost: 10000,
    candles: []
  },
  BTC: {
    name: 'Bitcoin',
    price: 4200,
    volatility: 0.04,
    owned: 0,
    avgBuyPrice: 0,
    capacity: 10,
    upgradeCost: 30000,
    candles: []
  }
});

const state = {
  balance: 5000,
  activeCoin: 'SHT',
  coins: defaultCoins()
};

const authScreen = document.getElementById('auth-screen');
const tabLogin = document.getElementById('tab-login');
const tabRegister = document.getElementById('tab-register');
const authLoginInput = document.getElementById('auth-login');
const authPassInput = document.getElementById('auth-password');
const authError = document.getElementById('auth-error');
const authSubmitBtn = document.getElementById('auth-submit-btn');

const elBalance = document.getElementById('balance-display');
const elAssetName = document.getElementById('asset-name');
const elOwned = document.getElementById('owned-amount');
const elMaxCap = document.getElementById('max-capacity');
const elPortfolioVal = document.getElementById('portfolio-value');
const elBuySlider = document.getElementById('buy-slider');
const elSellSlider = document.getElementById('sell-slider');
const elBuyQty = document.getElementById('buy-qty');
const elSellQty = document.getElementById('sell-qty');
const elBuyTotal = document.getElementById('buy-total-price');
const elSellTotal = document.getElementById('sell-total-price');
const elCapHints = document.querySelectorAll('.cap-hint');
const elLeaderboard = document.getElementById('leaderboard-list');
const elLiveFeed = document.getElementById('live-feed');
const elEventStatus = document.getElementById('event-status');

const canvas = document.getElementById('tradeChart');
const ctx = canvas.getContext('2d');

function formatNum(num) {
  return Math.floor(num).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function getUsers() {
  return JSON.parse(localStorage.getItem(STORAGE_USERS) || '{}');
}

function saveUserProgress() {
  if (!currentUser) return;
  const users = getUsers();
  if (!users[currentUser]) return;
  users[currentUser].balance = state.balance;
  users[currentUser].coins = state.coins;
  localStorage.setItem(STORAGE_USERS, JSON.stringify(users));
  renderLeaderboard();
}

function initCandles() {
  Object.keys(state.coins).forEach(symbol => {
    const coin = state.coins[symbol];
    if (coin.candles && coin.candles.length > 0) return;
    let current = coin.price * 0.85;
    for (let i = 0; i < 34; i++) {
      const open = current;
      const change = (Math.random() - 0.48) * coin.volatility;
      const close = Math.max(10, open * (1 + change));
      const high = Math.max(open, close) * (1 + Math.random() * 0.05);
      const low = Math.min(open, close) * (1 - Math.random() * 0.05);
      coin.candles.push({ open, close, high, low });
      current = close;
    }
    coin.price = Math.round(current);
  });
}

function renderLeaderboard() {
  const users = getUsers();
  const list = Object.keys(users).map(login => {
    const u = users[login];
    let netWorth = u.balance || 0;
    if (u.coins) {
      Object.keys(u.coins).forEach(sym => {
        netWorth += (u.coins[sym].owned || 0) * (u.coins[sym].price || 0);
      });
    }
    return { login, netWorth };
  });

  list.sort((a, b) => b.netWorth - a.netWorth);
  elLeaderboard.innerHTML = '';

  list.slice(0, 10).forEach((player, index) => {
    const row = document.createElement('div');
    row.className = 'leader-row';
    row.innerHTML = `<span>${index + 1}. ${player.login}</span><span class="leader-score">${formatNum(player.netWorth)} ₽</span>`;
    elLeaderboard.appendChild(row);
  });
}

function renderFeed() {
  const feed = JSON.parse(localStorage.getItem(STORAGE_FEED) || '[]');
  elLiveFeed.innerHTML = '';
  feed.forEach(entry => {
    const item = document.createElement('div');
    item.className = 'feed-item';
    const cls = entry.action === 'купил' ? 'feed-buy' : 'feed-sell';
    item.innerHTML = `${entry.user} <span class="${cls}">${entry.action}</span> ${formatNum(entry.qty)} ${entry.symbol}`;
    elLiveFeed.appendChild(item);
  });
}

function pushRealTrade(action, qty, symbol) {
  if (!currentUser) return;
  const feed = JSON.parse(localStorage.getItem(STORAGE_FEED) || '[]');
  feed.unshift({ user: currentUser, action, qty, symbol });
  if (feed.length > 8) feed.pop();
  localStorage.setItem(STORAGE_FEED, JSON.stringify(feed));
  renderFeed();
}

function updateUI() {
  const coin = state.coins[state.activeCoin];
  elBalance.textContent = formatNum(state.balance);
  elAssetName.textContent = coin.name;
  elOwned.textContent = formatNum(coin.owned);
  elMaxCap.textContent = formatNum(coin.capacity);
  elCapHints.forEach(el => (el.textContent = formatNum(coin.capacity)));

  const totalVal = coin.owned * coin.price;
  let profitPercent = 0;
  if (coin.owned > 0 && coin.avgBuyPrice > 0) {
    profitPercent = (((coin.price - coin.avgBuyPrice) / coin.avgBuyPrice) * 100).toFixed(1);
  }
  const sign = profitPercent > 0 ? '+' : '';
  elPortfolioVal.textContent = `${formatNum(totalVal)} (${sign}${profitPercent}%)`;
  elPortfolioVal.style.color = profitPercent > 0 ? '#2ebd85' : profitPercent < 0 ? '#f6465d' : '#f0f2f5';

  const maxAffordable = Math.min(coin.capacity - coin.owned, Math.floor(state.balance / coin.price));
  elBuySlider.max = Math.max(1, maxAffordable);
  if (parseInt(elBuySlider.value) > elBuySlider.max) elBuySlider.value = elBuySlider.max;

  elSellSlider.max = Math.max(1, coin.owned);
  if (parseInt(elSellSlider.value) > elSellSlider.max) elSellSlider.value = elSellSlider.max;

  const buyQty = parseInt(elBuySlider.value);
  const sellQty = parseInt(elSellSlider.value);
  elBuyQty.textContent = formatNum(buyQty);
  elBuyTotal.textContent = formatNum(buyQty * coin.price);
  elSellQty.textContent = formatNum(sellQty);
  elSellTotal.textContent = formatNum(sellQty * coin.price);
}

function drawChart() {
  const rect = canvas.parentElement.getBoundingClientRect();
  canvas.width = rect.width;
  canvas.height = rect.height;
  const coin = state.coins[state.activeCoin];
  const candles = coin.candles;
  if (!candles.length) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const paddingRight = 110;
  const paddingVertical = 32;
  const chartW = canvas.width - paddingRight;
  const chartH = canvas.height - paddingVertical * 2;

  let minPrice = Infinity;
  let maxPrice = -Infinity;
  candles.forEach(c => {
    if (c.low < minPrice) minPrice = c.low;
    if (c.high > maxPrice) maxPrice = c.high;
  });

  const range = maxPrice - minPrice || 1;
  const getY = price => paddingVertical + chartH - ((price - minPrice) / range) * chartH;

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
  ctx.fillStyle = '#8b949e';
  ctx.font = '20px sans-serif';
  ctx.lineWidth = 1;

  for (let i = 0; i <= 4; i++) {
    const val = minPrice + (range / 4) * i;
    const y = getY(val);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(chartW, y);
    ctx.stroke();
    ctx.fillText(formatNum(val), chartW + 12, y + 7);
  }

  const stepX = chartW / candles.length;
  const candleW = Math.max(6, stepX * 0.62);

  candles.forEach((c, idx) => {
    const x = idx * stepX + stepX / 2;
    const color = c.close >= c.open ? '#2ebd85' : '#f6465d';
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(x, getY(c.high));
    ctx.lineTo(x, getY(c.low));
    ctx.stroke();

    const topY = getY(Math.max(c.open, c.close));
    const botY = getY(Math.min(c.open, c.close));
    ctx.fillRect(x - candleW / 2, topY, candleW, Math.max(3, botY - topY));
  });
}

function marketTick() {
  Object.keys(state.coins).forEach(symbol => {
    const coin = state.coins[symbol];
    const open = coin.price;
    const shock = Math.random() < 0.08 ? (Math.random() - 0.45) * 0.3 : 0;
    const change = (Math.random() - 0.49) * coin.volatility + shock;
    const close = Math.max(10, Math.round(open * (1 + change)));
    const high = Math.max(open, close) * (1 + Math.random() * 0.04);
    const low = Math.min(open, close) * (1 - Math.random() * 0.04);

    coin.price = close;
    coin.candles.push({ open, close, high, low });
    if (coin.candles.length > 36) coin.candles.shift();
  });

  saveUserProgress();
  updateUI();
  drawChart();
}

function startSession(login) {
  const users = getUsers();
  currentUser = login;
  localStorage.setItem(STORAGE_CURRENT, login);
  state.balance = users[login].balance;
  state.coins = users[login].coins || defaultCoins();
  initCandles();
  authScreen.classList.add('hidden');
  renderLeaderboard();
  renderFeed();
  updateUI();
  drawChart();
  if (marketInterval) clearInterval(marketInterval);
  marketInterval = setInterval(marketTick, 1600);
}

tabLogin.addEventListener('click', () => {
  isRegisterMode = false;
  tabLogin.classList.add('active');
  tabRegister.classList.remove('active');
  authSubmitBtn.textContent = 'Войти';
  authError.textContent = '';
});

tabRegister.addEventListener('click', () => {
  isRegisterMode = true;
  tabRegister.classList.add('active');
  tabLogin.classList.remove('active');
  authSubmitBtn.textContent = 'Создать аккаунт';
  authError.textContent = '';
});

authSubmitBtn.addEventListener('click', () => {
  const login = authLoginInput.value.trim();
  const pass = authPassInput.value.trim();
  if (login.length < 3 || pass.length < 3) {
    authError.textContent = 'Минимум 3 символа в логине и пароле';
    return;
  }
  const users = getUsers();
  if (isRegisterMode) {
    if (users[login]) {
      authError.textContent = 'Этот логин уже занят';
      return;
    }
    users[login] = { password: pass, balance: 5000, coins: defaultCoins() };
    localStorage.setItem(STORAGE_USERS, JSON.stringify(users));
    startSession(login);
  } else {
    if (!users[login] || users[login].password !== pass) {
      authError.textContent = 'Неверный логин или пароль';
      return;
    }
    startSession(login);
  }
});

document.getElementById('logout-btn').addEventListener('click', () => {
  saveUserProgress();
  localStorage.removeItem(STORAGE_CURRENT);
  clearInterval(marketInterval);
  currentUser = null;
  authLoginInput.value = '';
  authPassInput.value = '';
  authScreen.classList.remove('hidden');
});

document.getElementById('buy-btn').addEventListener('click', () => {
  const coin = state.coins[state.activeCoin];
  const qty = parseInt(elBuySlider.value);
  const cost = qty * coin.price;
  if (qty <= 0 || state.balance < cost || coin.owned + qty > coin.capacity) return;

  const totalBefore = coin.owned * coin.avgBuyPrice;
  coin.owned += qty;
  coin.avgBuyPrice = (totalBefore + cost) / coin.owned;
  state.balance -= cost;

  pushRealTrade('купил', qty, state.activeCoin);
  saveUserProgress();
  updateUI();
});

document.getElementById('sell-btn').addEventListener('click', () => {
  const coin = state.coins[state.activeCoin];
  const qty = parseInt(elSellSlider.value);
  if (qty <= 0 || coin.owned < qty) return;

  coin.owned -= qty;
  if (coin.owned === 0) coin.avgBuyPrice = 0;
  state.balance += qty * coin.price;

  pushRealTrade('продал', qty, state.activeCoin);
  saveUserProgress();
  updateUI();
});

elBuySlider.addEventListener('input', updateUI);
elSellSlider.addEventListener('input', updateUI);
document.getElementById('buy-max-btn').addEventListener('click', () => { elBuySlider.value = elBuySlider.max; updateUI(); });
document.getElementById('sell-max-btn').addEventListener('click', () => { elSellSlider.value = elSellSlider.max; updateUI(); });

document.querySelectorAll('.tab-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    state.activeCoin = btn.dataset.coin;
    updateUI();
    drawChart();
  });
});

document.getElementById('upgrade-cap-btn').addEventListener('click', () => {
  const coin = state.coins[state.activeCoin];
  if (state.balance >= coin.upgradeCost) {
    state.balance -= coin.upgradeCost;
    coin.capacity = Math.round(coin.capacity * 1.5);
    coin.upgradeCost = Math.round(coin.upgradeCost * 1.8);
    elEventStatus.textContent = `Лимит ${state.activeCoin}: ${formatNum(coin.capacity)}`;
    saveUserProgress();
    updateUI();
  } else {
    elEventStatus.textContent = `Нужно ₽ ${formatNum(coin.upgradeCost)}`;
  }
});

window.addEventListener('resize', drawChart);
const savedUser = localStorage.getItem(STORAGE_CURRENT);
if (savedUser && getUsers()[savedUser]) startSession(savedUser);
