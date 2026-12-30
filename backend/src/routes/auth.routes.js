const router = require("express").Router();
const { register, login, me, logout } = require("../controllers/auth.controller");
const { requireAuth } = require("../middleware/auth.middleware");

const { authLimiter } = require("../middleware/rateLimit.middleware");

router.post("/register", authLimiter, register);
router.post("/login", authLimiter, login);
router.get("/me", requireAuth, me);
router.post("/logout", requireAuth, logout);

module.exports = router;
