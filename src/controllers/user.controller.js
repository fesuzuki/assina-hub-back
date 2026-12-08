const userService = require("../services/user.service");

async function getProfile(req, res) {
  res.status(200).json(req.user.toDTO());
}

async function updateProfile(req, res) {
  const updated = await userService.updateProfile(req.user, req.body);
  res.status(200).json(updated);
}

module.exports = { getProfile, updateProfile };
