import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import mongoose from 'mongoose';
import os from 'os';
import { connectDatabase, getDatabaseStatus } from './db.js';
import { v1Router } from './routes/v1.js';

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '0.0.0.0';
const IS_PROD = process.env.NODE_ENV === 'production';

app.set('trust proxy', 1);

const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true, limit: '5mb' }));

function getLanAddresses() {
  const interfaces = os.networkInterfaces();
  const addresses = [];
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name] || []) {
      if (iface.family === 'IPv4' && !iface.internal) {
        addresses.push(iface.address);
      }
    }
  }
  return addresses;
}

app.get('/', (_req, res) => {
  res.json({
    ok: true,
    service: 'shree-maruti-backend',
    environment: process.env.NODE_ENV || 'development',
    database: getDatabaseStatus(),
  });
});

app.get('/api/health', (_req, res) => {
  const database = getDatabaseStatus();
  res.json({
    ok: true,
    service: 'shree-maruti-backend',
    environment: process.env.NODE_ENV || 'development',
    database,
    uptimeSeconds: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/v1', v1Router);

app.use((_req, res) => {
  res.status(404).json({ ok: false, error: 'Route not found.' });
});

app.use((err, _req, res, _next) => {
  console.error('[API Error]', err);
  res.status(err.status || 500).json({
    ok: false,
    error: err?.message || 'Internal server error',
  });
});

let httpServer = null;

async function startServer() {
  await connectDatabase();

  httpServer = app.listen(PORT, HOST, () => {
    console.log(
      `[Server] Shree Maruti API listening on port ${PORT} (${process.env.NODE_ENV || 'development'})`
    );
    if (!IS_PROD) {
      const lanIps = getLanAddresses();
      for (const ip of lanIps) {
        console.log(`[Server] LAN URL (Expo Go): http://${ip}:${PORT}`);
      }
    }
  });
}

async function shutdown(signal) {
  console.log(`[Server] Received ${signal}, shutting down gracefully...`);
  if (httpServer) {
    httpServer.close(async () => {
      try {
        await mongoose.connection.close();
      } catch {
        // ignore
      }
      process.exit(0);
    });
  } else {
    process.exit(0);
  }
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

startServer();
