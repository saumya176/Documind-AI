import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import compression from 'compression';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import authRoutes from './routes/authRoutes.js';
import pdfRoutes from './routes/pdfRoutes.js';
import conversationRoutes from './routes/conversationRoutes.js';
import dashboardRoutes from './routes/dashboardRoutes.js';
import researchRoutes from './routes/researchRoutes.js';
import lessonRoutes from './routes/lessonRoutes.js';

dotenv.config();

const isProduction = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT || 5000);
const HOST = '0.0.0.0';
const MONGO_URI = process.env.MONGO_URI || process.env.MONGODB_URI;

const validateEnvironment = () => {
  const missing = [];
  if (!process.env.JWT_SECRET) missing.push('JWT_SECRET');
  if (!process.env.GEMINI_API_KEY) missing.push('GEMINI_API_KEY');
  if (isProduction && !MONGO_URI) missing.push('MONGO_URI');

  if (missing.length > 0) {
    const msg = `[Startup] Missing required environment variable(s): ${missing.join(', ')}`;
    if (isProduction) {
      console.error(msg);
      process.exit(1);
    } else {
      console.warn(msg);
    }
  }
};

const normalizeOrigin = (url = '') => url.trim().replace(/\/+$/, '');

const buildAllowedOrigins = () => {
  const configured = [
    process.env.FRONTEND_URL,
    ...(process.env.CORS_ORIGINS ? process.env.CORS_ORIGINS.split(',') : []),
  ]
    .filter(Boolean)
    .map(normalizeOrigin);

  if (!isProduction) {
    configured.push(
      'http://localhost:4173',
      'http://127.0.0.1:4173',
      'http://localhost:5173',
      'http://127.0.0.1:5173',
      'http://localhost:3000'
    );
  }

  return new Set(configured);
};

const allowedOrigins = buildAllowedOrigins();

const app = express();

// Trust Render / reverse-proxy headers so rate limiting & client IPs work accurately
app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests without Origin header (curl, server health checks, mobile apps)
      if (!origin) return callback(null, true);
      const normalized = normalizeOrigin(origin);
      if (allowedOrigins.has(normalized)) {
        return callback(null, true);
      }
      if (!isProduction && allowedOrigins.size === 0) {
        return callback(null, true);
      }
      return callback(Object.assign(new Error(`Origin ${origin} not allowed by CORS`), { status: 403 }));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Job-Id'],
    exposedHeaders: ['Content-Disposition', 'X-Export-Id'],
  })
);

app.use(
  compression({
    filter: (req, res) => {
      if (req.headers.accept?.includes('text/event-stream') || req.path.includes('/progress/')) {
        return false;
      }
      return compression.filter(req, res);
    },
  })
);
app.use(morgan(isProduction ? 'combined' : 'dev'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));
app.use(cookieParser());

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.RATE_LIMIT_MAX || 300),
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many requests from this IP, please try again later.' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.AUTH_RATE_LIMIT_MAX || 30),
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many authentication attempts, please try again later.' },
});

app.use('/api', apiLimiter);
app.use('/api/auth/login', authLimiter);
app.use('/api/auth/register', authLimiter);

// Health check endpoints for Render and monitoring
const healthHandler = (_req, res) => {
  const dbReady = mongoose.connection.readyState === 1;
  const payload = {
    ok: dbReady,
    status: dbReady ? 'healthy' : 'degraded',
    database: dbReady ? 'connected' : 'disconnected',
    uptime: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  };
  return res.status(dbReady ? 200 : 503).json(payload);
};

app.get('/health', healthHandler);
app.get('/api/health', healthHandler);

app.use('/api/auth', authRoutes);
app.use('/api/pdf', pdfRoutes);
app.use('/api/conversations', conversationRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/research', researchRoutes);
app.use('/api/lessons', lessonRoutes);

// 404 handler for unknown API routes
app.use('/api/*', (_req, res) => {
  res.status(404).json({ message: 'API endpoint not found' });
});

// Global error handler
app.use((err, _req, res, _next) => {
  const status = err.status || err.statusCode || (err.type === 'entity.too.large' ? 413 : 500);
  if (status >= 500) {
    console.error('[Server Error]', err.stack || err.message);
  }
  const message =
    status === 413
      ? 'Request payload exceeds size limit'
      : status < 500 || !isProduction
      ? err.message || 'Server error'
      : 'Internal server error';
  res.status(status).json({ message });
});

mongoose.connection.on('error', (err) => {
  console.error('[MongoDB] Connection error:', err.message);
});

mongoose.connection.on('disconnected', () => {
  console.warn('[MongoDB] Disconnected from database');
});

mongoose.connection.on('reconnected', () => {
  console.log('[MongoDB] Reconnected to database');
});

let server = null;

const startServer = async () => {
  validateEnvironment();

  const uri = MONGO_URI || 'mongodb://127.0.0.1:27017/pdf-chatbot';
  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
    });
    console.log('MongoDB connected');

    server = app.listen(PORT, HOST, () => {
      console.log(`Server running on http://${HOST}:${PORT} (${process.env.NODE_ENV || 'development'})`);
    });
  } catch (error) {
    console.error('Server startup error:', error.message);
    process.exit(1);
  }
};

const shutdown = async (signal) => {
  console.log(`[Shutdown] Received ${signal}, closing server...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.disconnect().catch(() => {});
  process.exit(0);
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

// Prevent unhandled promise rejections (e.g. transient API errors) from crashing the process
process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Rejection:', reason?.message || reason);
});

process.on('uncaughtException', (error) => {
  console.error('Uncaught Exception:', error.message);
});

startServer();
