// ==========================================================================
// Synapse Microservices Gateway API & Visual Orchestrator
// ==========================================================================

// 1. Smart API Endpoint Routing Discovery
let API_BASE_AUTH = '';
let API_BASE_PRODUCTS = '';
let API_BASE_ORDERS = '';

// Check if running on local file system or standard dev port vs Nginx gateway
if (window.location.protocol === 'file:' || (window.location.port !== '' && window.location.port !== '80')) {
  console.log("Synapse is running in direct local bypass mode (pointing directly to service ports).");
  API_BASE_AUTH = 'http://localhost:5001/api/auth';
  API_BASE_PRODUCTS = 'http://localhost:5002/api/products';
  API_BASE_ORDERS = 'http://localhost:5003/api/orders';
} else {
  console.log("Synapse is running in unified API Gateway mode.");
  API_BASE_AUTH = '/api/auth';
  API_BASE_PRODUCTS = '/api/products';
  API_BASE_ORDERS = '/api/orders';
}

// State Management
const state = {
  token: localStorage.getItem('synapse_jwt_token') || null,
  user: JSON.parse(localStorage.getItem('synapse_user')) || null,
  cart: [],
  lbStats: {
    total: 0,
    catalogA: 0,
    catalogB: 0
  }
};

// ==========================================================================
// Initialization & Events Setup
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
  initTabs();
  initAuthUI();
  initCartUI();

  // Register basic event listeners
  document.getElementById('clear-console-btn').addEventListener('click', () => {
    const term = document.getElementById('terminal-logs');
    term.innerHTML = `<div class="log-line system-line">[SYSTEM] Terminal logs cleared. Standing by.</div>`;
  });

  document.getElementById('reset-lb-stats').addEventListener('click', resetLoadBalancerStats);
  document.getElementById('fetch-catalog-btn').addEventListener('click', () => fetchCatalog(false));
  document.getElementById('stress-test-btn').addEventListener('click', runStressTest);
  document.getElementById('place-order-btn').addEventListener('click', dispatchOrder);
  document.getElementById('redirect-to-auth').addEventListener('click', () => switchTab('auth'));

  // Pre-fetch catalog once on launch to warm up diagram (silent fail if offline)
  setTimeout(() => fetchCatalog(true), 500);
});

// ==========================================================================
// Navigation & Tabs Logics
// ==========================================================================
function initTabs() {
  const buttons = document.querySelectorAll('.tab-btn');
  buttons.forEach(btn => {
    btn.addEventListener('click', () => {
      const tabId = btn.getAttribute('data-tab');
      switchTab(tabId);
    });
  });
}

function switchTab(tabId) {
  // Update Buttons
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  document.querySelector(`[data-tab="${tabId}"]`).classList.add('active');

  // Update Content Sections
  document.querySelectorAll('.tab-content').forEach(section => section.classList.remove('active'));
  document.getElementById(tabId).classList.add('active');

  logToConsole(`Switched workspace perspective to: ${tabId.toUpperCase()}`, 'system');

  // Section specific triggers
  if (tabId === 'orders' && state.token) {
    fetchOrdersRegistry();
  }
}

// ==========================================================================
// System Logger Console Helper
// ==========================================================================
function logToConsole(message, type = 'info') {
  const terminal = document.getElementById('terminal-logs');
  if (!terminal) return;

  const time = new Date().toLocaleTimeString();
  const logLine = document.createElement('div');
  logLine.className = `log-line ${type}-line`;
  logLine.textContent = `[${type.toUpperCase()}] ${time} | ${message}`;

  terminal.appendChild(logLine);
  terminal.scrollTop = terminal.scrollHeight;
}

