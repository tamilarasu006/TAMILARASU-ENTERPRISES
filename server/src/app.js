require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });

if (!process.env.DATABASE_URL) {
  console.error("⚠️ CRITICAL: DATABASE_URL is missing in .env.");
  process.exit(1);
}

if (!process.env.JWT_SECRET) {
  console.error("⚠️ CRITICAL: JWT_SECRET is missing in .env.");
  process.exit(1);
}

if (!process.env.GOOGLE_CLIENT_ID) {
  console.warn("⚠️ WARNING: GOOGLE_CLIENT_ID is missing or empty in .env. Google Auth will fail.");
}

const fs = require('fs');
const errorResponse = require('./utils/errorResponse');
const express = require('express');
const path = require('path');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const { createServer } = require('http');
const { Server } = require('socket.io');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const prisma = require('./prisma');
const { execSync } = require('child_process');

const app = express();
app.set('trust proxy', 1); // Trust first proxy (Render's load balancer)
const httpServer = createServer(app);

const parseOrigin = (urlStr) => {
  if (!urlStr) return null;
  try {
    const u = new URL(urlStr);
    return `${u.protocol}//${u.host}`;
  } catch {
    return urlStr.replace(/\/$/, '');
  }
};

const configuredOrigins = [
  parseOrigin(process.env.CLIENT_URL),
  parseOrigin(process.env.ADMIN_URL),
  'https://tamilarasu-enterprises-1.onrender.com',
  'http://localhost:5173',
  'http://localhost:5174',
  'http://localhost:5000',
  'http://localhost:3000'
].filter(Boolean);

const isOriginAllowed = (origin) => {
  if (!origin) return true; // allow non-browser requests (Postman, curl, server-to-server)
  const clean = origin.replace(/\/$/, '').toLowerCase();
  if (configuredOrigins.some(allowed => allowed.toLowerCase() === clean)) return true;
  // Allow any deployment domain on Render, Netlify, or Vercel
  if (clean.endsWith('.onrender.com') || clean.endsWith('.netlify.app') || clean.endsWith('.vercel.app')) {
    return true;
  }
  return false;
};

const corsOptions = {
  origin: (origin, callback) => {
    if (isOriginAllowed(origin)) {
      callback(null, true);
    } else {
      console.warn(`[CORS] Blocked request from origin: "${origin}"`);
      callback(null, false);
    }
  },
  credentials: true
};

const io = new Server(httpServer, {
  cors: { 
    origin: (origin, callback) => callback(null, isOriginAllowed(origin)),
    methods: ['GET', 'POST', 'PATCH'],
    credentials: true
  }
});
const socketUtil = require('./utils/socket');
socketUtil.init(io);

// Middleware
app.use(helmet({
  crossOriginResourcePolicy: { policy: "cross-origin" },
  crossOriginOpenerPolicy: false,
  referrerPolicy: { policy: "no-referrer-when-downgrade" },
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https://accounts.google.com", "https://apis.google.com", "https://www.google.com/recaptcha/", "https://www.gstatic.com/recaptcha/"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://cdnjs.cloudflare.com", "https://accounts.google.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "https://cdnjs.cloudflare.com", "data:"],
      imgSrc: ["'self'", "data:", "blob:", "https:"],
      connectSrc: ["'self'", "http://localhost:*", "ws://localhost:*", "wss:", "https:"],
      frameSrc: ["'self'", "https://accounts.google.com", "https://www.google.com/recaptcha/", "https://recaptcha.google.com/recaptcha/"],
    }
  }
}));
app.use(cors(corsOptions));
const crypto = require('crypto');

app.use((req, res, next) => {
  req.id = req.headers['x-request-id'] || crypto.randomUUID();
  res.setHeader('X-Request-ID', req.id);
  next();
});

morgan.token('id', req => req.id);
app.use(express.json({ limit: '10mb' }));
app.use(morgan(process.env.NODE_ENV === 'production' ? ':id :remote-addr - :remote-user [:date[clf]] ":method :url HTTP/:http-version" :status :res[content-length] ":referrer" ":user-agent"' : 'dev'));

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 500 // limit each IP to 500 requests per windowMs
});

// Store socket io instance to be accessible from controllers
app.set('io', io);

