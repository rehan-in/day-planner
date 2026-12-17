// config/db.js
const mongoose = require('mongoose');

let cached = globalThis.__mongooseCache;
if (!cached) {
  cached = globalThis.__mongooseCache = { conn: null, promise: null };
}

const connectDB = async () => {
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  const primaryUri = process.env.MONGODB_URI || process.env.MONGO_URI;
  const localUri = process.env.LOCAL_MONGO_URI || 'mongodb://127.0.0.1:27017/dayplanner';
  const isServerless = Boolean(process.env.VERCEL || process.env.NODE_ENV === 'production');

  if (!cached.promise) {
    cached.promise = (async () => {
      if (primaryUri) {
        try {
          console.log('Attempting primary MongoDB Atlas connection...');
          const conn = await mongoose.connect(primaryUri, {
            serverSelectionTimeoutMS: 5000,
            maxPoolSize: 5,
          });
          console.log(`MongoDB Atlas connected: ${conn.connection.host}`);
          return conn;
        } catch (atlasError) {
          if (isServerless) {
            throw atlasError;
          }
          console.warn(
            'MongoDB Atlas connection unavailable (IP whitelist or network issue):',
            atlasError.message
          );
          console.log('Falling back to local MongoDB instance...');
        }
      } else if (isServerless) {
        throw new Error('MONGODB_URI is not defined in the production environment');
      }

      const localConn = await mongoose.connect(localUri, {
        serverSelectionTimeoutMS: 5000,
      });
      console.log(
        `Local MongoDB connected: ${localConn.connection.host}:${localConn.connection.port}/${localConn.connection.name}`
      );
      return localConn;
    })();
  }

  try {
    cached.conn = await cached.promise;
    return cached.conn;
  } catch (error) {
    cached.promise = null;
    if (!isServerless) {
      console.error('MongoDB connection failed:', error.message);
      console.error(
        'Please make sure MongoDB is running locally on port 27017 or whitelist your IP on MongoDB Atlas.'
      );
      process.exit(1);
    }
    throw error;
  }
};

module.exports = connectDB;
