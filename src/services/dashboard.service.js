const { Subscription } = require("../models/Subscription");
const { Activity } = require("../models/Activity");
const { roundCurrency, parsePositiveInt } = require("../domain/validators");
const {
  daysUntilRenewal,
  buildMonthBuckets,
  formatReminderDetail,
} = require("../domain/billing");

async function getHomeSnapshot(user, { activitiesLimit } = {}) {
  const limit = parsePositiveInt(activitiesLimit, { defaultValue: 20, max: 100 });

  const [subscriptions, activities] = await Promise.all([
    Subscription.find({ userId: user.id }).sort({ dueDate: 1 }),
    Activity.find({ userId: user.id }).sort({ date: -1 }).limit(limit),
  ]);

  return {
    subscriptions: subscriptions.map((sub) => sub.toDTO()),
    recentActivities: activities.map((act) => act.toDTO()),
    monthlySavings: roundCurrency(user.monthlySavings),
  };
}

async function getSpendingHistory(userId, { months } = {}) {
  const resolvedMonths = parsePositiveInt(months, { defaultValue: 6, max: 24 });
  const { buckets, rangeStart, rangeEnd, currentKey } = buildMonthBuckets(resolvedMonths);

  const aggregated = await Activity.aggregate([
    { $match: { userId, date: { $gte: rangeStart, $lt: rangeEnd } } },
    {
      $group: {
        _id: {
          year: { $year: { date: "$date", timezone: "UTC" } },
          month: { $month: { date: "$date", timezone: "UTC" } },
        },
        amount: { $sum: "$amount" },
      },
    },
  ]);

  const totalsByKey = new Map(
    aggregated.map((row) => [`${row._id.year}-${row._id.month}`, roundCurrency(row.amount)])
  );

  // If no activity was recorded in the current month yet, project spending from active subscriptions.
  if (!totalsByKey.get(currentKey)) {
    const activeSubs = await Subscription.find({ userId, isActive: true });
    const activeTotal = roundCurrency(activeSubs.reduce((sum, sub) => sum + sub.price, 0));
    if (activeTotal > 0) {
      totalsByKey.set(currentKey, activeTotal);
    }
  }

  return buckets.map(({ key, date }) => ({
    month: date.toISOString(),
    amount: totalsByKey.get(key) || 0,
  }));
}

async function getReminders(userId, { days } = {}) {
  const daysWindow = parsePositiveInt(days, { defaultValue: 7, max: 90 });
  const activeSubs = await Subscription.find({ userId, isActive: true }).sort({ dueDate: 1 });
  const now = new Date();

  return activeSubs
    .map((sub) => ({ sub, days: daysUntilRenewal(sub.dueDate, now) }))
    .filter((entry) => entry.days <= daysWindow)
    .sort((a, b) => a.days - b.days)
    .map(({ sub, days: remaining }) => ({
      id: sub.id,
      title: `${sub.name} (${sub.planName})`,
      detail: formatReminderDetail(sub.price, remaining),
      daysRemaining: remaining,
    }));
}

module.exports = {
  getHomeSnapshot,
  getSpendingHistory,
  getReminders,
};
