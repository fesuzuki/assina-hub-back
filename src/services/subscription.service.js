const { Subscription } = require("../models/Subscription");
const { Activity } = require("../models/Activity");
const { AppError } = require("../domain/errors");
const { normalizeBrand } = require("../domain/brand");
const { calculateNextDueDate, formatRenewalSubtitle } = require("../domain/billing");
const {
  validateNonEmptyString,
  validateAmount,
  validateDate,
  validateCategory,
  validateBillingCycle,
} = require("../domain/validators");

const UPDATABLE_FIELDS = {
  name: (v) => validateNonEmptyString(v, "name", 80),
  planName: (v) => validateNonEmptyString(v, "planName", 80),
  price: (v) => validateAmount(v, "price"),
  dueDate: (v) => validateDate(v, "dueDate"),
  category: (v) => validateCategory(v),
  brand: (v) => normalizeBrand(v),
  billingCycle: (v) => validateBillingCycle(v),
  isActive: (v) => Boolean(v),
};

async function findOwnedSubscription(id, userId) {
  const subscription = await Subscription.findOne({ id, userId });
  if (!subscription) {
    throw new AppError(404, "Assinatura não encontrada.", "SUBSCRIPTION_NOT_FOUND");
  }
  return subscription;
}

async function listSubscriptions(userId, { isActive, category } = {}) {
  const filter = { userId };
  if (isActive === "true") filter.isActive = true;
  if (isActive === "false") filter.isActive = false;
  if (category) filter.category = validateCategory(category);

  const subscriptions = await Subscription.find(filter).sort({ dueDate: 1 });
  return subscriptions.map((sub) => sub.toDTO());
}

async function getSubscription(id, userId) {
  const subscription = await findOwnedSubscription(id, userId);
  return subscription.toDTO();
}

async function createSubscription(userId, payload = {}) {
  const subscription = await Subscription.create({
    userId,
    name: validateNonEmptyString(payload.name, "name", 80),
    planName: validateNonEmptyString(payload.planName, "planName", 80),
    price: validateAmount(payload.price, "price"),
    dueDate: validateDate(payload.dueDate, "dueDate"),
    category: validateCategory(payload.category),
    brand: normalizeBrand(payload.brand),
    billingCycle: validateBillingCycle(payload.billingCycle),
    isActive: payload.isActive === undefined ? true : Boolean(payload.isActive),
  });

  return subscription.toDTO();
}

async function updateSubscription(id, userId, payload = {}) {
  const subscription = await findOwnedSubscription(id, userId);

  for (const [field, parse] of Object.entries(UPDATABLE_FIELDS)) {
    if (payload[field] !== undefined) {
      subscription[field] = parse(payload[field]);
    }
  }

  await subscription.save();
  return subscription.toDTO();
}

async function renewSubscription(id, userId) {
  const subscription = await findOwnedSubscription(id, userId);

  subscription.dueDate = calculateNextDueDate(subscription.dueDate, subscription.billingCycle);
  subscription.isActive = true;
  await subscription.save();

  const activity = await Activity.create({
    userId,
    subscriptionId: subscription.id,
    title: subscription.name,
    subtitle: formatRenewalSubtitle(subscription.planName),
    amount: subscription.price,
    date: new Date(),
    brand: subscription.brand,
    billingCycle: subscription.billingCycle,
  });

  return {
    subscription: subscription.toDTO(),
    activity: activity.toDTO(),
  };
}

async function deleteSubscription(id, userId) {
  const deleted = await Subscription.findOneAndDelete({ id, userId });
  if (!deleted) {
    throw new AppError(404, "Assinatura não encontrada.", "SUBSCRIPTION_NOT_FOUND");
  }
  return { deleted: true, id: deleted.id };
}

module.exports = {
  listSubscriptions,
  getSubscription,
  createSubscription,
  updateSubscription,
  renewSubscription,
  deleteSubscription,
};
