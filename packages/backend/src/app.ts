import express from 'express';
import cors from 'cors';
import healthRoutes from './routes/health.js';
import servicesRoutes from './routes/services.js';
import deployRoutes from './routes/deploy.js';

export function createApp(): express.Express {
  const app = express();

  const corsOrigins = process.env.CORS_ORIGINS;
  if (corsOrigins) {
    app.use(cors({ origin: corsOrigins.split(',').map((o) => o.trim()) }));
  } else {
    app.use(cors());
  }
  app.use(express.json({ limit: '1mb' }));

  app.use('/api', healthRoutes);
  app.use('/api', servicesRoutes);
  app.use('/api', deployRoutes);

  return app;
}
