const router = require("express").Router();
const { requireAuth } = require("../middleware/auth.middleware");
const { chat } = require("../controllers/chat.controller");

const { aiLimiter } = require("../middleware/rateLimit.middleware");
router.post("/", requireAuth, aiLimiter, chat);

module.exports = router;
