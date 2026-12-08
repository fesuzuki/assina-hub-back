const { AppError } = require("../domain/errors");
const { authenticateToken } = require("../services/auth.service");

const BEARER_PREFIX = "Bearer ";

async function requireAuth(req, _res, next) {
  const authHeader = req.headers.authorization;
  const token = authHeader?.startsWith(BEARER_PREFIX)
    ? authHeader.slice(BEARER_PREFIX.length).trim()
    : "";

  if (!token) {
    throw new AppError(401, "Token de autenticação ausente.", "UNAUTHORIZED");
  }

  req.user = await authenticateToken(token);
  next();
}

module.exports = { requireAuth };
