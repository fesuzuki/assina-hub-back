const subscriptionService = require("../services/subscription.service");

async function listSubscriptions(req, res) {
  const list = await subscriptionService.listSubscriptions(req.user.id, req.query);
  res.status(200).json(list);
}

async function getSubscription(req, res) {
  const subscription = await subscriptionService.getSubscription(req.params.id, req.user.id);
  res.status(200).json(subscription);
}

async function createSubscription(req, res) {
  const subscription = await subscriptionService.createSubscription(req.user.id, req.body);
  res.status(201).json(subscription);
}

async function updateSubscription(req, res) {
  const subscription = await subscriptionService.updateSubscription(
    req.params.id,
    req.user.id,
    req.body
  );
  res.status(200).json(subscription);
}

async function renewSubscription(req, res) {
  const result = await subscriptionService.renewSubscription(req.params.id, req.user.id);
  res.status(200).json(result);
}

async function deleteSubscription(req, res) {
  const result = await subscriptionService.deleteSubscription(req.params.id, req.user.id);
  res.status(200).json(result);
}

module.exports = {
  listSubscriptions,
  getSubscription,
  createSubscription,
  updateSubscription,
  renewSubscription,
  deleteSubscription,
};
