import cors from 'cors';
import {
  crossOriginResourcePolicy,
  referrerPolicy,
  strictTransportSecurity,
  xContentTypeOptions,
  xFrameOptions,
} from 'helmet';
import { rateLimit } from 'express-rate-limit';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { toNodeHandler } from 'better-auth/node';
import { ensureMongoose } from './config/db.ts';
import { env } from './config/env.ts';
import { auth } from './lib/auth.ts';
import { AppError, sendError } from './lib/http-error.ts';
import router from './routes/index.ts';

const app: Express = express();

// The API runs behind a proxy (Render / Vercel); needed for correct client IPs.
app.set('trust proxy', env.trustProxyHops);
app.disable('x-powered-by');
// Security headers (named helmet middlewares: they type-check under both ESM and CommonJS builds).
app.use(xContentTypeOptions());
app.use(xFrameOptions({ action: 'deny' }));
app.use(referrerPolicy({ policy: 'no-referrer' }));
app.use(strictTransportSecurity({ maxAge: 15552000, includeSubDomains: true }));
app.use(crossOriginResourcePolicy({ policy: 'cross-origin' }));

// Public AI endpoint: protect the Gemini quota (per-IP and overall caps).
const chatPerIpLimiter = rateLimit({
  windowMs: 60_000,
  limit: 12,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: { code: 'RATE_LIMITED', message: 'Too many messages. Please wait a minute and try again.' } },
});
const chatGlobalLimiter = rateLimit({
  windowMs: 60_000,
  limit: 60,
  standardHeaders: false,
  legacyHeaders: false,
  keyGenerator: () => 'global',
  validate: { keyGeneratorIpFallback: false },
  message: { error: { code: 'RATE_LIMITED', message: 'The assistant is busy right now. Please try again shortly.' } },
});

app.use(
  cors({
    origin: env.trustedOrigins,
    credentials: true,
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.all('/api/auth/{*any}', toNodeHandler(auth));

// Stripe webhook needs the raw body for signature verification (must come before express.json)
app.use('/api/v1/payments/webhook', express.raw({ type: 'application/json' }));
app.use(express.urlencoded({ extended: true }));
app.use(express.json({ limit: '5mb' }));

app.use('/api/v1/chat', chatPerIpLimiter, chatGlobalLimiter);
// Serverless hosts (Vercel) never run server.ts, so connect Mongoose on demand.
app.use('/api/v1', async (_req: Request, _res: Response, next: NextFunction) => {
  try {
    await ensureMongoose();
    next();
  } catch (error) {
    next(error);
  }
});

app.use('/api/v1', router);

app.get('/', (_req: Request, res: Response) => {
  res.json({ name: 'TerraLoop API', status: 'running' });
});

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof AppError) {
    sendError(res, err.status, err.code, err.message, err.details);
    return;
  }
  console.error('Unhandled error:', err);
  sendError(res, 500, 'INTERNAL_ERROR', 'An unexpected error occurred.');
});

export default app;
