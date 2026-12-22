
import cors from 'cors';
import express, { type ErrorRequestHandler } from 'express';
import helmet from 'helmet';
import { env } from './config/env.js';
import { healthRouter } from './routes/health.routes.js';
import { feedingRouter } from './routes/feeding.routes.js';
import { careEventRouter } from './routes/care-event.routes.js';
import { babyRouter } from './routes/baby.routes.js';
import { authRouter } from './routes/auth.routes.js';
import { userRouter } from './routes/user.routes.js';
import { familySharingRouter } from './routes/family-sharing.routes.js';

export const app = express();

app.disable('x-powered-by');

app.use(helmet());

app.use(
  cors({
    origin: env.CLIENT_ORIGIN,
  }),
);

app.use(express.json({ limit: '1mb' }));

// API request logging
app.use((req, res, next) => {
  const startedAt = Date.now();

  console.log(`[API] -> ${req.method} ${req.path}`);

  res.on('finish', () => {
    const duration = Date.now() - startedAt;

    console.log(
      `[API] <- ${req.method} ${req.path} | ${res.statusCode} | ${duration}ms`,
    );
  });

  next();
});

app.use('/api/v1/health', healthRouter);
app.use('/api/v1/feedings', feedingRouter);
app.use('/api/v1/care-events', careEventRouter);
app.use('/api/v1/babies', babyRouter);
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/users', userRouter);
app.use('/api/v1/family', familySharingRouter);

// Handle unknown routes.
app.use((_req, res) => {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'The requested resource was not found.',
    },
  });
});

// Central error handler.
const errorHandler: ErrorRequestHandler = (
  error,
  _req,
  res,
  _next,
) => {
  console.error('[API ERROR]', error);

  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred.',
    },
  });
};

app.use(errorHandler);
