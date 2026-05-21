import { Router } from 'express';
import { config } from '../config/server';
import multer from 'multer';
import { body } from 'express-validator';
import { authenticateToken } from '../middleware/auth';
import { validateRequest } from '../middleware/validation';
import { uploadController } from '../controllers/uploadController';

const router = Router();

// Keep file in memory (buffer) — storageService sends directly to MinIO
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadFileSizeBytes }, // configured via MAX_UPLOAD_FILE_SIZE_BYTES env var (default 10 MB)
});

/**
 * @swagger
 * /api/uploads:
 *   post:
 *     summary: Upload a file to MinIO storage
 *     tags: [Uploads]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: true
 *       content:
 *         multipart/form-data:
 *           schema:
 *             type: object
 *             required: [file, category]
 *             properties:
 *               file:
 *                 type: string
 *                 format: binary
 *               category:
 *                 type: string
 *                 enum: [avatars, documents, payslips, resumes]
 *               entityType:
 *                 type: string
 *                 enum: [user, payroll, application]
 *                 description: Optionally auto-link file to an entity
 *               entityId:
 *                 type: string
 *             
 *     responses:
 *       201:
 *         description: File uploaded successfully
 */
router.post(
  '/',
  authenticateToken,
  upload.single('file'),
  body('entityType').optional().isIn(['user', 'payroll', 'application']).withMessage('Invalid entity type'),
  body('entityId').optional().isUUID().withMessage('entityId must be a valid UUID'),
  validateRequest,
  uploadController.upload,
);

/**
 * @swagger
 * /api/uploads/presign:
 *   get:
 *     summary: Get a presigned URL for a private file (1-hour expiry)
 *     tags: [Uploads]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: query
 *         name: key
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: Presigned URL generated
 */
router.get('/presign', authenticateToken, uploadController.presign);

/**
 * @swagger
 * /api/uploads/tenants/{slug}/{category}/{filename}:
 *   get:
 *     summary: Serve/proxy a file from MinIO (auth required)
 *     tags: [Uploads]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: slug
 *         required: true
 *         schema:
 *           type: string
 *       - in: path
 *         name: category
 *         required: true
 *         schema:
 *           type: string
 *       - in: path
 *         name: filename
 *         required: true
 *         schema:
 *           type: string
 *     responses:
 *       200:
 *         description: File content
 *       404:
 *         description: File not found
 */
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
