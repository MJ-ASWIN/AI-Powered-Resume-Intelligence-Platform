const express = require('express');
const multer = require('multer');
const { requireAuth } = require('../../middleware/auth.middleware');
const { aiLimiter } = require('../../middleware/rateLimit.middleware');
const { ingest, query } = require('../controllers/agenticRagController');

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: Number(process.env.MAX_UPLOAD_MB || 8) * 1024 * 1024,
  },
});

router.use(requireAuth);
router.post('/ingest', aiLimiter, upload.single('file'), ingest);
router.post('/query', aiLimiter, query);

module.exports = router;