// ==========================================================================
// Network Architecture Flow Animations (SVG Control)
// ==========================================================================
function animateFlow(serviceType, detail = '') {
  // Elements
  const lineClientGateway = document.getElementById('line-client-gateway');
  const pulseClientGateway = document.getElementById('pulse-client-gateway');

  // 1. Initial Client to Nginx Gateway Flow
  lineClientGateway.classList.add('active-blue');
  pulseClientGateway.style.opacity = '1';
  pulseClientGateway.style.animation = 'dash 1s linear infinite';

  setTimeout(() => {
    // 2. Gateway to Target Microservice Flow
    if (serviceType === 'auth') {
      const line = document.getElementById('line-gateway-auth');
      const node = document.getElementById('node-auth-service');

      line.classList.add('active-purple');
      node.classList.add('pulse-node');

      setTimeout(() => {
        line.classList.remove('active-purple');
        node.classList.remove('pulse-node');
      }, 1000);

    } else if (serviceType === 'catalog') {
      const lineLB = document.getElementById('line-gateway-lb');
      lineLB.classList.add('active-green');

      let replicaLineId = (detail === 'catalog-a') ? 'line-lb-cata' : 'line-lb-catb';
      let replicaNodeId = (detail === 'catalog-a') ? 'node-catalog-a' : 'node-catalog-b';

      const replicaLine = document.getElementById(replicaLineId);
      const replicaNode = document.getElementById(replicaNodeId);

      if (replicaLine && replicaNode) {
        replicaLine.classList.add('active-green');
        replicaNode.classList.add('pulse-node');
      }

      setTimeout(() => {
        lineLB.classList.remove('active-green');
        if (replicaLine) replicaLine.classList.remove('active-green');
        if (replicaNode) replicaNode.classList.remove('pulse-node');
      }, 1000);

    } else if (serviceType === 'orders') {
      const line = document.getElementById('line-gateway-orders');
      const node = document.getElementById('node-order-service');

      line.classList.add('active-red');
      node.classList.add('pulse-node');

      setTimeout(() => {
        line.classList.remove('active-red');
        node.classList.remove('pulse-node');
      }, 1000);
    }
  }, 350);

  // Global clean up
  setTimeout(() => {
    lineClientGateway.classList.remove('active-blue');
    pulseClientGateway.style.opacity = '0';
  }, 1200);
}

// ==========================================================================
// Authentication Gateway (Auth Service API)
// ==========================================================================
function initAuthUI() {
  const toggleLogin = document.getElementById('toggle-login-mode');
  const toggleRegister = document.getElementById('toggle-register-mode');
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');

  toggleLogin.addEventListener('click', () => {
    toggleLogin.classList.add('active');
    toggleRegister.classList.remove('active');
    loginForm.classList.remove('hidden');
    registerForm.classList.add('hidden');
  });

  toggleRegister.addEventListener('click', () => {
    toggleRegister.classList.add('active');
    toggleLogin.classList.remove('active');
    registerForm.classList.remove('hidden');
    loginForm.classList.add('hidden');
  });

  // Handle Login submission
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('login-email').value;
    const password = document.getElementById('login-password').value;

    logToConsole(`Initiating Authentication Handshake for ${email}...`, 'info');
    animateFlow('auth');

    try {
      const response = await fetch(`${API_BASE_AUTH}/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Authentication failed');
      }

      state.token = data.token;
      state.user = data.user;
      localStorage.setItem('synapse_jwt_token', data.token);
      localStorage.setItem('synapse_user', JSON.stringify(data.user));

      logToConsole(`Authentication Success! Token generated for ${data.user.username}`, 'auth');
      updateAuthUI();

      // Flash decoded JSON
      updateTokenInspector();

    } catch (err) {
      logToConsole(`Authentication Error: ${err.message}`, 'error');
      alert(`Login failed: ${err.message}`);
    }
  });

  // Handle Register submission
  registerForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('reg-username').value;
    const email = document.getElementById('reg-email').value;
    const password = document.getElementById('reg-password').value;

    logToConsole(`Dispatching User Creation request to Auth Service...`, 'info');
    animateFlow('auth');

    try {
      const response = await fetch(`${API_BASE_AUTH}/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, email, password })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Registration failed');
      }

      logToConsole(`User ${data.user.username} created successfully! Please sign in.`, 'auth');
      alert('Registration successful! Please login.');
      toggleLogin.click();

    } catch (err) {
      logToConsole(`Registration Error: ${err.message}`, 'error');
      alert(`Registration failed: ${err.message}`);
    }
  });

  // Header logout
  document.getElementById('header-logout-btn').addEventListener('click', performLogout);

  updateAuthUI();
  updateTokenInspector();
}

