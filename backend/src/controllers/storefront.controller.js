const store = require("../db/store");
const { ORDER_STATUS } = require("../constants");
const { loadProducts } = require("./products.controller");

const BEST_SELLER_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_CURATED_PRODUCTS = 6;
const CONFIRMED_ORDER_STATUSES = new Set([
  ORDER_STATUS.PAID,
  ORDER_STATUS.PROCESSING,
  ORDER_STATUS.SHIPPED,
  ORDER_STATUS.DELIVERED,
]);
const DEFAULT_STOREFRONT = {
  weeklyTopProductIds: [],
  recommendedProductIds: [],
};

function getWeeklyBestSellers(orders, products, now = Date.now()) {
  const cutoff = now - BEST_SELLER_WINDOW_MS;
  const soldByProduct = new Map();

  for (const order of Array.isArray(orders) ? orders : []) {
    if (!order || typeof order !== "object") continue;
    const createdAt = Date.parse(order.createdAt);
    if (
      !CONFIRMED_ORDER_STATUSES.has(order.status) ||
      !Number.isFinite(createdAt) ||
      createdAt < cutoff ||
      createdAt > now
    ) {
      continue;
    }

    for (const item of Array.isArray(order.items) ? order.items : []) {
      if (!item || typeof item !== "object") continue;
      const id = Number(item.id);
      const qty = Number(item.qty);
      if (!Number.isSafeInteger(id) || id <= 0 || !Number.isSafeInteger(qty) || qty <= 0) continue;
      soldByProduct.set(id, (soldByProduct.get(id) || 0) + qty);
    }
  }

  return products
    .map((product) => ({
      product,
      unitsSold: soldByProduct.get(Number(product.id)) || 0,
    }))
    .filter((entry) => entry.unitsSold > 0)
    .sort(
      (a, b) =>
        b.unitsSold - a.unitsSold || Number(a.product.id) - Number(b.product.id),
    )
    .slice(0, MAX_CURATED_PRODUCTS)
    .map((entry) => entry.product);
}

function validateProductIds(ids, products, label) {
  if (!Array.isArray(ids)) {
    return { error: `فهرست ${label} معتبر نیست.` };
  }
  if (ids.length > MAX_CURATED_PRODUCTS) {
    return { error: `برای ${label} حداکثر ${MAX_CURATED_PRODUCTS} محصول انتخاب کنید.` };
  }

  const availableIds = new Set(
    products.map((product) => Number(product.id)).filter(Number.isSafeInteger),
  );
  const uniqueIds = new Set();
  for (const id of ids) {
    if (!Number.isSafeInteger(id) || id <= 0 || !availableIds.has(id)) {
      return { error: `یکی از محصولات انتخاب‌شده برای ${label} معتبر نیست.` };
    }
    if (uniqueIds.has(id)) {
      return { error: `محصول تکراری در فهرست ${label} وجود دارد.` };
    }
    uniqueIds.add(id);
  }
  return { ids: [...uniqueIds] };
}

function sanitizeStoredIds(ids, availableIds) {
  if (!Array.isArray(ids)) return [];
  return [...new Set(ids)]
    .filter((id) => Number.isSafeInteger(id) && availableIds.has(id))
    .slice(0, MAX_CURATED_PRODUCTS);
}

function normalizeStorefrontSettings(settings, products) {
  const availableIds = new Set(
    products.map((product) => Number(product.id)).filter(Number.isSafeInteger),
  );
  return {
    weeklyTopProductIds: sanitizeStoredIds(settings?.weeklyTopProductIds, availableIds),
    recommendedProductIds: sanitizeStoredIds(settings?.recommendedProductIds, availableIds),
  };
}

function productsForIds(ids, products) {
  const byId = new Map(products.map((product) => [Number(product.id), product]));
  return ids.map((id) => byId.get(id)).filter(Boolean);
}

async function getPublicStorefront(req, res, next) {
  try {
    const [products, orders, savedSettings] = await Promise.all([
      loadProducts(),
      store.read("orders", []),
      store.read("storefront", DEFAULT_STOREFRONT),
    ]);
    const settings = normalizeStorefrontSettings(savedSettings, products);

    res.json({
      ok: true,
      weeklyTop: productsForIds(settings.weeklyTopProductIds, products),
      recommendations: productsForIds(settings.recommendedProductIds, products),
      bestSellers: getWeeklyBestSellers(orders, products),
    });
  } catch (err) {
    next(err);
  }
}

async function getAdminStorefront(req, res, next) {
  try {
    const [products, savedSettings] = await Promise.all([
      loadProducts(),
      store.read("storefront", DEFAULT_STOREFRONT),
    ]);
    res.json({
      ok: true,
      storefront: normalizeStorefrontSettings(savedSettings, products),
    });
  } catch (err) {
    next(err);
  }
}

async function updateAdminStorefront(req, res, next) {
  try {
    const products = await loadProducts();
    const body = req.body || {};
    const weeklyTop = validateProductIds(
      body.weeklyTopProductIds,
      products,
      "محصولات برتر هفته",
    );
    if (weeklyTop.error) return res.status(400).json({ ok: false, error: weeklyTop.error });

    const recommendations = validateProductIds(
      body.recommendedProductIds,
      products,
      "محصولات پیشنهادی",
    );
    if (recommendations.error) {
      return res.status(400).json({ ok: false, error: recommendations.error });
    }

    const storefront = {
      weeklyTopProductIds: weeklyTop.ids,
      recommendedProductIds: recommendations.ids,
    };
    await store.write("storefront", storefront);
    res.json({ ok: true, storefront });
  } catch (err) {
    next(err);
  }
}

module.exports = {
  getPublicStorefront,
  getAdminStorefront,
  updateAdminStorefront,
  getWeeklyBestSellers,
  validateProductIds,
};
