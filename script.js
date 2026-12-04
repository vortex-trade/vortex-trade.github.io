const state = {
  balance: 14469574,
  gems: 25,
  activeCoin: 'SHT',
  coins: {
    SHT: {
      name: 'ScamHypeToken',
      price: 3646,
      volatility: 0.14,
      owned: 0,
      avgBuyPrice: 0,
      capacity: 1000,
      upgradeCost: 500000,
      candles: []
    },
    ETH: {
      name: 'Ethereum',
      price: 245000,
      volatility: 0.05,
      owned: 0,
      avgBuyPrice: 0,
      capacity: 50,
      upgradeCost: 2000000,
      candles: []
    },
    BTC: {
      name: 'Bitcoin',
      price: 6850000,
      volatility: 0.03,
      owned: 0,
      avgBuyPrice: 0,
      capacity: 10,
      upgradeCost: 15000000,
      candles: []
    }
  }
};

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
const elLiveFeed = document.getElementById('live-feed');
const elEventStatus = document.getElementById('event-status');

const canvas = document.getElementById('tradeChart');
const ctx = canvas.getContext('2d');

function formatNum(num) {
  return Math.floor(num).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function initCandles() {
  Object.keys(state.coins).forEach(symbol => {
    const coin = state.coins[symbol];
    let current = coin.price * 0.8;
    for (let i = 0; i < 38; i++) {
      const open = current;
      const change = (Math.random() - 0.48) * coin.volatility;
      const close = Math.max(10, open * (1 + change));
      const high = Math.max(open, close) * (1 + Math.random() * (coin.volatility * 0.5));
      const low = Math.min(open, close) * (1 - Math.random() * (coin.volatility * 0.5));
      coin.candles.push({ open, close, high, low });
      current = close;
    }
    coin.price = Math.round(current);
  });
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

  const maxAffordable = Math.min(
    coin.capacity - coin.owned,
    Math.floor(state.balance / coin.price)
  );
  elBuySlider.max = Math.max(1, maxAffordable);
  if (parseInt(elBuySlider.value) > elBuySlider.max) {
    elBuySlider.value = elBuySlider.max;
  }

  elSellSlider.max = Math.max(1, coin.owned);
  if (parseInt(elSellSlider.value) > elSellSlider.max) {
    elSellSlider.value = elSellSlider.max;
  }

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

  const paddingRight = 75;
  const paddingVertical = 28;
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

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
  ctx.fillStyle = '#8b949e';
  ctx.font = '12px sans-serif';
  ctx.lineWidth = 1;

  const gridSteps = 5;
  for (let i = 0; i <= gridSteps; i++) {
    const val = minPrice + (range / gridSteps) * i;
    const y = getY(val);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(chartW, y);
    ctx.stroke();
    ctx.fillText(formatNum(val), chartW + 10, y + 4);
  }

  const stepX = chartW / candles.length;
  const candleW = Math.max(4, stepX * 0.62);

  candles.forEach((c, idx) => {
    const x = idx * stepX + stepX / 2;
    const isBull = c.close >= c.open;
    const color = isBull ? '#2ebd85' : '#f6465d';

    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.moveTo(x, getY(c.high));
    ctx.lineTo(x, getY(c.low));
    ctx.stroke();

    const topY = getY(Math.max(c.open, c.close));
    const botY = getY(Math.min(c.open, c.close));
    const bodyH = Math.max(2, botY - topY);
    ctx.fillRect(x - candleW / 2, topY, candleW, bodyH);
  });

  const lastY = getY(coin.price);
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = 'rgba(240, 242, 245, 0.35)';
  ctx.beginPath();
  ctx.moveTo(0, lastY);
  ctx.lineTo(chartW, lastY);
  ctx.stroke();
  ctx.setLineDash([]);
}

function marketTick() {
  Object.keys(state.coins).forEach(symbol => {
    const coin = state.coins[symbol];
    const open = coin.price;

    const shock = Math.random() < 0.08 ? (Math.random() - 0.45) * 0.35 : 0;
    const change = (Math.random() - 0.49) * coin.volatility + shock;
    const close = Math.max(15, Math.round(open * (1 + change)));

    const high = Math.max(open, close) * (1 + Math.random() * 0.04);
    const low = Math.min(open, close) * (1 - Math.random() * 0.04);

    coin.price = close;
    coin.candles.push({ open, close, high, low });
    if (coin.candles.length > 42) {
      coin.candles.shift();
    }
  });

  updateUI();
  drawChart();
}

document.getElementById('buy-btn').addEventListener('click', () => {
  const coin = state.coins[state.activeCoin];
  const qty = parseInt(elBuySlider.value);
  const cost = qty * coin.price;

  if (qty <= 0 || state.balance < cost || coin.owned + qty > coin.capacity) return;

  const totalCostBefore = coin.owned * coin.avgBuyPrice;
  coin.owned += qty;
  coin.avgBuyPrice = (totalCostBefore + cost) / coin.owned;
  state.balance -= cost;

  addFeedItem('Вы', 'купили', qty, state.activeCoin);
  updateUI();
});

document.getElementById('sell-btn').addEventListener('click', () => {
  const coin = state.coins[state.activeCoin];
  const qty = parseInt(elSellSlider.value);

  if (qty <= 0 || coin.owned < qty) return;

  const revenue = qty * coin.price;
  coin.owned -= qty;
  if (coin.owned === 0) coin.avgBuyPrice = 0;
  state.balance += revenue;

  addFeedItem('Вы', 'продали', qty, state.activeCoin);
  updateUI();
});

elBuySlider.addEventListener('input', updateUI);
elSellSlider.addEventListener('input', updateUI);

document.getElementById('buy-max-btn').addEventListener('click', () => {
  elBuySlider.value = elBuySlider.max;
  updateUI();
});

document.getElementById('sell-max-btn').addEventListener('click', () => {
  elSellSlider.value = elSellSlider.max;
  updateUI();
});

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
    elEventStatus.textContent = `Лимит ${state.activeCoin} увеличен до ${formatNum(coin.capacity)}!`;
    updateUI();
  } else {
    elEventStatus.textContent = `Нужно ₽ ${formatNum(coin.upgradeCost)} для улучшения`;
  }
});

