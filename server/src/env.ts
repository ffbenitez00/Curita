import dotenv from 'dotenv';

dotenv.config({ quiet: true });

const corsOrigin = process.env.CORS_ORIGIN ?? 'http://localhost:5173';

const jwtSecret = process.env.JWT_SECRET;
if (!jwtSecret && process.env.NODE_ENV === 'production') {
  throw new Error('Falta la variable de entorno JWT_SECRET.');
}

export const env = {
  port: Number(process.env.PORT ?? 3000),
  corsOrigins: corsOrigin
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  databaseUrl:
    process.env.DATABASE_URL ??
    'postgres://curita:curita@localhost:5432/curita',
  jwtSecret: jwtSecret ?? 'curita-dev-secret',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '8h',
};
