const test = require("node:test");
const assert = require("node:assert/strict");
const {
  getWeeklyBestSellers,
  validateProductIds,
} = require("../src/controllers/storefront.controller");

const now = Date.parse("2025-04-08T12:00:00.000Z");
const products = [{ id: 1, name: "One" }, { id: 2, name: "Two" }, { id: 3, name: "Three" }];

test("weekly best sellers aggregate confirmed orders from the last seven days only", () => {
  const orders = [
    { status: "paid", createdAt: "2025-04-08T10:00:00.000Z", items: [{ id: 2, qty: 2 }, { id: 1, qty: 1 }] },
    { status: "delivered", createdAt: "2025-04-03T10:00:00.000Z", items: [{ id: 1, qty: 3 }] },
    { status: "pending_payment", createdAt: "2025-04-08T09:00:00.000Z", items: [{ id: 3, qty: 20 }] },
    { status: "cancelled", createdAt: "2025-04-08T08:00:00.000Z", items: [{ id: 3, qty: 15 }] },
    { status: "paid", createdAt: "2025-04-01T11:59:59.999Z", items: [{ id: 3, qty: 10 }] },
    { status: "paid", createdAt: "2025-04-09T00:00:00.000Z", items: [{ id: 3, qty: 50 }] },
  ];

  assert.deepEqual(getWeeklyBestSellers(orders, products, now), [products[0], products[1]]);
});

test("curated product IDs must be unique, available, and within the limit", () => {
  assert.deepEqual(validateProductIds([2, 1], products, "ویترین"), { ids: [2, 1] });
  assert.match(validateProductIds([2, 2], products, "ویترین").error, /تکراری/);
  assert.match(validateProductIds([9], products, "ویترین").error, /معتبر نیست/);
  assert.match(validateProductIds([1, 2, 3, 1, 2, 3, 1], products, "ویترین").error, /حداکثر/);
});
