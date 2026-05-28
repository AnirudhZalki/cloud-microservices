const express = require('express');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 5002;
const INSTANCE_ID = process.env.INSTANCE_ID || 'catalog-local';
const DB_FILE = path.join(__dirname, 'products.json');

app.use(cors());
app.use(express.json());

// Log requests
app.use((req, res, next) => {
  const timestamp = new Date().toISOString();
  // Cyan styling for Catalog service log
  console.log(`[\x1b[36mCATALOG-SERVICE\x1b[0m] [${INSTANCE_ID}] ${timestamp} | ${req.method} ${req.url}`);
  next();
});

// Middleware to inject Load Balancer instance tracking headers
app.use((req, res, next) => {
  res.setHeader('X-Handled-By', INSTANCE_ID);
  next();
});

// Default Developer Catalog Items
const DEFAULT_PRODUCTS = [
  {
    id: 'prod_1',
    name: 'Cyberpunk Mechanical Keyboard',
    description: 'Hot-swappable mechanical keyboard with custom linear switches and RGB glowing underglow.',
    price: 189.99,
    category: 'Gear',
    stock: 45
  },
  {
    id: 'prod_2',
    name: 'Ultrawide 34" Curved Monitor',
    description: '1440p resolution, 144Hz refresh rate, IPS panel designed for maximum coding workspace productivity.',
    price: 499.99,
    category: 'Displays',
    stock: 12
  },
  {
    id: 'prod_3',
    name: 'ANC Studio Headphones',
    description: 'Active Noise Cancelling over-ear headphones with 40-hour battery life for absolute deep work focus.',
    price: 299.50,
    category: 'Audio',
    stock: 25
  },
  {
    id: 'prod_4',
    name: 'Ergonomic Mesh Task Chair',
    description: 'Advanced lumbar support with highly adjustable armrests and premium breathable cooling mesh.',
    price: 349.00,
    category: 'Furniture',
    stock: 8
  },
  {
    id: 'prod_5',
    name: 'Aluminum 10-in-1 USB-C Dock',
    description: 'Dual 4K HDMI outputs, Gigabit Ethernet, SD card slot, and 100W Power Delivery pass-through.',
    price: 89.99,
    category: 'Accessories',
    stock: 110
  }
];

// Helper to read products
function readProducts() {
  try {
    if (!fs.existsSync(DB_FILE)) {
      fs.writeFileSync(DB_FILE, JSON.stringify(DEFAULT_PRODUCTS, null, 2));
    }
    const data = fs.readFileSync(DB_FILE, 'utf8');
    return JSON.parse(data || '[]');
  } catch (err) {
    console.error('Error reading products:', err);
    return DEFAULT_PRODUCTS;
  }
}

// Health Check
app.get('/api/products/health', (req, res) => {
  res.json({
    status: 'UP',
    service: 'catalog-service',
    instanceId: INSTANCE_ID,
    timestamp: new Date()
  });
});

// Get Products Catalog
app.get('/api/products', (req, res) => {
  const products = readProducts();
  res.json({
    instanceId: INSTANCE_ID,
    productsCount: products.length,
    products: products
  });
});

// Get Single Product details
app.get('/api/products/:id', (req, res) => {
  const products = readProducts();
  const product = products.find(p => p.id === req.params.id);
  if (!product) {
    return res.status(404).json({ error: 'Product not found.' });
  }
  res.json({
    instanceId: INSTANCE_ID,
    product: product
  });
});

app.listen(PORT, () => {
  console.log(`[\x1b[36mCATALOG-SERVICE\x1b[0m] Catalog Service [${INSTANCE_ID}] running on port ${PORT}`);
});
