const mongoose = require("mongoose");
const { serializeBrand } = require("../domain/brand");
const { BILLING_CYCLES, roundCurrency } = require("../domain/validators");
const { SCHEMA_OPTIONS, uuidIdField, brandSubSchema } = require("./schemaHelpers");

const activitySchema = new mongoose.Schema(
  {
    id: uuidIdField(),
    userId: {
      type: String,
      required: true,
      index: true,
    },
    subscriptionId: {
      type: String,
      default: null,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    subtitle: {
      type: String,
      required: true,
      trim: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    date: {
      type: Date,
      required: true,
    },
    brand: {
      type: brandSubSchema,
      required: true,
    },
    billingCycle: {
      type: String,
      enum: BILLING_CYCLES,
      default: "monthly",
    },
  },
  SCHEMA_OPTIONS
);

activitySchema.index({ userId: 1, date: -1 });

activitySchema.methods.toDTO = function toDTO() {
  return {
    id: this.id,
    subscriptionId: this.subscriptionId ?? null,
    title: this.title,
    subtitle: this.subtitle,
    amount: roundCurrency(this.amount),
    date: this.date.toISOString(),
    brand: serializeBrand(this.brand),
    billingCycle: this.billingCycle || "monthly",
  };
};

const Activity = mongoose.model("Activity", activitySchema);

module.exports = { Activity };
