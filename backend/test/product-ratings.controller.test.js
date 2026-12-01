const test = require("node:test");
const assert = require("node:assert/strict");
const { summarize, upsertRating } = require("../src/controllers/product-ratings.controller");

test("rating summaries average valid votes and count one latest vote per customer", () => {
  const result = summarize(
    [
      { userId: "customer-a", rating: 5 },
      { userId: "customer-a", rating: 3 },
      { userId: "customer-b", rating: 4 },
      { userId: "customer-c", rating: 8 },
      { userId: "customer-d", rating: 2.5 },
    ],
    "customer-a",
  );

  assert.deepEqual(result, { average: 3.5, count: 2, userRating: 3 });
});

test("a customer can change their vote without adding a second vote", () => {
  const ratings = {
    2: [
      { userId: "customer-a", rating: 2 },
      { userId: "customer-b", rating: 4 },
    ],
  };

  const result = upsertRating(ratings, 2, "customer-a", 5);

  assert.deepEqual(result, { average: 4.5, count: 2, userRating: 5 });
  assert.equal(ratings[2].length, 2);
});
