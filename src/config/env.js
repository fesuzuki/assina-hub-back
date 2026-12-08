require("dotenv").config();

const isProduction = process.env.NODE_ENV === "production";

const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  isProduction,
  port: Number.parseInt(process.env.PORT, 10) || 3001,
  mongodbUri: process.env.MONGODB_URI || "",
  jwtSecret:
    process.env.JWT_SECRET ||
    (isProduction ? "" : "assinahub-dev-secret-change-in-production"),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || "30d",
  corsOrigin: process.env.CORS_ORIGIN || "*",
  seedDemoUser: process.env.SEED_DEMO_USER === "true",
};

function validateEnv() {
  const missing = [];
  if (!env.mongodbUri) {
    missing.push("MONGODB_URI");
  }
  if (!env.jwtSecret) {
    missing.push("JWT_SECRET");
  }
  if (missing.length > 0) {
    throw new Error(
      `Variáveis de ambiente obrigatórias ausentes: ${missing.join(", ")}`
    );
  }
}

module.exports = { env, validateEnv };
