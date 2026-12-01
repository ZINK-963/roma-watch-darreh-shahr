const store = require("../db/store");
const { loadProducts } = require("./products.controller");

function summarize(entries, userId) {
  const uniqueRatings = new Map();
  for (const entry of Array.isArray(entries) ? entries : []) {
    const rating = Number(entry?.rating);
    if (entry?.userId == null || !Number.isInteger(rating) || rating < 1 || rating > 5) continue;
    uniqueRatings.set(String(entry.userId), rating);
  }

  const values = [...uniqueRatings.values()];
  const count = values.length;
  const average = count
    ? Math.round((values.reduce((sum, value) => sum + value, 0) / count) * 10) / 10
    : 0;
  return {
    average,
    count,
    userRating: userId == null ? null : uniqueRatings.get(String(userId)) || null,
  };
}

function upsertRating(allRatings, productId, userId, rating) {
  const current = Array.isArray(allRatings[productId]) ? allRatings[productId] : [];
  const next = current.filter((entry) => String(entry?.userId) !== userId);
  next.push({ userId, rating, updatedAt: new Date().toISOString() });
  allRatings[productId] = next;
  return summarize(next, userId);
}

async function getMany(req, res, next) {
  try {
    if (typeof req.query.ids !== "string" || !req.query.ids.trim()) {
      return res.status(400).json({ ok: false, error: "شناسه محصولات معتبر نیست." });
    }

    const ids = [...new Set(req.query.ids.split(",").map(Number))];
    if (
      !ids.length ||
      ids.length > 500 ||
      ids.some((id) => !Number.isSafeInteger(id) || id < 1)
    ) {
      return res.status(400).json({ ok: false, error: "شناسه محصولات معتبر نیست." });
    }

    const products = await loadProducts();
    const validIds = new Set(products.map((product) => Number(product.id)));
    const ratings = await store.read("product-ratings", {});
    const result = {};
    for (const id of ids) {
      if (validIds.has(id)) result[id] = summarize(ratings[id], req.user?.id);
    }
    res.json({ ok: true, ratings: result });
  } catch (error) {
    next(error);
  }
}

async function rate(req, res, next) {
  try {
    const productId = Number(req.params.id);
    const rating = Number(req.body?.rating);
    if (!Number.isSafeInteger(productId) || productId < 1) {
      return res.status(400).json({ ok: false, error: "شناسه محصول معتبر نیست." });
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ ok: false, error: "امتیاز باید بین ۱ تا ۵ ستاره باشد." });
    }

    const products = await loadProducts();
    if (!products.some((product) => Number(product.id) === productId)) {
      return res.status(404).json({ ok: false, error: "محصول پیدا نشد." });
    }

    const userId = String(req.user.id);
    const summary = await store.update("product-ratings", {}, (allRatings) =>
      upsertRating(allRatings, productId, userId, rating),
    );

    res.json({ ok: true, rating: summary });
  } catch (error) {
    next(error);
  }
}

module.exports = { getMany, rate, summarize, upsertRating };