// Routes
const authRoutes = require('./routes/auth.routes');
const productRoutes = require('./routes/product.routes');
const orderRoutes = require('./routes/order.routes');
const adminOrderRoutes = require('./routes/adminOrder.routes');
const serviceRoutes = require('./routes/service.routes');
const profileRoutes = require('./routes/profile.routes');
const invoiceRoutes = require('./routes/invoice.routes');
const adminRoutes = require('./routes/admin.routes');
const settingsRoutes = require('./routes/settings.routes');
const contactRoutes = require('./routes/contact.routes');
const quotationRoutes = require('./routes/quotation.routes');
const shipmentRoutes = require('./routes/shipment.routes');
const auditLogRoutes = require('./routes/auditLog.routes');
const adminDashboardRoutes = require('./routes/adminDashboard.routes');
const notificationRoutes = require('./routes/notification.routes');
const farmerRoutes = require('./routes/farmer.routes');
const adminFarmerRoutes = require('./routes/adminFarmer.routes');
const biRoutes = require('./routes/bi.routes');

app.use('/api/', limiter); // Apply limiter only to API routes

app.use('/api/auth', authRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/admin/orders', adminOrderRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/invoices', invoiceRoutes);
app.use('/api/settings', settingsRoutes);
app.use('/api/contact', contactRoutes);
app.use('/api/quotations', quotationRoutes);
app.use('/api/shipments', shipmentRoutes);
app.use('/api/audit-logs', auditLogRoutes);
app.use('/api/dashboard', adminDashboardRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/farmers', farmerRoutes);
app.use('/api/admin/farmers', adminFarmerRoutes);
app.use('/api/bi', biRoutes);

app.get('/health', (req, res) => res.json({ status: 'ok' }));

app.get('/api/test-db', async (req, res) => {
  try {
    const prisma = require('./prisma');
    const result = await prisma.order.findFirst({ include: { invoices: true } });
    res.json({ success: true, result });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message, name: error.name });
  }
});

// Serve static frontend files (Client and Admin) if built
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

const adminDist = path.join(__dirname, '../../admin/dist');
const clientDist = path.join(__dirname, '../../client/dist');

if (fs.existsSync(adminDist)) {
  app.use('/admin', express.static(adminDist));
  app.get(['/admin', /^\/admin\/.*/], (req, res) => {
    res.sendFile(path.join(adminDist, 'index.html'));
  });
}

if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get(/.*/, (req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
} else {
  app.get('/', (req, res) => {
    res.json({
      success: true,
      message: 'TAMILARASU ENTERPRISES API is running.',
      version: '1.0.0'
    });
  });
}

// Global error handler
app.use((err, req, res, next) => {
  console.error(err.stack);
  return errorResponse(res, 500, 'Internal Server Error', err);
});

const PORT = process.env.PORT || 5000;

httpServer.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});

io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token;
    if (!token) return next(new Error('Authentication required'));
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await prisma.user.findUnique({ where: { id: decoded.id } });
    if (!user) return next(new Error('User not found'));
    socket.user = user;
    next();
  } catch (err) {
    next(new Error('Invalid or expired token'));
  }
});

io.on('connection', (socket) => {
  // Everyone joins a room with their own user ID
  socket.join(socket.user.id);
  
  // Admins also join the 'admins' room
  if (socket.user.role === 'ADMIN' || socket.user.role === 'SUPER_ADMIN' || socket.user.role === 'SALES_ADMIN') {
    socket.join('admins');
    console.log('Admin connected:', socket.id, socket.user.email);
  } else {
    console.log('User connected:', socket.id, socket.user.email);
  }
});

// Graceful Shutdown
const gracefulShutdown = () => {
  console.log('[SYSTEM] Starting graceful shutdown...');
  httpServer.close(() => {
    console.log('[SYSTEM] HTTP server closed.');
    prisma.$disconnect().then(() => {
      console.log('[SYSTEM] Database connection closed.');
      process.exit(0);
    });
  });

  // Force close after 10 seconds
  setTimeout(() => {
    console.error('[SYSTEM] Forcing shutdown after timeout.');
    process.exit(1);
  }, 10000);
};

process.on('SIGTERM', gracefulShutdown);
process.on('SIGINT', gracefulShutdown);

module.exports = { app, httpServer };