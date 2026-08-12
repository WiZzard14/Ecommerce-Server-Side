import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import { existsSync } from 'node:fs';
import path from 'node:path';
import helmet from 'helmet';
import morgan from 'morgan';
import { env, isOriginAllowed } from './config/env';
import { errorHandler, notFoundHandler } from './middlewares/error.middleware';
import { apiRouter } from './routes';
import { ApiError } from './utils/ApiError';

export const app = express();

app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(helmet());
app.use(
  cors((req, callback) => {
    const origin = req.headers.origin;
    const forwardedHost = req.headers['x-forwarded-host'];
    const requestHost = Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost || req.headers.host;

    let sameOrigin = !origin;
    if (origin && requestHost) {
      try {
        sameOrigin = new URL(origin).host === requestHost;
      } catch {
        sameOrigin = false;
      }
    }

    if (sameOrigin || isOriginAllowed(origin)) {
      return callback(null, { origin: true, credentials: true });
    }

    return callback(new ApiError(403, 'Origin not allowed by CORS'));
  }),
);
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
app.use(
  '/api',
  rateLimit({
    windowMs: env.RATE_LIMIT_WINDOW_MS,
    limit: env.RATE_LIMIT_MAX,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({ success: false, message: 'Too many requests. Please try again later.' });
    },
  }),
);

app.get('/', (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'Ecommerce API is running',
    data: { health: '/health', api: '/api' },
  });
});

app.get('/health', (_req, res) => {
  res.status(200).json({
    success: true,
    message: 'API is healthy',
    data: { environment: env.NODE_ENV, uptime: process.uptime() },
  });
});

app.use('/api', apiRouter);

const defaultClientDist = path.resolve(process.cwd(), '../client/dist');
const clientDist = env.CLIENT_DIST_PATH ? path.resolve(env.CLIENT_DIST_PATH) : defaultClientDist;
const clientIndex = path.join(clientDist, 'index.html');

if (env.SERVE_CLIENT && existsSync(clientIndex)) {
  app.use(express.static(clientDist));
  app.use((req, res, next) => {
    if (req.method === 'GET' && req.accepts('html') && !req.path.startsWith('/api')) {
      return res.sendFile(clientIndex);
    }
    return next();
  });
}

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
