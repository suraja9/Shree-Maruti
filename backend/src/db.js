import mongoose from 'mongoose';

const DEFAULT_DB_NAME = 'Shreemaruti';
let lastDbError = '';

export async function connectDatabase() {
  const uri = (process.env.MONGODB_URI || '').trim();
  const dbName = (process.env.MONGODB_DB_NAME || DEFAULT_DB_NAME).trim();

  if (!uri) {
    lastDbError = 'MONGODB_URI is not configured in environment.';
    console.warn(`[DB] ${lastDbError}`);
    return false;
  }

  try {
    await mongoose.connect(uri, {
      dbName,
      serverSelectionTimeoutMS: 8000,
    });
    lastDbError = '';
    console.log(
      `[DB] MongoDB connected -> database "${mongoose.connection.name}" @ ${mongoose.connection.host}`
    );
    return true;
  } catch (err) {
    lastDbError = err?.message || 'MongoDB connection failed.';
    console.error(`[DB] MongoDB connection error: ${lastDbError}`);
    return false;
  }
}

export function getDatabaseStatus() {
  const dbName = (process.env.MONGODB_DB_NAME || DEFAULT_DB_NAME).trim();
  const readyState = mongoose.connection.readyState;
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };

  return {
    configured: Boolean((process.env.MONGODB_URI || '').trim()),
    connected: readyState === 1,
    state: states[readyState] || 'unknown',
    name: mongoose.connection.name || dbName,
    host: mongoose.connection.host || null,
    error: lastDbError || null,
  };
}