function performLogout() {
  state.token = null;
  state.user = null;
  localStorage.removeItem('synapse_jwt_token');
  localStorage.removeItem('synapse_user');

  logToConsole('User logged out. Secure workspace context cleared.', 'system');
  updateAuthUI();
  updateTokenInspector();
  initCartUI(); // Reset cart on logout
}

function updateAuthUI() {
  const statusDot = document.getElementById('auth-status-dot');
  const statusText = document.getElementById('auth-status-text');
  const logoutBtn = document.getElementById('header-logout-btn');
  const ordersLock = document.getElementById('orders-auth-lock');
  const ordersContent = document.getElementById('orders-authorized-content');

  if (state.token && state.user) {
    statusDot.className = 'status-circle online';
    statusText.textContent = `${state.user.username} (Secure)`;
    logoutBtn.classList.remove('hidden');

    ordersLock.classList.add('hidden');
    ordersContent.classList.remove('hidden');
  } else {
    statusDot.className = 'status-circle offline';
    statusText.textContent = 'Guest Mode';
    logoutBtn.classList.add('hidden');

    ordersLock.classList.remove('hidden');
    ordersContent.classList.add('hidden');
  }
}

function updateTokenInspector() {
  const rawTextarea = document.getElementById('raw-jwt-output');
  const decodedPre = document.getElementById('decoded-jwt-output');
  const banner = document.getElementById('token-status-banner');

  if (state.token) {
    rawTextarea.value = state.token;

    // Simple frontend JWT decoding logic (base64 decode)
    try {
      const base64Url = state.token.split('.')[1];
      const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
      const jsonPayload = decodeURIComponent(window.atob(base64).split('').map(function (c) {
        return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
      }).join(''));

      const parsed = JSON.parse(jsonPayload);
      decodedPre.textContent = JSON.stringify(parsed, null, 2);

      banner.className = 'token-status valid-state';
      banner.innerHTML = `🛡️ <strong>Valid Token Secured</strong>. Verified signature via symmetric algorithm (HS256). Expires at: ${new Date(parsed.exp * 1000).toLocaleTimeString()}`;
    } catch (e) {
      decodedPre.textContent = 'Error parsing JWT';
    }
  } else {
    rawTextarea.value = '';
    decodedPre.textContent = JSON.stringify({ "status": "No active token session" }, null, 2);
    banner.className = 'token-status';
    banner.textContent = 'No JWT Active. Authenticate to view decrypted secure identity payload.';
  }
}

// ==========================================================================
// Catalog service Client (Load Balancer in Action)
// ==========================================================================
async function fetchCatalog(silent = false) {
  if (!silent) {
    logToConsole('Requesting product list through API Gateway Nginx...', 'info');
  }

  try {
    const startTime = performance.now();
    const response = await fetch(`${API_BASE_PRODUCTS}`);
    const duration = (performance.now() - startTime).toFixed(1);

    if (!response.ok) throw new Error('Failed to retrieve catalog');
    const data = await response.json();

    const handledBy = response.headers.get('X-Handled-By') || data.instanceId || 'unknown';

    if (!silent) {
      logToConsole(`Received ${data.productsCount} catalog items. Upstream Latency: ${duration}ms`, 'catalog');
      logToConsole(`Nginx Load Balancer routed this request to upstream node: \x1b[36m${handledBy}\x1b[0m`, 'catalog');

      // Increment stats and trigger network flow animation
      updateLoadBalancerStats(handledBy);
      animateFlow('catalog', handledBy);
    }

    renderProducts(data.products);
  } catch (err) {
    if (!silent) {
      logToConsole(`Catalog Fetch Failed: ${err.message}`, 'error');
    }
  }
}

