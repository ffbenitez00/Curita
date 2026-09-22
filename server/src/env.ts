import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const corsOrigin = process.env.CORS_ORIGIN ?? 'http://localhost:5173';

export const env = {
  port: Number(process.env.PORT ?? 3000),
  corsOrigins: corsOrigin
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  databaseUrl:
    process.env.DATABASE_URL ??
    'postgres://curita:curita@localhost:5432/curita',
};
