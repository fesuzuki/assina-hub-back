const mongoose = require("mongoose");
const { roundCurrency } = require("../domain/validators");
const { SCHEMA_OPTIONS, uuidIdField } = require("./schemaHelpers");

const userSchema = new mongoose.Schema(
  {
    id: uuidIdField(),
    name: {
      type: String,
      trim: true,
      default: null,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    profilePhoto: {
      type: String,
      default: null,
    },
    monthlySavings: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  SCHEMA_OPTIONS
);

userSchema.methods.toDTO = function toDTO() {
  return {
    id: this.id,
    name: this.name ?? null,
    email: this.email ?? null,
    profilePhoto: this.profilePhoto ?? null,
    monthlySavings: roundCurrency(this.monthlySavings),
  };
};

const User = mongoose.model("User", userSchema);

module.exports = { User };
