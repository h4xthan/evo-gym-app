import mongoose from 'mongoose';
import { config } from '../config.js';

mongoose.set('bufferCommands', false);
mongoose.set('strictQuery', true);
mongoose.set('autoCreate', false);
mongoose.set('autoIndex', false);

export function mongoUp() {
  return mongoose.connection.readyState === 1;
}

export async function connectMongo() {
  try {
    await mongoose.connect(config.mongoUri, {
      serverSelectionTimeoutMS: 3000,
      connectTimeoutMS: 3000,
      bufferCommands: false,
    });
    console.log('[MongoDB] conexión establecida');
    return true;
  } catch (err) {
    console.error('[MongoDB] no disponible:', err.message);
    return false;
  }
}

export function startMongoRetry() {
  const interval = setInterval(async () => {
    if (!mongoUp()) {
      console.log('[MongoDB] reintentando conexión…');
      await connectMongo();
    }
  }, 10_000);
  interval.unref?.();
  mongoose.connection.on('disconnected', () => {
    console.warn('[MongoDB] conexión perdida; los datos no críticos quedan degradados');
  });
  return interval;
}

export { mongoose };
