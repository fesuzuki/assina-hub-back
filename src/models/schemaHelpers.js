const crypto = require("crypto");
const mongoose = require("mongoose");
const { ALL_BRAND_TYPES } = require("../domain/brand");

const SCHEMA_OPTIONS = {
  timestamps: true,
  versionKey: false,
};

function uuidIdField() {
  return {
    type: String,
    default: () => crypto.randomUUID(),
    required: true,
    unique: true,
    index: true,
  };
}

const brandSubSchema = new mongoose.Schema(
  {
    type: {
      type: String,
      enum: ALL_BRAND_TYPES,
      required: true,
    },
    symbol: {
      type: String,
      default: undefined,
    },
    tintHex: {
      type: Number,
      min: 0,
      max: 0xffffff,
      default: undefined,
    },
  },
  { _id: false }
);

module.exports = {
  SCHEMA_OPTIONS,
  uuidIdField,
  brandSubSchema,
};
