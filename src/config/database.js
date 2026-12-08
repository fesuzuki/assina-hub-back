const mongoose = require("mongoose");
const { env } = require("./env");

async function connectDatabase(uri = env.mongodbUri) {
  if (!uri) {
    throw new Error("MONGODB_URI não foi configurada.");
  }

  mongoose.set("strictQuery", true);

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10000,
    socketTimeoutMS: 45000,
  });

  console.log(`MongoDB Atlas conectado: ${mongoose.connection.name}`);
  return mongoose.connection;
}

async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

function getDatabaseStatus() {
  const states = {
    0: "disconnected",
    1: "connected",
    2: "connecting",
    3: "disconnecting",
  };
  return states[mongoose.connection.readyState] || "unknown";
}

module.exports = {
  connectDatabase,
  disconnectDatabase,
  getDatabaseStatus,
};
