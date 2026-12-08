const authService = require("../services/auth.service");

async function register(req, res) {
  const result = await authService.register(req.body);
  res.status(201).json(result);
}

async function login(req, res) {
  const result = await authService.login(req.body);
  res.status(200).json(result);
}

async function me(req, res) {
  res.status(200).json(req.user.toDTO());
}

async function logout(_req, res) {
  // Stateless JWT: client discards the token locally.
  res.status(200).json({ message: "Sessão encerrada com sucesso." });
}

module.exports = { register, login, me, logout };
