import cors from 'cors';
import express from 'express';

import { env } from './env.js';

export const app = express();

app.use(cors({ origin: env.corsOrigin }));
app.use(express.json());

app.get('/ping', (_req, res) => {
  res.json({ message: 'pong' });
});
