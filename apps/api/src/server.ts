import { serve } from '@hono/node-server';

import { app } from './app';
import { config } from './config';
import { migrate, sql } from './db';
import { catchUpSoon } from './search';

/** Picks up anything queued while Elasticsearch was away. */
const CATCH_UP_EVERY_MS = 15_000;

const ran = await migrate();
if (ran.length) console.log(`Database updated: ${ran.join(', ')}`);
await catchUpSoon();
const timer = setInterval(() => void catchUpSoon(), CATCH_UP_EVERY_MS);

const server = serve({ fetch: app.fetch, port: config.port }, ({ port }) => {
  console.log(`WalkToLet API on http://localhost:${port}`);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    clearInterval(timer);
    server.close(() => void sql.end({ timeout: 5 }).then(() => process.exit(0)));
  });
}
