import type { Server } from 'node:http';

import { app } from './app.js';
import { env } from './config/env.js';
import {
  connectDatabase,
  disconnectDatabase,
} from './config/database.js';

let server: Server | undefined;
let shuttingDown = false;

function getErrorName(error: unknown): string {
  return error instanceof Error ? error.name : 'UnknownError';
}

async function startServer(): Promise<void> {
  try {
    await connectDatabase();

    // A shutdown signal may have arrived while MongoDB was connecting.
    if (shuttingDown) {
      await disconnectDatabase();
      return;
    }

    server = app.listen(env.PORT, '0.0.0.0', () => {
      console.log(`Bubilo API running on port ${env.PORT}`);
      console.log(`Environment: ${env.NODE_ENV}`);
      console.log(`Trusted proxy hops: ${env.TRUST_PROXY_HOPS}`);
      console.log(`Local: http://localhost:${env.PORT}`);
    });
  } catch (error) {
    console.error(`[SERVER START ERROR] ${getErrorName(error)}`);

    try {
      await disconnectDatabase();
    } catch {
      console.error('[DATABASE] Failed to disconnect after startup error.');
    }

    process.exitCode = 1;
  }
}

function shutdown(signal: string): void {
  if (shuttingDown) {
    return;
  }

  shuttingDown = true;

  console.log(`${signal} received. Shutting down gracefully...`);

  if (!server) {
    void disconnectDatabase()
      .then(() => {
        process.exitCode = 0;
      })
      .catch(() => {
        console.error('[DATABASE] Shutdown disconnect failed.');
        process.exitCode = 1;
      });

    return;
  }

  server.close((error) => {
    void (async () => {
      if (error) {
        console.error(`[SERVER SHUTDOWN ERROR] ${getErrorName(error)}`);
        process.exitCode = 1;
      }

      try {
        await disconnectDatabase();
      } catch {
        console.error('[DATABASE] Shutdown disconnect failed.');
        process.exitCode = 1;
      }

      if (!error) {
        console.log('Bubilo API server closed.');
      }
    })();
  });

  // Close idle keep-alive connections while active requests finish.
  server.closeIdleConnections();
}

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));

void startServer();