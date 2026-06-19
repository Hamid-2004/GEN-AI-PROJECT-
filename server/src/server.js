import http from 'http';
import path from 'path';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import { Server as SocketServer } from 'socket.io';

import config from './config/index.js';
import { connectDB } from './config/db.js';
import apiRoutes from './routes/index.js';
import { notFound, errorHandler } from './middleware/error.js';
import { securityHeaders, apiLimiter } from './middleware/security.js';
import { protectUploads } from './middleware/protectUploads.js';
import { initSockets } from './sockets/index.js';
import { initStorage, uploadsRoot } from './services/storage.service.js';
import { ensurePerformanceIndexes } from './db/indexes.js';
import { logger } from './services/logger.service.js';
import { getScaleProfile } from './services/performance.service.js';

async function bootstrap() {
  await connectDB();
  await ensurePerformanceIndexes();
  initStorage();

  const app = express();
  const server = http.createServer(app);

  const corsOrigin = config.allowAnyOrigin || !config.clientOrigins.length ? '*' : config.clientOrigins;
  const scale = getScaleProfile();

  const io = new SocketServer(server, {
    cors: {
      origin: corsOrigin,
      methods: ['GET', 'POST'],
      credentials: !config.allowAnyOrigin,
    },
    maxHttpBufferSize: 1e7,
    pingTimeout: 60000,
    pingInterval: 25000,
    connectTimeout: 45000,
    perMessageDeflate: { threshold: 1024 },
  });

  app.use(securityHeaders);
  app.use(
    cors({
      origin: config.allowAnyOrigin
        ? true
        : (origin, callback) => {
            if (!origin || config.clientOrigins.includes(origin)) {
              callback(null, true);
            } else {
              callback(new Error('CORS policy: origin not allowed'));
            }
          },
      credentials: true,
    })
  );
  app.use(express.json({ limit: '15mb' }));
  app.use(morgan(config.nodeEnv === 'production' ? 'combined' : 'dev'));
  app.use('/api', apiLimiter);

  app.use(
    `/${config.uploadsDir}`,
    protectUploads,
    express.static(uploadsRoot)
  );

  const handlers = initSockets(io);
  app.set('io', io);
  app.set('socketHandlers', handlers);

  app.get('/', (req, res) =>
    res.json({ name: 'Proctoring Admin Server', status: 'running', version: '1.0.0' })
  );
  app.use('/api', apiRoutes);

  app.use(notFound);
  app.use(errorHandler);

  server.listen(config.port, () => {
    logger.info('server', '========================================================');
    logger.info('server', ' AI-Assisted Secure Online Proctoring System - Server');
    logger.info('server', '========================================================');
    logger.info('server', `Running on Port ${config.port} | Scale: ${scale.label}`);
    logger.info('server', ` HTTP/API:   http://localhost:${config.port}/api`);
    logger.info('server', ` Socket.IO:  ws://localhost:${config.port}`);
    logger.info('server', ` Uploads:    http://localhost:${config.port}/${config.uploadsDir}`);
    logger.info('server', '========================================================');
  });

  const shutdown = (signal) => {
    logger.info('server', `${signal} received — shutting down gracefully`);
    io.close(() => {
      server.close(() => {
        logger.info('server', 'Server closed');
        process.exit(0);
      });
    });
    setTimeout(() => process.exit(1), 10000);
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrap().catch((err) => {
  logger.error('server', 'Fatal startup error', err);
  process.exit(1);
});
