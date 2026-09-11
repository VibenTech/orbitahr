import { Router } from 'express';
import { config } from '../config/server';
import multer from 'multer';
import { body } from 'express-validator';
import { authenticateToken } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { uploadController } from '../controllers/uploadController';

const router = Router();

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/svg+xml',
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'text/csv',
  'text/plain',
]);

// Keep file in memory (buffer) — storageService sends directly to MinIO
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadFileSizeBytes }, // configured via MAX_UPLOAD_FILE_SIZE_BYTES env var (default 10 MB)
  fileFilter: (_req, file, cb) => {
    if (ALLOWED_MIME_TYPES.has(file.mimetype.toLowerCase())) {
      cb(null, true);
    } else {
      cb(new Error(`File type ${file.mimetype} is not allowed`), false);
    }
  },
});

router.post(
  '/',
  authenticateToken,
  upload.single('file'),
  body('entityType').optional().trim().isIn(['user', 'payroll', 'application']).withMessage('Invalid entity type'),
  body('entityId').optional().trim().notEmpty().isLength({ max: 128 }).withMessage('Invalid entity ID'),
  validateRequest,
  uploadController.upload,
);

router.get('/presign', authenticateToken, uploadController.presign);

router.get(
  '/tenants/:slug/:category/:filename',
  (req, res, next) => {
    const { category } = req.params;
    if (category === 'avatars' || category === 'logos') {
      return next(); // Bypass token authentication for public folders
    }
    return authenticateToken(req, res, next);
  },
  uploadController.serveFile
);

export default router;
