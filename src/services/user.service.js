const {
  validateOptionalString,
  validateOptionalUrl,
  validateAmount,
} = require("../domain/validators");

async function updateProfile(user, { name, profilePhoto, monthlySavings } = {}) {
  if (name !== undefined) {
    user.name = validateOptionalString(name, "name", 100);
  }
  if (profilePhoto !== undefined) {
    user.profilePhoto = validateOptionalUrl(profilePhoto, "profilePhoto");
  }
  if (monthlySavings !== undefined) {
    user.monthlySavings = validateAmount(monthlySavings, "monthlySavings");
  }

  await user.save();
  return user.toDTO();
}

module.exports = { updateProfile };
