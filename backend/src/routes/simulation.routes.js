const router = require("express").Router();
const { requireAuth } = require("../middleware/auth.middleware");
const { aiLimiter } = require("../middleware/rateLimit.middleware");
const controller = require("../controllers/simulation.controller");

router.use(requireAuth);

router.get("/", controller.listSessions);
router.post("/start", aiLimiter, controller.startSimulation);
router.get("/:id", controller.getSession);
router.post("/:id/turn", aiLimiter, controller.submitTurn);
router.post("/:id/hint", aiLimiter, controller.requestHint);
router.post("/:id/complete", aiLimiter, controller.completeSimulation);
router.post("/:id/sync-to-graph", aiLimiter, controller.syncToGraph);

module.exports = router;
