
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

export const app = express();

app.disable('x-powered-by');

app.use(helmet());

app.use(
  cors({
    origin: env.CLIENT_ORIGIN,
  }),
);

app.use(express.json({ limit: '1mb' }));

app.use('/api/v1/health', healthRouter);
app.use('/api/v1/feedings', feedingRouter);
app.use('/api/v1/care-events', careEventRouter);
app.use('/api/v1/babies', babyRouter);
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/users', userRouter);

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
  console.error(error);

  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred.',
    },
  });
};

app.use(errorHandler);
