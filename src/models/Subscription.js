const mongoose = require("mongoose");
const { serializeBrand } = require("../domain/brand");
const {
  SUBSCRIPTION_CATEGORIES,
  BILLING_CYCLES,
  roundCurrency,
} = require("../domain/validators");
const { SCHEMA_OPTIONS, uuidIdField, brandSubSchema } = require("./schemaHelpers");

const subscriptionSchema = new mongoose.Schema(
  {
    id: uuidIdField(),
    userId: {
      type: String,
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    planName: {
      type: String,
      required: true,
      trim: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    dueDate: {
      type: Date,
      required: true,
    },
    category: {
      type: String,
      enum: SUBSCRIPTION_CATEGORIES,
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
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  SCHEMA_OPTIONS
);

subscriptionSchema.index({ userId: 1, dueDate: 1 });
subscriptionSchema.index({ userId: 1, isActive: 1 });

subscriptionSchema.methods.toDTO = function toDTO() {
  return {
    id: this.id,
    name: this.name,
    planName: this.planName,
    price: roundCurrency(this.price),
    dueDate: this.dueDate.toISOString(),
    category: this.category,
    brand: serializeBrand(this.brand),
    billingCycle: this.billingCycle || "monthly",
    isActive: Boolean(this.isActive),
  };
};

const Subscription = mongoose.model("Subscription", subscriptionSchema);

module.exports = { Subscription };
