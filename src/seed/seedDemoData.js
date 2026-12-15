const bcrypt = require("bcryptjs");
const { User } = require("../models/User");
const { Subscription } = require("../models/Subscription");
const { Activity } = require("../models/Activity");
const { Brand } = require("../models/Brand");
const { BCRYPT_ROUNDS } = require("../services/auth.service");
const { formatRenewalSubtitle } = require("../domain/billing");
const { validateEnv } = require("../config/env");
const { connectDatabase, disconnectDatabase } = require("../config/database");

const DEMO_USER_ID = "demo-user";
const DEMO_EMAIL = "demo@assinahub.com";
const DEMO_PASSWORD = "demo123";
const DEMO_NAME = "Conta demo";
const DEMO_MONTHLY_SAVINGS = 60.0;

const BRAND_CATALOG = [
  { type: "Netflix", symbol: "netflix-logo", tintHex: "red" },
  { type: "HBO Max", symbol: "max-logo", tintHex: "blue" },
  { type: "Spotify", symbol: "spotify-logo", tintHex: "green" },
  { type: "Youtube premium", symbol: "youtube-logo", tintHex: "red" },
  { type: "Figma", symbol: "figma-logo", tintHex: "white" },
  { type: "Adguard", symbol: "adguard-logo", tintHex: "green" },
  { type: "Adobe", symbol: "adobe-logo", tintHex: "red" },
  { type: "Disney+", symbol: "disney-logo", tintHex: "blue" },
];

async function ensureBrands() {
  // Remove documentos e índices (ex.: name_1) do formato antigo name/iconName/color.
  await Brand.deleteMany({ type: { $exists: false } });
  await Brand.syncIndexes();

  const result = await Brand.bulkWrite(
    BRAND_CATALOG.map((brand) => ({
      updateOne: {
        filter: { type: brand.type },
        update: { $set: brand },
        upsert: true,
      },
    }))
  );
  return { inserted: result.upsertedCount, updated: result.modifiedCount };
}

function addDays(baseDate, days) {
  const result = new Date(baseDate);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

function monthDate(baseDate, monthsOffset, dayOfMonth = 10) {
  return new Date(
    Date.UTC(
      baseDate.getUTCFullYear(),
      baseDate.getUTCMonth() + monthsOffset,
      dayOfMonth,
      12,
      0,
      0
    )
  );
}

function buildSampleSubscriptions(referenceDate = new Date()) {
  const specs = [
    ["Spotify", "Individual", 21.9, 6, "entertainment", "spotify"],
    ["Netflix", "Premium", 59.9, 3, "entertainment", "netflix"],
    ["YouTube", "Premium", 24.9, 13, "entertainment", "youtube"],
    ["Figma", "Pro", 55.0, 17, "productivity", "figma"],
    ["iCloud+", "200 GB", 29.9, 20, "other", "icloud"],
  ];

  return specs.map(([name, planName, price, dueOffsetDays, category, brandType]) => ({
    name,
    planName,
    price,
    dueDate: addDays(referenceDate, dueOffsetDays),
    category,
    brand: { type: brandType },
    billingCycle: "monthly",
    isActive: true,
  }));
}

function buildSampleActivities(userId, createdSubscriptions, referenceDate = new Date()) {
  const byName = new Map(createdSubscriptions.map((sub) => [sub.name, sub]));
  const existingKeys = new Set();
  const activities = [];

  function pushForSubscription(name, date) {
    const sub = byName.get(name);
    if (!sub) return;
    const key = `${date.getUTCFullYear()}-${date.getUTCMonth()}-${sub.name}`;
    if (existingKeys.has(key)) return;
    existingKeys.add(key);

    activities.push({
      userId,
      subscriptionId: sub.id,
      title: sub.name,
      subtitle: formatRenewalSubtitle(sub.planName),
      amount: sub.price,
      date,
      brand: sub.brand,
      billingCycle: sub.billingCycle,
    });
  }

  // Matches recent activities from the iOS app's MockSubscriptionService.
  pushForSubscription("Netflix", addDays(referenceDate, -27));
  pushForSubscription("Spotify", addDays(referenceDate, -24));
  pushForSubscription("Figma", addDays(referenceDate, -13));

  const monthlyHistoryPlan = [
    { monthsAgo: 5, names: ["Netflix", "Spotify", "Figma"] },
    { monthsAgo: 4, names: ["Netflix", "Spotify", "Figma", "YouTube"] },
    { monthsAgo: 3, names: ["Netflix", "Spotify", "Figma", "iCloud+"] },
    { monthsAgo: 2, names: ["Netflix", "Spotify", "Figma", "YouTube"] },
    { monthsAgo: 1, names: ["Netflix", "Spotify", "Figma", "YouTube", "iCloud+"] },
  ];

  for (const { monthsAgo, names } of monthlyHistoryPlan) {
    names.forEach((name, idx) => {
      pushForSubscription(name, monthDate(referenceDate, -monthsAgo, 5 + idx * 4));
    });
  }

  return activities;
}

async function ensureDemoData({ reset = false } = {}) {
  await ensureBrands();
  let user = await User.findOne({ email: DEMO_EMAIL });

  if (!user) {
    const passwordHash = await bcrypt.hash(DEMO_PASSWORD, BCRYPT_ROUNDS);
    user = await User.create({
      id: DEMO_USER_ID,
      name: DEMO_NAME,
      email: DEMO_EMAIL,
      passwordHash,
      profilePhoto: null,
      monthlySavings: DEMO_MONTHLY_SAVINGS,
    });
    console.log(`Conta demo criada: ${DEMO_EMAIL} / ${DEMO_PASSWORD}`);
  } else if (!reset) {
    return { seeded: false, userId: user.id };
  } else {
    user.name = DEMO_NAME;
    user.monthlySavings = DEMO_MONTHLY_SAVINGS;
    await user.save();
  }

  const existingSubCount = await Subscription.countDocuments({ userId: user.id });
  if (!reset && existingSubCount > 0) {
    return { seeded: false, userId: user.id };
  }

  await Promise.all([
    Subscription.deleteMany({ userId: user.id }),
    Activity.deleteMany({ userId: user.id }),
  ]);

  const referenceDate = new Date();
  const createdSubscriptions = await Subscription.insertMany(
    buildSampleSubscriptions(referenceDate).map((sub) => ({ ...sub, userId: user.id }))
  );

  const sampleActivities = buildSampleActivities(user.id, createdSubscriptions, referenceDate);
  await Activity.insertMany(sampleActivities);

  console.log(
    `Seed demo aplicado: ${createdSubscriptions.length} assinaturas e ${sampleActivities.length} atividades.`
  );
  return {
    seeded: true,
    userId: user.id,
    subscriptions: createdSubscriptions.length,
    activities: sampleActivities.length,
  };
}

if (require.main === module) {
  const reset = process.argv.includes("--reset");
  (async () => {
    validateEnv();
    await connectDatabase();
    await ensureDemoData({ reset });
    await disconnectDatabase();
    process.exit(0);
  })().catch(async (err) => {
    console.error("Erro ao executar seed:", err);
    await disconnectDatabase();
    process.exit(1);
  });
}

module.exports = { ensureDemoData, ensureBrands, BRAND_CATALOG, DEMO_EMAIL, DEMO_PASSWORD };
