const { env } = require("../config/env");
const { AppError } = require("../domain/errors");

function sendError(res, status, code, message, details) {
  return res.status(status).json({
    error: { code, message, ...(details ? { details } : {}) },
  });
}

function notFoundHandler(req, res) {
  return sendError(res, 404, "NOT_FOUND", `Rota não encontrada: ${req.method} ${req.originalUrl}`);
}

function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return sendError(res, err.statusCode, err.code, err.message, err.details);
  }

  if (err instanceof SyntaxError && err.status === 400 && "body" in err) {
    return sendError(res, 400, "INVALID_JSON", "JSON inválido no corpo da requisição.");
  }

  if (err?.name === "ValidationError") {
    const details = Object.values(err.errors || {}).map((e) => e.message);
    return sendError(res, 400, "VALIDATION_ERROR", "Dados inválidos enviados na requisição.", details);
  }

  if (err?.code === 11000) {
    const fields = Object.keys(err.keyPattern || {}).join(", ") || "único";
    return sendError(res, 409, "CONFLICT", `Registro duplicado para o campo: ${fields}.`);
  }

  console.error("Erro não tratado:", err);
  const message = env.isProduction
    ? "Erro interno no servidor."
    : err?.message || "Erro interno no servidor.";
  return sendError(res, 500, "INTERNAL_SERVER_ERROR", message);
}

module.exports = { notFoundHandler, errorHandler };
