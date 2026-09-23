import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';

import { env } from './env.js';
import * as schema from './db/schema/index.js';

export const pool = new pg.Pool({ connectionString: env.databaseUrl });

export const db = drizzle(pool, { schema });
