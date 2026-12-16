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

const { firebaseAuth } = require("../config/firebase");

const BCRYPT_ROUNDS = 10;

function signAccessToken(user) {
  return jwt.sign({ sub: user.id, email: user.email }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

async function authenticateToken(token) {
  let decoded;

  try {
    decoded = await firebaseAuth.verifyIdToken(token);
  } catch (error) {
    // Registre o código, nunca o token nem o cabeçalho Authorization.
    console.warn("[auth] Firebase verifyIdToken:", error?.code ?? "unknown");

    if (error?.code === "auth/id-token-expired") {
      throw new AppError(401, "Sessão expirada. Entre novamente.", "TOKEN_EXPIRED");
    }

    if (
      error?.code === "auth/argument-error" ||
      error?.code === "auth/invalid-argument" ||
      error?.code === "auth/invalid-id-token" ||
      error?.code === "auth/id-token-revoked"
    ) {
      throw new AppError(401, "Token de autenticação inválido.", "INVALID_TOKEN");
    }

    throw new AppError(
      503,
      "Não foi possível validar a sessão agora.",
      "AUTH_VERIFICATION_UNAVAILABLE"
    );
  }

  // // A consulta ao banco fica fora do catch de verificação do token.
  // const user = await User.findOne({ firebaseUid: decoded.uid });

  // if (!user) {
  //   throw new AppError(
  //     403,
  //     "A conta ainda não está vinculada ao AssinaHub.",
  //     "ACCOUNT_NOT_PROVISIONED"
  //   );

  //   return findOrCreateFirebaseUser(decoded)
  // }

  return findOrCreateFirebaseUser(decoded);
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

async function findOrCreateFirebaseUser(decoded) {
  const firebaseUid = decoded.uid;

  const linkedUser = await User.findOne({ firebaseUid });
  if (linkedUser) return linkedUser;

  const email = decoded.email?.trim().toLowerCase();
  if (!email) {
    throw new AppError(
      403,
      "A conta Firebase precisa ter um e-mail.",
      "FIREBASE_EMAIL_REQUIRED"
    );
  }

  try {
    return await User.create({
      firebaseUid,
      email,
      name: typeof decoded.name === "string" ? decoded.name : null,
      profilePhoto: typeof decoded.picture === "string" ? decoded.picture : null,
      monthlySavings: 0,
    });
  } catch (error) {
    if (error?.code !== 11000) throw error;

    const createdUser = await User.findOne({ firebaseUid });
    if (createdUser) return createdUser;

    if (await User.exists({ email })) {
      throw new AppError(
        409,
        "Já existe uma conta com este e-mail. É necessário vinculá-la antes de continuar.",
        "ACCOUNT_LINK_REQUIRED"
      );
    }

    throw error;
  }
}

module.exports = {
  BCRYPT_ROUNDS,
  signAccessToken,
  authenticateToken,
  register,
  login,
};
