const router = require("express").Router();
const ctrl = require("../controllers/products.controller");
const ratingsCtrl = require("../controllers/product-ratings.controller");
const storefrontCtrl = require("../controllers/storefront.controller");
const { optionalAuth, requireAuth } = require("../middleware/auth");

router.get("/storefront", storefrontCtrl.getPublicStorefront);
router.get("/ratings", optionalAuth, ratingsCtrl.getMany);
router.put("/:id/ratings", requireAuth, ratingsCtrl.rate);
router.get("/", ctrl.list);
router.get("/:id", ctrl.getOne);

module.exports = router;
