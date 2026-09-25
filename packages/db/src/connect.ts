import mongoose from 'mongoose';

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

const g = globalThis as unknown as { _mongoose?: MongooseCache };
g._mongoose ??= { conn: null, promise: null };

export async function connectDB(uri?: string): Promise<typeof mongoose> {
  const mongoUri = uri || process.env.MONGODB_URI || 'mongodb://localhost:27017/klyro?replicaSet=rs0&directConnection=true';

  if (g._mongoose?.conn) {
    return g._mongoose.conn;
  }

  if (!g._mongoose?.promise) {
    g._mongoose!.promise = mongoose
      .connect(mongoUri, {
        maxPoolSize: 10,
        bufferCommands: false,
        serverSelectionTimeoutMS: 2000,
      } as any)
      .catch((err) => {
        g._mongoose!.promise = null;
        throw err;
      });
  }

  g._mongoose!.conn = await g._mongoose!.promise;
  return g._mongoose!.conn;
}
