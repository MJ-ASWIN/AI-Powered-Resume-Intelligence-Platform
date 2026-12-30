const mongoose = require("mongoose");

async function connectDb() {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is missing. Configure backend/.env.");
  mongoose.set("strictQuery", true);

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 3000 });
    console.log("Connected to MongoDB");
  } catch {
    // Never log connection strings, which may contain credentials.
    if (process.env.NODE_ENV === "production" || process.env.ALLOW_IN_MEMORY_DB !== "true") {
      throw new Error("MongoDB connection failed. Check database configuration and availability.");
    }
    console.warn("Starting explicitly enabled development-only in-memory MongoDB; data is temporary.");
    const { MongoMemoryServer } = require("mongodb-memory-server");
    const mongoServer = await MongoMemoryServer.create();
    await mongoose.connect(mongoServer.getUri());
    console.log("Connected to temporary in-memory MongoDB");
  }
}

module.exports = connectDb;
