const express = require('express');
const cors = require('cors');
const jwt = require('jsonwebtoken');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5003;
const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-key-change-in-production';
const DB_FILE = path.join(__dirname, 'orders.json');

app.use(cors());
app.use(express.json());

// Log requests
app.use((req, res, next) => {
  const timestamp = new Date().toISOString();
  // Magenta styling for Order service log
  console.log(`[\x1b[35mORDER-SERVICE\x1b[0m] ${timestamp} | ${req.method} ${req.url}`);
  next();
});

// Middleware to authenticate JWT
function authenticateToken(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Access denied. Missing or malformed token.' });
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded; // Contains userId, username, email
    next();
  } catch (err) {
    console.error('JWT Verification failed:', err.message);
    return res.status(403).json({ error: 'Invalid or expired token.' });
  }
}

// Helper to read database
function readDB() {
  try {
    if (!fs.existsSync(DB_FILE)) {
      fs.writeFileSync(DB_FILE, JSON.stringify([]));
    }
    const data = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(data || '[]');
  } catch (err) {
    console.error('Error reading DB:', err);
    return [];
  }
}

// Helper to write database
function writeDB(data) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2));
  } catch (err) {
    console.error('Error writing DB:', err);
  }
}

// Ensure database file exists on startup
readDB();

// Health Check
app.get('/api/orders/health', (req, res) => {
  res.json({ status: 'UP', service: 'order-service', timestamp: new Date() });
});

// Create Order (Requires Auth)
app.post('/api/orders', authenticateToken, (req, res) => {
  try {
    const { items, totalAmount } = req.body;

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'Order must contain at least one item.' });
    }
    if (totalAmount === undefined || typeof totalAmount !== 'number') {
      return res.status(400).json({ error: 'Total amount is required and must be a number.' });
    }

    const orders = readDB();
    const newOrder = {
      orderId: 'ord_' + Math.random().toString(36).substr(2, 9),
      userId: req.user.userId,
      username: req.user.username,
      items,
      totalAmount,
      status: 'Processing',
      createdAt: new Date().toISOString()
    };

    orders.push(newOrder);
    writeDB(orders);

    res.status(201).json({
      message: 'Order created successfully!',
      order: newOrder
    });
  } catch (error) {
    console.error('Order creation error:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

// Retrieve User Orders (Requires Auth)
app.get('/api/orders', authenticateToken, (req, res) => {
  try {
    const orders = readDB();
    const userOrders = orders.filter(o => o.userId === req.user.userId);
    res.json({
      ordersCount: userOrders.length,
      orders: userOrders
    });
  } catch (error) {
    console.error('Retrieve orders error:', error);
    res.status(500).json({ error: 'Internal Server Error' });
  }
});

app.listen(PORT, () => {
  console.log(`[\x1b[35mORDER-SERVICE\x1b[0m] Order Service running on port ${PORT}`);
});