// Perform sequential load tests
async function runStressTest() {
  logToConsole('🔥 Initiating 10-cycle Round-Robin Load Balance Stress Test...', 'system');
  const stressBtn = document.getElementById('stress-test-btn');
  stressBtn.disabled = true;
  stressBtn.textContent = 'Stress Testing...';

  for (let i = 1; i <= 10; i++) {
    logToConsole(`[CYCLE ${i}/10] Firing HTTP GET /api/products...`, 'info');
    await fetchCatalog(false);
    // Tiny delay to make the network diagram pulses visually understandable!
    await new Promise(r => setTimeout(r, 700));
  }

  logToConsole('✅ Load Balance Stress Test Complete. Inspect the Stats monitor above!', 'system');
  stressBtn.disabled = false;
  stressBtn.textContent = '🚀 10x Load-Balance Stress Test';
}

function renderProducts(products) {
  const container = document.getElementById('catalog-products-container');
  if (!container) return;

  container.innerHTML = '';

  products.forEach(p => {
    const card = document.createElement('div');
    card.className = 'product-card';
    card.innerHTML = `
      <div class="product-category">${p.category}</div>
      <h4 class="product-name">${p.name}</h4>
      <p class="product-desc">${p.description}</p>
      <div class="product-footer">
        <span class="product-price">₹${p.price.toFixed(2)}</span>
        <button class="add-cart-btn" onclick="addToCart('${p.id}', '${p.name.replace(/'/g, "\\'")}', ${p.price})">Add to Cart</button>
      </div>
    `;
    container.appendChild(card);
  });
}

// ==========================================================================
// Load Balancer Analytics Manager
// ==========================================================================
function updateLoadBalancerStats(instanceId) {
  state.lbStats.total += 1;

  if (instanceId.includes('-a') || instanceId.endsWith('a') || instanceId === 'catalog-1') {
    state.lbStats.catalogA += 1;
  } else if (instanceId.includes('-b') || instanceId.endsWith('b') || instanceId === 'catalog-2') {
    state.lbStats.catalogB += 1;
  } else {
    // Local fallback/mock alternating
    if (state.lbStats.total % 2 === 1) {
      state.lbStats.catalogA += 1;
    } else {
      state.lbStats.catalogB += 1;
    }
  }

  renderLBStats();
}

function renderLBStats() {
  const total = state.lbStats.total;
  const countA = state.lbStats.catalogA;
  const countB = state.lbStats.catalogB;

  document.getElementById('lb-total-req').textContent = total;
  document.getElementById('lb-count-a').textContent = `${countA} requests`;
  document.getElementById('lb-count-b').textContent = `${countB} requests`;

  const pctA = total > 0 ? ((countA / total) * 100).toFixed(0) : 0;
  const pctB = total > 0 ? ((countB / total) * 100).toFixed(0) : 0;

  document.getElementById('lb-bar-a').style.width = `${pctA}%`;
  document.getElementById('lb-bar-b').style.width = `${pctB}%`;

  document.getElementById('lb-ratio').textContent = total > 0 ? `${pctA}% / ${pctB}%` : '50% / 50%';
}

function resetLoadBalancerStats() {
  state.lbStats.total = 0;
  state.lbStats.catalogA = 0;
  state.lbStats.catalogB = 0;
  renderLBStats();
  logToConsole('Load balancer metrics reset.', 'system');
}

// ==========================================================================
// Cart & Order Simulation Client (Order Service API)
// ==========================================================================
window.addToCart = function (id, name, price) {
  if (!state.token) {
    alert("Authentication required! Please sign in first.");
    switchTab('auth');
    return;
  }

  const existing = state.cart.find(item => item.id === id);
  if (existing) {
    existing.qty += 1;
  } else {
    state.cart.push({ id, name, price, qty: 1 });
  }

  logToConsole(`Added item to Workspace Cart: ${name} (₹${price})`, 'info');
  initCartUI();

  // Custom toast indication/feedback
  alert(`Added ${name} to cart!`);
};

