const { describe, it, beforeEach, afterEach } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");

const { Subscription } = require("../models/Subscription");
const { Activity } = require("../models/Activity");
const { serializeBrand } = require("../domain/brand");
const { roundCurrency } = require("../domain/validators");
const {
  createSubscription,
  updateSubscription,
  renewSubscription,
  deleteSubscription,
} = require("../services/subscription.service");

describe("Registro automático de Activity em alterações de Subscription", () => {
  const originals = {};
  const subscriptions = [];
  const activities = [];

  function wrapSubscription(data) {
    const doc = {
      ...data,
      dueDate: data.dueDate instanceof Date ? data.dueDate : new Date(data.dueDate),
      async save() {
        const idx = subscriptions.findIndex((item) => item.id === this.id);
        if (idx >= 0) subscriptions[idx] = this;
        return this;
      },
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
    };
    return doc;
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

  beforeEach(() => {
    subscriptions.length = 0;
    activities.length = 0;

    originals.subCreate = Subscription.create;
    originals.subFindOne = Subscription.findOne;
    originals.subFindOneAndDelete = Subscription.findOneAndDelete;
    originals.actCreate = Activity.create;

    Subscription.create = async (payload) => {
      const doc = wrapSubscription({ id: payload.id || crypto.randomUUID(), ...payload });
      subscriptions.push(doc);
      return doc;
    };

    Subscription.findOne = async ({ id, userId }) =>
      subscriptions.find((s) => s.id === id && s.userId === userId) || null;

    Subscription.findOneAndDelete = async ({ id, userId }) => {
      const idx = subscriptions.findIndex((s) => s.id === id && s.userId === userId);
      if (idx < 0) return null;
      return subscriptions.splice(idx, 1)[0];
    };

    Activity.create = async (payload) => {
      const doc = wrapActivity({ id: payload.id || crypto.randomUUID(), ...payload });
      activities.push(doc);
      return doc;
    };
  });

  afterEach(() => {
    Subscription.create = originals.subCreate;
    Subscription.findOne = originals.subFindOne;
    Subscription.findOneAndDelete = originals.subFindOneAndDelete;
    Activity.create = originals.actCreate;
  });

  it("registra atividade ao criar, atualizar, renovar e remover uma assinatura", async () => {
    const userId = "user-1";

    const created = await createSubscription(userId, {
      name: "Netflix",
      planName: "Premium",
      price: 59.9,
      dueDate: "2026-12-20T00:00:00.000Z",
      category: "entertainment",
      brand: "netflix",
    });

    assert.equal(activities.length, 1);
    assert.equal(activities[0].subscriptionId, created.id);
    assert.equal(activities[0].title, "Netflix");
    assert.equal(activities[0].subtitle, "Plano Premium • Criado");
    assert.equal(activities[0].amount, 59.9);

    // Atualização sem alteração real não deve gerar atividade duplicada
    await updateSubscription(created.id, userId, { planName: "Premium", price: 59.9 });
    assert.equal(activities.length, 1);

    // Atualização com alteração real registra atividade
    await updateSubscription(created.id, userId, { planName: "Ultra HD", price: 69.9 });
    assert.equal(activities.length, 2);
    assert.equal(activities[1].subscriptionId, created.id);
    assert.equal(activities[1].subtitle, "Plano Ultra HD • Atualizado");
    assert.equal(activities[1].amount, 69.9);

    // Renovação registra atividade
    const renewed = await renewSubscription(created.id, userId);
    assert.equal(activities.length, 3);
    assert.equal(renewed.activity.subtitle, "Plano Ultra HD • Renovado");
    assert.equal(renewed.activity.amount, 69.9);

    // Remoção registra atividade
    const deleted = await deleteSubscription(created.id, userId);
    assert.equal(deleted.deleted, true);
    assert.equal(activities.length, 4);
    assert.equal(activities[3].subscriptionId, created.id);
    assert.equal(activities[3].subtitle, "Plano Ultra HD • Removido");
    assert.equal(activities[3].amount, 69.9);
  });
});
