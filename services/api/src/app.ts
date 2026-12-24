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

// Trust only the explicitly configured number of reverse-proxy hops.
// Do not set this to true blindly.
app.set('trust proxy', env.TRUST_PROXY_HOPS);

// Security headers.
app.use(helmet());

// CORS configuration.
app.use(
  cors({
    origin: env.CLIENT_ORIGIN,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
    optionsSuccessStatus: 204,
  }),
);

// Request body size limit.
app.use(
  express.json({
    limit: '1mb',
    strict: true,
  }),
);

// API request logging.
// Never log request bodies, passwords, OTPs, tokens or authorization headers.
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

// API routes.
app.use('/api/v1/health', healthRouter);
app.use('/api/v1/feedings', feedingRouter);
app.use('/api/v1/care-events', careEventRouter);
app.use('/api/v1/babies', babyRouter);
app.use('/api/v1/auth', authRouter);
app.use('/api/v1/users', userRouter);
app.use('/api/v1/family', familySharingRouter);

// Unknown route handler.
app.use((_req, res) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'NOT_FOUND',
      message: 'The requested resource was not found.',
    },
  });
});

// Central error handler.
const errorHandler: ErrorRequestHandler = (
  error: unknown,
  _req,
  res,
  next,
) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  const parserError =
    error && typeof error === 'object'
      ? (error as {
          type?: string;
          name?: string;
        })
      : undefined;

  const errorType = parserError?.type;

  // Invalid JSON.
  if (errorType === 'entity.parse.failed') {
    res.status(400).json({
      success: false,
      error: {
        code: 'INVALID_JSON',
        message: 'The request body contains invalid JSON.',
      },
    });
    return;
  }

  // Request body exceeds the configured size limit.
  if (errorType === 'entity.too.large') {
    res.status(413).json({
      success: false,
      error: {
        code: 'PAYLOAD_TOO_LARGE',
        message: 'The request body is too large.',
      },
    });
    return;
  }

  // Unsupported content encoding or charset.
  if (
    errorType === 'encoding.unsupported' ||
    errorType === 'charset.unsupported'
  ) {
    res.status(415).json({
      success: false,
      error: {
        code: 'UNSUPPORTED_CONTENT_ENCODING',
        message: 'The request content encoding is not supported.',
      },
    });
    return;
  }

  // Aborted request.
  if (errorType === 'request.aborted') {
    res.status(400).json({
      success: false,
      error: {
        code: 'REQUEST_ABORTED',
        message: 'The request was interrupted.',
      },
    });
    return;
  }

  // Do not expose database errors, stack traces, internal paths,
  // environment variables or other sensitive details.
  const errorName =
    error instanceof Error ? error.name : 'UnknownError';

  console.error(`[API ERROR] ${errorName}`);

  res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred.',
    },
  });
};

app.use(errorHandler);