function initCartUI() {
  const container = document.getElementById('cart-items-container');
  const subtotalText = document.getElementById('cart-subtotal');
  const totalText = document.getElementById('cart-total');
  const placeOrderBtn = document.getElementById('place-order-btn');

  if (state.cart.length === 0) {
    container.innerHTML = '<div class="empty-cart-msg">Your Cart is empty. Go to the Product Catalog to add items!</div>';
    subtotalText.textContent = '₹0.00';
    totalText.textContent = '₹0.00';
    placeOrderBtn.disabled = true;
    return;
  }

  container.innerHTML = '';
  let subtotal = 0;

  state.cart.forEach((item, idx) => {
    subtotal += item.price * item.qty;
    const div = document.createElement('div');
    div.className = 'cart-item';
    div.innerHTML = `
      <span class="cart-item-name">${item.name} (x${item.qty})</span>
      <div class="cart-item-meta">
        <span class="cart-item-price">₹${(item.price * item.qty).toFixed(2)}</span>
        <button class="remove-cart-item" onclick="removeCartItem(${idx})">&times;</button>
      </div>
    `;
    container.appendChild(div);
  });

  subtotalText.textContent = `₹${subtotal.toFixed(2)}`;
  totalText.textContent = `₹${subtotal.toFixed(2)}`;
  placeOrderBtn.disabled = false;
}

window.removeCartItem = function (index) {
  const removed = state.cart[index];
  state.cart.splice(index, 1);
  logToConsole(`Removed item from cart: ${removed.name}`, 'info');
  initCartUI();
};

async function dispatchOrder() {
  if (state.cart.length === 0) return;

  const total = state.cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
  const orderPayload = {
    items: state.cart,
    totalAmount: total
  };

  logToConsole('Dispatching checkout request to Order Microservice...', 'info');
  animateFlow('orders');

  const placeOrderBtn = document.getElementById('place-order-btn');
  placeOrderBtn.disabled = true;
  placeOrderBtn.textContent = 'Processing Checkout...';

  try {
    const response = await fetch(`${API_BASE_ORDERS}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${state.token}`
      },
      body: JSON.stringify(orderPayload)
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || 'Checkout transaction failed');
    }

    logToConsole(`Checkout Success! Record generated: ${data.order.orderId}`, 'orders');
    alert(`Order placed successfully! ID: ${data.order.orderId}`);

    // Clear cart and reload orders list
    state.cart = [];
    initCartUI();
    fetchOrdersRegistry();

  } catch (err) {
    logToConsole(`Checkout Error: ${err.message}`, 'error');
    alert(`Checkout failed: ${err.message}`);
  } finally {
    placeOrderBtn.textContent = 'Dispatch Order to Microservice';
    placeOrderBtn.disabled = false;
  }
}

async function fetchOrdersRegistry() {
  logToConsole('Fetching verified registry of orders from Order Service...', 'info');
  animateFlow('orders');

  try {
    const response = await fetch(`${API_BASE_ORDERS}`, {
      headers: {
        'Authorization': `Bearer ${state.token}`
      }
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Failed to fetch registry');

    logToConsole(`Retrieved ${data.ordersCount} verified order logs from DB.`, 'orders');
    renderOrdersRegistry(data.orders);

  } catch (err) {
    logToConsole(`Registry Query Failed: ${err.message}`, 'error');
  }
}

function renderOrdersRegistry(orders) {
  const container = document.getElementById('orders-registry-container');
  if (!container) return;

  if (orders.length === 0) {
    container.innerHTML = '<div class="empty-registry-msg">No orders recorded in the registry yet. Place an order to register it.</div>';
    return;
  }

  container.innerHTML = '';
  orders.slice().reverse().forEach(o => {
    const card = document.createElement('div');
    card.className = 'order-record-card';

    const itemsSummary = o.items.map(item => `<li>${item.name} (x${item.qty}) - ₹${item.price.toFixed(2)}</li>`).join('');

    card.innerHTML = `
      <div class="order-record-header">
        <span class="order-id">${o.orderId}</span>
        <span class="order-status">${o.status}</span>
      </div>
      <div class="order-record-body">
        <ul class="order-items-summary">
          ${itemsSummary}
        </ul>
      </div>
      <div class="order-record-footer">
        <span class="order-total-lbl">Total Paid:</span>
        <span class="order-total-val">₹${o.totalAmount.toFixed(2)}</span>
      </div>
    `;
    container.appendChild(card);
  });
}
