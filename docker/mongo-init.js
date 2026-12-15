// Executado automaticamente pelo container MongoDB na primeira inicialização (volume vazio).
// Popula a base "assinahub" com a conta demo (demo@assinahub.com / demo123), assinaturas e histórico de 6 meses.

const database = db.getSiblingDB("assinahub");

database.users.createIndex({ id: 1 }, { unique: true });
database.users.createIndex({ email: 1 }, { unique: true });
database.subscriptions.createIndex({ id: 1 }, { unique: true });
database.subscriptions.createIndex({ userId: 1, dueDate: 1 });
database.subscriptions.createIndex({ userId: 1, isActive: 1 });
database.activities.createIndex({ id: 1 }, { unique: true });
database.activities.createIndex({ userId: 1, date: -1 });
database.brands.createIndex({ type: 1 }, { unique: true });

database.brands.insertMany([
  { type: "Netflix", symbol: "netflix-logo", tintHex: "red", createdAt: new Date(), updatedAt: new Date() },
  { type: "HBO Max", symbol: "max-logo", tintHex: "blue", createdAt: new Date(), updatedAt: new Date() },
  { type: "Spotify", symbol: "spotify-logo", tintHex: "green", createdAt: new Date(), updatedAt: new Date() },
  { type: "Youtube premium", symbol: "youtube-logo", tintHex: "red", createdAt: new Date(), updatedAt: new Date() },
  { type: "Adguard", symbol: "adguard-logo", tintHex: "green", createdAt: new Date(), updatedAt: new Date() },
  { type: "Adobe", symbol: "adobe-logo", tintHex: "red", createdAt: new Date(), updatedAt: new Date() },
  { type: "Disney+", symbol: "disney-logo", tintHex: "blue", createdAt: new Date(), updatedAt: new Date() },
]);

const DEMO_USER_ID = "demo-user";
const DEMO_EMAIL = "demo@assinahub.com";
// Hash bcrypt (10 rounds) de "demo123"
const DEMO_PASSWORD_HASH =
  "$2b$10$tsEH22TxeAhTeRqk.DtC0OXp9USdK/Fkbn1CHYeBAn6WgBTbd4Kay";

if (!database.users.findOne({ email: DEMO_EMAIL })) {
  const now = new Date();
  const addDays = (days) => {
    const d = new Date(now);
    d.setUTCDate(d.getUTCDate() + days);
    return d;
  };
  const monthDate = (monthsOffset, dayOfMonth) =>
    new Date(
      Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + monthsOffset, dayOfMonth, 12, 0, 0)
    );
  const makeUuid = (n) =>
    `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;

  database.users.insertOne({
    id: DEMO_USER_ID,
    name: "Conta demo",
    email: DEMO_EMAIL,
    passwordHash: DEMO_PASSWORD_HASH,
    profilePhoto: null,
    monthlySavings: 60.0,
    createdAt: now,
    updatedAt: now,
  });

  const subscriptions = [
    {
      id: makeUuid(1),
      userId: DEMO_USER_ID,
      name: "Spotify",
      planName: "Individual",
      price: 21.9,
      dueDate: addDays(6),
      category: "entertainment",
      brand: { type: "spotify" },
      billingCycle: "monthly",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: makeUuid(2),
      userId: DEMO_USER_ID,
      name: "Netflix",
      planName: "Premium",
      price: 59.9,
      dueDate: addDays(3),
      category: "entertainment",
      brand: { type: "netflix" },
      billingCycle: "monthly",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: makeUuid(3),
      userId: DEMO_USER_ID,
      name: "YouTube",
      planName: "Premium",
      price: 24.9,
      dueDate: addDays(13),
      category: "entertainment",
      brand: { type: "youtube" },
      billingCycle: "monthly",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: makeUuid(4),
      userId: DEMO_USER_ID,
      name: "Figma",
      planName: "Pro",
      price: 55.0,
      dueDate: addDays(17),
      category: "productivity",
      brand: { type: "figma" },
      billingCycle: "monthly",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: makeUuid(5),
      userId: DEMO_USER_ID,
      name: "iCloud+",
      planName: "200 GB",
      price: 29.9,
      dueDate: addDays(20),
      category: "other",
      brand: { type: "icloud" },
      billingCycle: "monthly",
      isActive: true,
      createdAt: now,
      updatedAt: now,
    },
  ];

  database.subscriptions.insertMany(subscriptions);

  const byName = Object.fromEntries(subscriptions.map((s) => [s.name, s]));
  const existingKeys = new Set();
  const activities = [];
  let seq = 100;

  const pushActivity = (sub, subtitle, date) => {
    const key = `${date.getUTCFullYear()}-${date.getUTCMonth()}-${sub.name}`;
    if (existingKeys.has(key)) return;
    existingKeys.add(key);
    seq += 1;
    activities.push({
      id: makeUuid(seq),
      userId: DEMO_USER_ID,
      subscriptionId: sub.id,
      title: sub.name,
      subtitle,
      amount: sub.price,
      date,
      brand: sub.brand,
      billingCycle: sub.billingCycle,
      createdAt: now,
      updatedAt: now,
    });
  };

  pushActivity(byName.Netflix, "Plano Premium • Renovado", addDays(-27));
  pushActivity(byName.Spotify, "Plano Individual • Renovado", addDays(-24));
  pushActivity(byName.Figma, "Plano Pro • Renovado", addDays(-13));

  const historyPlan = [
    { monthsAgo: 5, names: ["Netflix", "Spotify", "Figma"] },
    { monthsAgo: 4, names: ["Netflix", "Spotify", "Figma", "YouTube"] },
    { monthsAgo: 3, names: ["Netflix", "Spotify", "Figma", "iCloud+"] },
    { monthsAgo: 2, names: ["Netflix", "Spotify", "Figma", "YouTube"] },
    { monthsAgo: 1, names: ["Netflix", "Spotify", "Figma", "YouTube", "iCloud+"] },
  ];

  historyPlan.forEach(({ monthsAgo, names }) => {
    names.forEach((name, idx) => {
      const sub = byName[name];
      if (!sub) return;
      pushActivity(
        sub,
        `Plano ${sub.planName} • Renovado`,
        monthDate(-monthsAgo, 5 + idx * 4)
      );
    });
  });

  database.activities.insertMany(activities);
  print(
    `[assina-hub] Base de exemplo criada: 1 usuário, ${subscriptions.length} assinaturas, ${activities.length} atividades.`
  );
}
