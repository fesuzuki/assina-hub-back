process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "test-jwt-secret-key";
process.env.FIREBASE_PROJECT_ID = process.env.FIREBASE_PROJECT_ID || "test-firebase-project";

const { describe, it, before, after, beforeEach } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

const { createApp } = require("../server");
const { firebaseAuth } = require("../config/firebase");
const { User } = require("../models/User");
const { Subscription } = require("../models/Subscription");
const { Activity } = require("../models/Activity");
const { Brand } = require("../models/Brand");
const { BRAND_CATALOG } = require("../seed/seedDemoData");
const { normalizeBrand, serializeBrand } = require("../domain/brand");
const {
  roundCurrency,
  parsePositiveInt,
  normalizeEmail,
  validateAmount,
  validateCategory,
  validateOptionalUrl,
} = require("../domain/validators");
const {
  calculateNextDueDate,
  daysUntilRenewal,
  buildMonthBuckets,
  formatReminderDetail,
} = require("../domain/billing");

describe("Regras de domínio e validações", () => {
  it("normaliza marcas conhecidas a partir de string ou objeto", () => {
    assert.deepEqual(normalizeBrand("Spotify"), { type: "spotify" });
    assert.deepEqual(normalizeBrand({ type: "netflix" }), { type: "netflix" });
    assert.deepEqual(
      normalizeBrand({ type: "generic", symbol: "star.fill", tintHex: "#FF00AA" }),
      { type: "generic", symbol: "star.fill", tintHex: 0xff00aa }
    );
    assert.deepEqual(serializeBrand({ type: "figma" }), { type: "figma" });
  });

  it("rejeita marca inválida e hex malformado", () => {
    assert.throws(() => normalizeBrand("desconhecida"), /Marca inválida/);
    assert.throws(
      () => normalizeBrand({ type: "generic", symbol: "star", tintHex: 0x1000000 }),
      /tintHex/
    );
    assert.throws(
      () => normalizeBrand({ type: "generic", symbol: "star", tintHex: "#FFZZZZ" }),
      /tintHex/
    );
  });

  it("valida email, valor monetário, categoria, inteiros limitados e URL", () => {
    assert.equal(normalizeEmail("  DEMO@AssinaHub.com "), "demo@assinahub.com");
    assert.throws(() => normalizeEmail("invalido"), /e-mail/i);

    assert.equal(validateAmount(59.905), 59.91);
    assert.throws(() => validateAmount(-10), /maior ou igual a zero/);
    assert.throws(() => validateAmount(""), /maior ou igual a zero/);
    assert.throws(() => validateAmount("   "), /maior ou igual a zero/);

    assert.equal(validateCategory("entertainment"), "entertainment");
    assert.throws(() => validateCategory("games"), /Categoria inválida/);

    assert.equal(parsePositiveInt("500", { defaultValue: 20, max: 100 }), 100);
    assert.equal(parsePositiveInt("-5", { defaultValue: 20, max: 100 }), 20);
    assert.equal(parsePositiveInt("abc", { defaultValue: null, max: 24 }), null);

    assert.equal(validateOptionalUrl("https://example.com/a.png"), "https://example.com/a.png");
    assert.equal(validateOptionalUrl(null), null);
    assert.throws(() => validateOptionalUrl("ftp://example.com/a.png"), /URL/);
  });

  it("calcula próxima data de renovação sem overflow de fim de mês", () => {
    assert.equal(
      calculateNextDueDate("2026-01-31T12:00:00.000Z", "monthly").toISOString(),
      "2026-02-28T12:00:00.000Z"
    );
    assert.equal(
      calculateNextDueDate("2024-02-29T12:00:00.000Z", "yearly").toISOString(),
      "2025-02-28T12:00:00.000Z"
    );
    assert.equal(
      daysUntilRenewal(new Date("2026-05-10T00:00:00Z"), new Date("2026-05-07T23:59:00Z")),
      3
    );
    assert.equal(buildMonthBuckets(6, new Date("2026-06-15T00:00:00Z")).buckets.length, 6);
    assert.match(formatReminderDetail(59.9, 1), /59,90.*Vence em 1 dia$/);
    assert.match(formatReminderDetail(59.9, 0), /59,90.*Vence hoje$/);
  });
});

