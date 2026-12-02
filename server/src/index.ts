import { serve } from '@hono/node-server';
import { app } from './app.js';
import { appConfig } from './core/config.js';

const server = serve({ fetch: app.fetch, port: appConfig.PORT }, (info) => {
  console.log(`[baybridge] server listening on http://localhost:${info.port}`);
  console.log(`[baybridge] env=${appConfig.NODE_ENV} mockOAuth=${appConfig.flags.allowMockOAuth}`);
});

function shutdown(signal: string) {
  console.log(`[baybridge] ${signal} received, shutting down`);
  server.close(() => process.exit(0));
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
