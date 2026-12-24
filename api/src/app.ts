import cors from 'cors';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { toNodeHandler } from 'better-auth/node';
import { ensureMongoose } from './config/db.ts';
import { env } from './config/env.ts';
import { auth } from './lib/auth.ts';
import { AppError, sendError } from './lib/http-error.ts';
import router from './routes/index.ts';

const app: Express = express();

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
