
import type { Server } from 'node:http';

import { app } from './app.js';
import { env } from './config/env.js';
import { connectDatabase } from './config/database.js';

let server: Server | undefined;

async function startServer(): Promise<void> {
  try {
    // Connect to MongoDB before starting the API.
    await connectDatabase();

    server = app.listen(env.PORT, () => {
      console.log(`Bubilo API running at http://localhost:${env.PORT}`);
    });
  } catch (error) {
    console.error('Failed to start Bubilo API:', error);
    process.exit(1);
  }
}

function shutdown(signal: string): void {
  console.log(`${signal} received. Shutting down gracefully...`);

  if (!server) {
    process.exit(0);
  }

  server.close(async (error) => {
    if (error) {
      console.error('Server shutdown failed:', error);
      process.exitCode = 1;
    } else {
      console.log('Bubilo API server closed.');
    }

    process.exit();
  });
}

process.once('SIGINT', () => shutdown('SIGINT'));
process.once('SIGTERM', () => shutdown('SIGTERM'));

void startServer();
