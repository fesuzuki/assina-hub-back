const { env, validateEnv } = require("./src/config/env");
const { connectDatabase, disconnectDatabase } = require("./src/config/database");
const { createApp } = require("./src/server");
const { ensureDemoData } = require("./src/seed/seedDemoData");

async function start() {
  validateEnv();
  await connectDatabase();

  if (env.seedDemoUser) {
    await ensureDemoData();
  }

  const app = createApp();
  const server = app.listen(env.port, () => {
    console.log(`AssinaHub API rodando na porta ${env.port} (${env.nodeEnv})`);
  });

  // Render recommends 120s timeouts to prevent intermittent 502 responses.
  server.keepAliveTimeout = 120 * 1000;
  server.headersTimeout = 120 * 1000;

  let isShuttingDown = false;
  function shutdown(signal) {
    if (isShuttingDown) return;
    isShuttingDown = true;
    console.log(`Sinal ${signal} recebido. Encerrando servidor...`);
    server.close(async () => {
      await disconnectDatabase();
      process.exit(0);
    });
  }

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));
}

start().catch((err) => {
  console.error("Falha ao iniciar o servidor AssinaHub:", err);
  process.exit(1);
});
