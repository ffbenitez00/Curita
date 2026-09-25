import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';

import { env } from './env.js';
import * as schema from './db/schema/index.js';

export const pool = new pg.Pool({ connectionString: env.databaseUrl });

export const db = drizzle(pool, { schema });

export type Db = typeof db;
export type TransactionExecutor = Parameters<
  Parameters<Db['transaction']>[0]
>[0];
export type Executor = Db | TransactionExecutor;

export function withTransaction<T>(
  fn: (tx: Executor) => Promise<T>,
): Promise<T> {
  return db.transaction(fn);
}
