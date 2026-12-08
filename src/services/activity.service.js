const { Activity } = require("../models/Activity");
const { AppError } = require("../domain/errors");
const { normalizeBrand } = require("../domain/brand");
const { buildMonthBuckets } = require("../domain/billing");
const {
  parsePositiveInt,
  validateNonEmptyString,
  validateAmount,
  validateDate,
  validateBillingCycle,
} = require("../domain/validators");

async function listActivities(userId, { subscriptionId, months, limit } = {}) {
  const filter = { userId };

  if (subscriptionId) {
    filter.subscriptionId = String(subscriptionId);
  }

  const parsedMonths = parsePositiveInt(months, { defaultValue: null, max: 24 });
  if (parsedMonths) {
    filter.date = { $gte: buildMonthBuckets(parsedMonths).rangeStart };
  }

  const resolvedLimit = parsePositiveInt(limit, { defaultValue: 50, max: 200 });
  const activities = await Activity.find(filter).sort({ date: -1 }).limit(resolvedLimit);
  return activities.map((act) => act.toDTO());
}

async function createActivity(userId, payload = {}) {
  const activity = await Activity.create({
    userId,
    subscriptionId: payload.subscriptionId ? String(payload.subscriptionId) : null,
    title: validateNonEmptyString(payload.title, "title", 100),
    subtitle: validateNonEmptyString(payload.subtitle, "subtitle", 140),
    amount: validateAmount(payload.amount, "amount"),
    date: payload.date ? validateDate(payload.date, "date") : new Date(),
    brand: normalizeBrand(payload.brand),
    billingCycle: validateBillingCycle(payload.billingCycle),
  });

  return activity.toDTO();
}

async function deleteActivity(id, userId) {
  const deleted = await Activity.findOneAndDelete({ id, userId });
  if (!deleted) {
    throw new AppError(404, "Atividade não encontrada.", "ACTIVITY_NOT_FOUND");
  }
  return { deleted: true, id: deleted.id };
}

module.exports = {
  listActivities,
  createActivity,
  deleteActivity,
};
