const MS_PER_DAY = 24 * 60 * 60 * 1000;

const brlFormatter = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

function startOfUtcDay(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

// Clamps day-of-month to target month's last day so Jan 31 + 1m -> Feb 28/29 instead of Mar 3.
function calculateNextDueDate(dueDate, billingCycle) {
  const base = new Date(dueDate);
  const monthsToAdd = billingCycle === "yearly" ? 12 : 1;
  const targetMonthIndex = base.getUTCMonth() + monthsToAdd;
  const targetYear = base.getUTCFullYear() + Math.floor(targetMonthIndex / 12);
  const normalizedMonth = ((targetMonthIndex % 12) + 12) % 12;
  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(base.getUTCDate(), lastDayOfTargetMonth);

  return new Date(
    Date.UTC(
      targetYear,
      normalizedMonth,
      clampedDay,
      base.getUTCHours(),
      base.getUTCMinutes(),
      base.getUTCSeconds(),
      base.getUTCMilliseconds()
    )
  );
}

function daysUntilRenewal(dueDate, referenceDate = new Date()) {
  const diffDays = Math.round(
    (startOfUtcDay(dueDate).getTime() - startOfUtcDay(referenceDate).getTime()) / MS_PER_DAY
  );
  return Math.max(0, diffDays);
}

function buildMonthBuckets(months, referenceDate = new Date()) {
  const currentYear = referenceDate.getUTCFullYear();
  const currentMonth = referenceDate.getUTCMonth();
  const buckets = [];

  for (let offset = months - 1; offset >= 0; offset -= 1) {
    const date = new Date(Date.UTC(currentYear, currentMonth - offset, 1));
    const year = date.getUTCFullYear();
    const month = date.getUTCMonth() + 1;
    buckets.push({ key: `${year}-${month}`, date });
  }

  return {
    buckets,
    rangeStart: buckets[0].date,
    rangeEnd: new Date(Date.UTC(currentYear, currentMonth + 1, 1)),
    currentKey: `${currentYear}-${currentMonth + 1}`,
  };
}

function formatBrl(amount) {
  return brlFormatter.format(amount);
}

function formatReminderDetail(price, days) {
  const suffix =
    days === 0
      ? "Vence hoje"
      : days === 1
        ? "Vence em 1 dia"
        : `Vence em ${days} dias`;
  return `${formatBrl(price)} • ${suffix}`;
}

function formatSubscriptionActivitySubtitle(planName, action) {
  return `Plano ${planName} • ${action}`;
}

function formatRenewalSubtitle(planName) {
  return formatSubscriptionActivitySubtitle(planName, "Renovado");
}

module.exports = {
  calculateNextDueDate,
  daysUntilRenewal,
  buildMonthBuckets,
  formatBrl,
  formatReminderDetail,
  formatSubscriptionActivitySubtitle,
  formatRenewalSubtitle,
};
