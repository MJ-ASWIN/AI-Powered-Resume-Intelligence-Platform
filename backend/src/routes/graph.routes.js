const router = require("express").Router();
const { requireAuth } = require("../middleware/auth.middleware");
const { aiLimiter } = require("../middleware/rateLimit.middleware");
const controller = require("../controllers/graph.controller");

router.use(requireAuth);

router.get("/resume/:id", aiLimiter, controller.getGraph);
router.post("/resume/:id/rebuild", aiLimiter, controller.rebuildGraph);
router.get("/resume/:id/analysis", aiLimiter, controller.getGraphAnalysis);
router.post("/resume/:id/enrich-github", aiLimiter, controller.enrichWithGitHub);
router.get("/resume/:id/gnn-predict", aiLimiter, controller.getGnnPredictions);

module.exports = router;
