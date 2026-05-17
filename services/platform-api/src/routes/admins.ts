import { Router, type NextFunction, type Request, type Response } from 'express';
import bcrypt from 'bcryptjs';
import { masterPrisma } from '../index';
import { requirePlatformAuth } from '../middleware/requirePlatformAuth';
import { platformFail, platformOk } from '../utils/platformJson';

const router = Router();
router.use(requirePlatformAuth);

// GET /api/platform/admins
router.get('/', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const admins = await masterPrisma.platformAdmin.findMany({
      select: { id: true, email: true, name: true, isActive: true, lastLoginAt: true, createdAt: true },
      orderBy: { createdAt: 'asc' },
    });
    platformOk(res, admins);
  } catch (err) {
    next(err);
  }
});

// POST /api/platform/admins
router.post('/', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password, name } = req.body as { email: string; password: string; name: string };
    if (!email || !password || !name) {
      platformFail(res, 400, 'email, password, and name are required');
      return;
    }

    const existing = await masterPrisma.platformAdmin.findUnique({ where: { email } });
    if (existing) {
      platformFail(res, 409, 'Admin with this email already exists');
      return;
    }

    const passwordHash = await bcrypt.hash(password, 12);
    const admin = await masterPrisma.platformAdmin.create({
      data: { email, passwordHash, name, isActive: true },
      select: { id: true, email: true, name: true, isActive: true, createdAt: true },
    });

    platformOk(res, admin, 201);
  } catch (err) {
    next(err);
  }
});

// PUT /api/platform/admins/:id
router.put('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { name, isActive, password } = req.body as {
      name?: string; isActive?: boolean; password?: string;
    };

    const data: Record<string, unknown> = {};
    if (name !== undefined) data['name'] = name;
    if (isActive !== undefined) data['isActive'] = isActive;
    if (password) data['passwordHash'] = await bcrypt.hash(password, 12);

    const admin = await masterPrisma.platformAdmin.update({
      where: { id: req.params['id'] },
      data,
      select: { id: true, email: true, name: true, isActive: true, updatedAt: true },
    });

    platformOk(res, admin);
  } catch (err) {
    next(err);
  }
});

// DELETE /api/platform/admins/:id
router.delete('/:id', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const count = await masterPrisma.platformAdmin.count({ where: { isActive: true } });
    if (count <= 1) {
      platformFail(res, 400, 'Cannot delete the last active platform admin');
      return;
    }
    await masterPrisma.platformAdmin.delete({ where: { id: req.params['id'] } });
    platformOk(res, { success: true });
  } catch (err) {
    next(err);
  }
});

export default router;