describe("API HTTP AssinaHub (integração com armazenamento em memória)", () => {
  let server;
  let baseUrl;

  const store = { users: [], subscriptions: [], activities: [], brands: [] };
  const originals = {};

  function matchesFilter(item, filter) {
    return Object.entries(filter).every(([key, value]) => {
      if (key === "date" && value && typeof value === "object" && value.$gte) {
        return item.date >= value.$gte;
      }
      return item[key] === value;
    });
  }

  function withSave(collection, doc) {
    doc.save = async function save() {
      const idx = collection.findIndex((item) => item.id === this.id);
      if (idx >= 0) collection[idx] = this;
      return this;
    };
    return doc;
  }

  function wrapUser(data) {
    return withSave(store.users, {
      ...data,
      toDTO() {
        return {
          id: this.id,
          name: this.name ?? null,
          email: this.email ?? null,
          profilePhoto: this.profilePhoto ?? null,
          monthlySavings: roundCurrency(this.monthlySavings),
        };
      },
    });
  }

  function wrapSubscription(data) {
    return withSave(store.subscriptions, {
      ...data,
      dueDate: data.dueDate instanceof Date ? data.dueDate : new Date(data.dueDate),
      toDTO() {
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
      },
    });
  }

  function wrapActivity(data) {
    return {
      ...data,
      date: data.date instanceof Date ? data.date : new Date(data.date),
      toDTO() {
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
      },
    };
  }

  function makeQuery(items) {
    let result = [...items];
    const query = {
      sort(spec) {
        const [[field, dir]] = Object.entries(spec);
        result.sort((a, b) => {
          const av = a[field] instanceof Date ? a[field].getTime() : a[field];
          const bv = b[field] instanceof Date ? b[field].getTime() : b[field];
          return dir >= 0 ? av - bv : bv - av;
        });
        return query;
      },
      lean() {
        return query;
      },
      limit(n) {
        result = result.slice(0, n);
        return query;
      },
      then(resolve, reject) {
        return Promise.resolve(result).then(resolve, reject);
      },
    };
    return query;
  }

  before(async () => {
    originals.userFindOne = User.findOne;
    originals.userCreate = User.create;
    originals.userExists = User.exists;
    originals.verifyIdToken = firebaseAuth.verifyIdToken;
    originals.subFind = Subscription.find;
    originals.subFindOne = Subscription.findOne;
    originals.subCreate = Subscription.create;
    originals.subFindOneAndDelete = Subscription.findOneAndDelete;
    originals.actFind = Activity.find;
    originals.actCreate = Activity.create;
    originals.actFindOneAndDelete = Activity.findOneAndDelete;
    originals.actAggregate = Activity.aggregate;
    originals.brandFind = Brand.find;

    Brand.find = () => makeQuery(store.brands);

    User.findOne = (filter) => {
      const found = store.users.find((u) => matchesFilter(u, filter)) || null;
      return {
        select: () => Promise.resolve(found),
        then: (resolve, reject) => Promise.resolve(found).then(resolve, reject),
      };
    };

    User.create = async (payload) => {
      const doc = wrapUser({
        id: payload.id || crypto.randomUUID(),
        firebaseUid: payload.firebaseUid ?? null,
        name: payload.name ?? null,
        email: payload.email,
        passwordHash: payload.passwordHash,
        profilePhoto: payload.profilePhoto ?? null,
        monthlySavings: payload.monthlySavings ?? 0,
      });
      store.users.push(doc);
      return doc;
    };

    User.exists = async (filter) =>
      Boolean(store.users.find((u) => matchesFilter(u, filter)));

    firebaseAuth.verifyIdToken = async (token) => {
      try {
        const payload = jwt.verify(token, process.env.JWT_SECRET);
        return {
          uid: `firebase-${payload.sub}`,
          email: payload.email,
        };
      } catch {
        const err = new Error("Invalid token");
        err.code = "auth/invalid-id-token";
        throw err;
      }
    };

    Subscription.find = (filter) =>
      makeQuery(store.subscriptions.filter((s) => matchesFilter(s, filter)));

    Subscription.findOne = async (filter) =>
      store.subscriptions.find((s) => matchesFilter(s, filter)) || null;

    Subscription.create = async (payload) => {
      const doc = wrapSubscription({ id: payload.id || crypto.randomUUID(), ...payload });
      store.subscriptions.push(doc);
      return doc;
    };

    Subscription.findOneAndDelete = async (filter) => {
      const idx = store.subscriptions.findIndex((s) => matchesFilter(s, filter));
      if (idx < 0) return null;
      return store.subscriptions.splice(idx, 1)[0];
    };

    Activity.find = (filter) =>
      makeQuery(store.activities.filter((a) => matchesFilter(a, filter)));

    Activity.create = async (payload) => {
      const doc = wrapActivity({ id: payload.id || crypto.randomUUID(), ...payload });
      store.activities.push(doc);
      return doc;
    };

    Activity.findOneAndDelete = async (filter) => {
      const idx = store.activities.findIndex((a) => matchesFilter(a, filter));
      if (idx < 0) return null;
      return store.activities.splice(idx, 1)[0];
    };

    Activity.aggregate = async (pipeline) => {
      const match = pipeline[0].$match;
      const buckets = new Map();
      for (const act of store.activities) {
        if (act.userId !== match.userId) continue;
        if (act.date < match.date.$gte || act.date >= match.date.$lt) continue;
        const year = act.date.getUTCFullYear();
        const month = act.date.getUTCMonth() + 1;
        const key = `${year}-${month}`;
        const prev = buckets.get(key) || { _id: { year, month }, amount: 0 };
        prev.amount += act.amount;
        buckets.set(key, prev);
      }
      return Array.from(buckets.values());
    };

    const app = createApp();
    await new Promise((resolve) => {
      server = app.listen(0, () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
        resolve();
      });
    });
  });

  after(async () => {
    User.findOne = originals.userFindOne;
    User.create = originals.userCreate;
    User.exists = originals.userExists;
    firebaseAuth.verifyIdToken = originals.verifyIdToken;
    Subscription.find = originals.subFind;
    Subscription.findOne = originals.subFindOne;
    Subscription.create = originals.subCreate;
    Subscription.findOneAndDelete = originals.subFindOneAndDelete;
    Activity.find = originals.actFind;
    Activity.create = originals.actCreate;
    Activity.findOneAndDelete = originals.actFindOneAndDelete;
    Activity.aggregate = originals.actAggregate;
    Brand.find = originals.brandFind;

    await new Promise((resolve) => server.close(resolve));
  });

  beforeEach(async () => {
    store.users.length = 0;
    store.subscriptions.length = 0;
    store.activities.length = 0;
    store.brands.length = 0;
    store.brands.push(...BRAND_CATALOG.map((brand) => ({ ...brand })));

    const hash = await bcrypt.hash("demo123", 4);
    store.users.push(
      wrapUser({
        id: "demo-user",
        firebaseUid: "firebase-demo-user",
        name: "Conta demo",
        email: "demo@assinahub.com",
        passwordHash: hash,
        profilePhoto: null,
        monthlySavings: 60.0,
      })
    );
  });

  async function request(path, { method = "GET", token, body } = {}) {
    const headers = { "Content-Type": "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(`${baseUrl}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    return { status: res.status, body: await res.json() };
  }

  it("retorna status na raiz e bloqueia rotas protegidas sem token", async () => {
    const root = await request("/");
    assert.equal(root.status, 200);
    assert.equal(root.body.service, "assina-hub-back");

    const unauth = await request("/api/dashboard/home");
    assert.equal(unauth.status, 401);
    assert.equal(unauth.body.error.code, "UNAUTHORIZED");
  });

  it("executa fluxo completo: login, perfil, CRUD de assinatura, renovação, home, analytics e lembretes", async () => {
    const loginRes = await request("/api/auth/login", {
      method: "POST",
      body: { email: "demo@assinahub.com", password: "demo123" },
    });
    assert.equal(loginRes.status, 200);
    assert.ok(loginRes.body.token);
    assert.equal(loginRes.body.user.id, "demo-user");
    const token = loginRes.body.token;

    const profileRes = await request("/api/users/me", {
      method: "PATCH",
      token,
      body: { name: "Felipe Demo", monthlySavings: 75.5 },
    });
    assert.equal(profileRes.status, 200);
    assert.equal(profileRes.body.name, "Felipe Demo");
    assert.equal(profileRes.body.monthlySavings, 75.5);

    const dueSoon = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000).toISOString();
    const createSubRes = await request("/api/subscriptions", {
      method: "POST",
      token,
      body: {
        name: "Netflix",
        planName: "Premium",
        price: 59.9,
        dueDate: dueSoon,
        category: "entertainment",
        brand: "netflix",
      },
    });
    assert.equal(createSubRes.status, 201);
    assert.equal(createSubRes.body.brand.type, "netflix");
    const subId = createSubRes.body.id;

    const patchSubRes = await request(`/api/subscriptions/${subId}`, {
      method: "PATCH",
      token,
      body: { planName: "Ultra HD" },
    });
    assert.equal(patchSubRes.status, 200);
    assert.equal(patchSubRes.body.planName, "Ultra HD");

    const remindersRes = await request("/api/dashboard/reminders?days=7", { token });
    assert.equal(remindersRes.status, 200);
    assert.equal(remindersRes.body.length, 1);
    assert.equal(remindersRes.body[0].title, "Netflix (Ultra HD)");

    const renewRes = await request(`/api/subscriptions/${subId}/renew`, {
      method: "POST",
      token,
    });
    assert.equal(renewRes.status, 200);
    assert.equal(renewRes.body.activity.title, "Netflix");
    assert.equal(renewRes.body.activity.subtitle, "Plano Ultra HD • Renovado");

    const homeRes = await request("/api/dashboard/home", { token });
    assert.equal(homeRes.status, 200);
    assert.equal(homeRes.body.subscriptions.length, 1);
    assert.equal(homeRes.body.recentActivities.length, 3);
    assert.equal(homeRes.body.monthlySavings, 75.5);

    const historyRes = await request("/api/dashboard/spending-history?months=6", { token });
    assert.equal(historyRes.status, 200);
    assert.equal(historyRes.body.length, 6);
    assert.equal(historyRes.body[5].amount, 179.7);

    const actListRes = await request("/api/activities?months=6&limit=10", { token });
    assert.equal(actListRes.status, 200);
    assert.equal(actListRes.body.length, 3);

    const delActRes = await request(`/api/activities/${actListRes.body[0].id}`, {
      method: "DELETE",
      token,
    });
    assert.equal(delActRes.status, 200);
    assert.equal(delActRes.body.deleted, true);

    const delRes = await request(`/api/subscriptions/${subId}`, {
      method: "DELETE",
      token,
    });
    assert.equal(delRes.status, 200);
    assert.equal(delRes.body.deleted, true);
  });

  it("permite cadastro de novo usuário e impede e-mail duplicado", async () => {
    const reg = await request("/api/auth/register", {
      method: "POST",
      body: {
        name: "Novo Usuário",
        email: "novo@assinahub.com",
        password: "password123",
      },
    });
    assert.equal(reg.status, 201);
    assert.ok(reg.body.token);
    assert.equal(reg.body.user.email, "novo@assinahub.com");

    const dup = await request("/api/auth/register", {
      method: "POST",
      body: {
        name: "Duplicado",
        email: "novo@assinahub.com",
        password: "password123",
      },
    });
    assert.equal(dup.status, 409);
    assert.equal(dup.body.error.code, "EMAIL_ALREADY_EXISTS");
  });

  it("lista marcas do catálogo para usuário autenticado", async () => {
    const loginRes = await request("/api/auth/login", {
      method: "POST",
      body: { email: "demo@assinahub.com", password: "demo123" },
    });

    const unauth = await request("/api/brands");
    assert.equal(unauth.status, 401);

    const res = await request("/api/brands", { token: loginRes.body.token });
    assert.equal(res.status, 200);
    assert.equal(res.body.length, BRAND_CATALOG.length);
    assert.deepEqual(Object.keys(res.body[0]).sort(), ["symbol", "tintHex", "type"]);
    assert.deepEqual(
      res.body.find((brand) => brand.type === "HBO Max"),
      { type: "HBO Max", symbol: "max-logo", tintHex: "blue" }
    );
    assert.deepEqual(
      res.body.find((brand) => brand.type === "Figma"),
      { type: "Figma", symbol: "figma-logo", tintHex: "white" }
    );
  });
});