document.getElementById('bonus-btn').addEventListener('click', () => {
  state.balance += 3950000;
  elEventStatus.textContent = 'Начислен бонус +3.950.000 ₽!';
  updateUI();
});

const botNames = ['Артур Сатошин', 'Дамир Дампов', 'Илон Масков', 'Виталик Б.', 'Кирилл Холдер', 'Макс Памп'];
function addFeedItem(name, action, qty, symbol) {
  const item = document.createElement('div');
  item.className = 'feed-item';
  const cls = action.startsWith('купил') ? 'feed-buy' : 'feed-sell';
  item.innerHTML = `${name} <span class="${cls}">${action}</span> ${formatNum(qty)} ${symbol}`;
  elLiveFeed.prepend(item);

  if (elLiveFeed.children.length > 4) {
    elLiveFeed.lastElementChild.remove();
  }
}

setInterval(() => {
  const name = botNames[Math.floor(Math.random() * botNames.length)];
  const coins = ['SHT', 'ETH', 'BTC'];
  const sym = coins[Math.floor(Math.random() * coins.length)];
  const action = Math.random() > 0.45 ? 'купил' : 'продал';
  const qty = sym === 'SHT' ? Math.floor(Math.random() * 2500) + 100 : Math.floor(Math.random() * 15) + 1;
  addFeedItem(name, action, qty, sym);
}, 3200);

window.addEventListener('resize', drawChart);
initCandles();
updateUI();
drawChart();
setInterval(marketTick, 1500);
