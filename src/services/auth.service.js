const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const { env } = require("../config/env");
const { User } = require("../models/User");
const { AppError } = require("../domain/errors");
const {
  normalizeEmail,
  validateOptionalString,
  validateOptionalUrl,
} = require("../domain/validators");

const BCRYPT_ROUNDS = 10;

function signAccessToken(user) {
  return jwt.sign({ sub: user.id, email: user.email }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

async function authenticateToken(token) {
  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret);
  } catch {
    throw new AppError(401, "Token de autenticação inválido ou expirado.", "INVALID_TOKEN");
  }

  const user = await User.findOne({ id: payload.sub });
  if (!user) {
    throw new AppError(401, "Usuário não encontrado para este token.", "UNAUTHORIZED");
  }

  return user;
}

async function register({ name, email, password, profilePhoto } = {}) {
  const normalizedEmail = normalizeEmail(email);
  const validatedName = validateOptionalString(name, "name", 100) ?? null;

  if (typeof password !== "string" || password.length < 6) {
    throw new AppError(400, "A senha deve ter pelo menos 6 caracteres.", "INVALID_PASSWORD");
  }

  const validatedPhoto = validateOptionalUrl(profilePhoto, "profilePhoto") ?? null;

  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    throw new AppError(
      409,
      "Já existe uma conta cadastrada com este e-mail.",
      "EMAIL_ALREADY_EXISTS"
    );
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  const user = await User.create({
    name: validatedName,
    email: normalizedEmail,
    passwordHash,
    profilePhoto: validatedPhoto,
    monthlySavings: 0,
  });

  return { token: signAccessToken(user), user: user.toDTO() };
}

async function login({ email, password } = {}) {
  if (typeof email !== "string" || typeof password !== "string" || !password) {
    throw new AppError(400, "Informe e-mail e senha para entrar.", "MISSING_CREDENTIALS");
  }

  const normalizedEmail = email.trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail }).select("+passwordHash");

  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    throw new AppError(401, "E-mail ou senha incorretos.", "INVALID_CREDENTIALS");
  }

  return { token: signAccessToken(user), user: user.toDTO() };
}

module.exports = {
  BCRYPT_ROUNDS,
  signAccessToken,
  authenticateToken,
  register,
  login,
};
